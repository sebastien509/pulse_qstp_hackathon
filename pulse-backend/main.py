import json
import os
from datetime import datetime, timezone
from typing import Any, Dict, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import Column, DateTime, Integer, String, Text, select
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
from sqlalchemy.orm import declarative_base, sessionmaker

from agents import PulseSessionOperator
from ai_engine import OpenAIUnavailable, openai_engine

load_dotenv()

DB_URL = os.getenv("PULSE_DB_URL", "sqlite+aiosqlite:///./pulse.db")
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:5173,http://localhost:3000",
    ).split(",")
    if origin.strip()
]

Base = declarative_base()
engine = create_async_engine(DB_URL, echo=False, future=True)
AsyncSessionLocal = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


def now_dt():
    return datetime.now(timezone.utc)


def json_dumps(value: Any) -> str:
    return json.dumps(value or {}, ensure_ascii=False)


def json_loads(value: Optional[str], fallback: Any = None) -> Any:
    if not value:
        return fallback if fallback is not None else {}
    try:
        return json.loads(value)
    except Exception:
        return fallback if fallback is not None else {}


class PulseSessionRow(Base):
    __tablename__ = "pulse_sessions"

    id = Column(Integer, primary_key=True)
    session_id = Column(String, unique=True, index=True)
    startup_id = Column(Integer, default=1)
    founder_id = Column(Integer, default=1)
    status = Column(String, default="active")
    privacy_mode = Column(String, default="structured_only")
    memory_json = Column(Text, default="{}")
    result_json = Column(Text, default="{}")
    created_at = Column(DateTime, default=now_dt)
    updated_at = Column(DateTime, default=now_dt)


class SessionTurnRow(Base):
    __tablename__ = "session_turns"

    id = Column(Integer, primary_key=True)
    session_id = Column(String, index=True)
    step_id = Column(String)
    event = Column(String)
    transcript = Column(Text, default="")
    step_json = Column(Text, default="{}")
    ai_runtime_json = Column(Text, default="{}")
    extraction_json = Column(Text, default="{}")
    created_at = Column(DateTime, default=now_dt)


class BadgeRow(Base):
    __tablename__ = "badges"

    id = Column(Integer, primary_key=True)
    session_id = Column(String, index=True)
    startup_id = Column(Integer, default=1)
    badge_id = Column(String)
    name = Column(String)
    category = Column(String)
    payload_json = Column(Text, default="{}")
    created_at = Column(DateTime, default=now_dt)


class DeckJobRow(Base):
    __tablename__ = "deck_jobs"

    id = Column(Integer, primary_key=True)
    session_id = Column(String, index=True)
    startup_id = Column(Integer, default=1)
    deck_type = Column(String)
    status = Column(String, default="proposed")
    payload_json = Column(Text, default="{}")
    created_at = Column(DateTime, default=now_dt)


class DocumentJobRow(Base):
    __tablename__ = "document_jobs"

    id = Column(Integer, primary_key=True)
    session_id = Column(String, index=True)
    startup_id = Column(Integer, default=1)
    doc_type = Column(String)
    status = Column(String, default="proposed")
    payload_json = Column(Text, default="{}")
    created_at = Column(DateTime, default=now_dt)


class ActionRow(Base):
    __tablename__ = "actions"

    id = Column(Integer, primary_key=True)
    session_id = Column(String, index=True)
    startup_id = Column(Integer, default=1)
    action_type = Column(String)
    department = Column(String, nullable=True)
    title = Column(String)
    payload_json = Column(Text, default="{}")
    status = Column(String, default="proposed")
    created_at = Column(DateTime, default=now_dt)


class StartSessionRequest(BaseModel):
    startup_id: int = 1
    founder_id: int = 1
    privacy_mode: str = "structured_only"
    startup_context: Dict[str, Any] = Field(default_factory=dict)
    founder_context: Dict[str, Any] = Field(default_factory=dict)


class NextSessionRequest(BaseModel):
    session_id: str
    step_id: Optional[str] = None
    transcript: str = ""
    event: str = "founder_answer"
    audio_meta: Dict[str, Any] = Field(default_factory=dict)


class FinishSessionRequest(BaseModel):
    session_id: str


class TTSRequest(BaseModel):
    text: str
    voice_style: str = "warm_partner"
    tone: str = "warm"
    response_format: str = "mp3"


class EmailDraftRequest(BaseModel):
    session_id: Optional[str] = None
    startup_name: str = "AquaSense AI"
    context: Dict[str, Any] = Field(default_factory=dict)
    recipient_type: str = "qstp_department"


class DeckRequest(BaseModel):
    session_id: Optional[str] = None
    deck_type: str = "investor"
    startup_context: Dict[str, Any] = Field(default_factory=dict)
    pulse_context: Dict[str, Any] = Field(default_factory=dict)


class DocumentRequest(BaseModel):
    session_id: Optional[str] = None
    doc_type: str = "weekly_update"
    context: Dict[str, Any] = Field(default_factory=dict)


class ResourceRequest(BaseModel):
    session_id: Optional[str] = None
    resource_type: str = "support_packet"
    context: Dict[str, Any] = Field(default_factory=dict)


def load_knowledge() -> Dict[str, Any]:
    path = os.path.join(os.path.dirname(__file__), "knowledge_base.json")
    if not os.path.exists(path):
        return {
            "departments": [
                {
                    "id": "bd",
                    "name": "Business Development",
                    "triggers": ["pilot", "partner", "customer", "poc", "revenue"],
                    "default_action": "Book BD support call",
                    "resources": ["Partnership brief template", "Pilot progress memo"],
                },
                {
                    "id": "funding",
                    "name": "Funding Support",
                    "triggers": ["funding", "runway", "investor", "raise", "deck"],
                    "default_action": "Review funding readiness",
                    "resources": ["Investor deck checklist", "Runway planning sheet"],
                },
                {
                    "id": "impact",
                    "name": "Impact and Reporting",
                    "triggers": ["impact", "jobs", "emissions", "water", "qnv"],
                    "default_action": "Prepare impact snapshot",
                    "resources": ["Impact report template", "QNV alignment guide"],
                },
            ],
            "badge_rules": [],
        }

    with open(path, "r", encoding="utf-8") as file:
        return json.load(file)


knowledge = load_knowledge()
operator = PulseSessionOperator(knowledge)

app = FastAPI(
    title="Pulse Backend — Voice + Founder Session Operator",
    version="3.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS or ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


async def ensure_sqlite_columns() -> None:
    if "sqlite" not in DB_URL:
        return

    required_columns = {
        "pulse_sessions": {
            "session_id": "VARCHAR",
            "startup_id": "INTEGER",
            "founder_id": "INTEGER",
            "status": "VARCHAR",
            "privacy_mode": "VARCHAR",
            "memory_json": "TEXT",
            "result_json": "TEXT",
            "created_at": "DATETIME",
            "updated_at": "DATETIME",
        },
        "session_turns": {
            "session_id": "VARCHAR",
            "step_id": "VARCHAR",
            "event": "VARCHAR",
            "transcript": "TEXT",
            "step_json": "TEXT",
            "ai_runtime_json": "TEXT",
            "extraction_json": "TEXT",
            "created_at": "DATETIME",
        },
        "actions": {
            "session_id": "VARCHAR",
            "startup_id": "INTEGER",
            "action_type": "VARCHAR",
            "department": "VARCHAR",
            "title": "VARCHAR",
            "payload_json": "TEXT",
            "status": "VARCHAR",
            "created_at": "DATETIME",
        },
        "badges": {
            "session_id": "VARCHAR",
            "startup_id": "INTEGER",
            "badge_id": "VARCHAR",
            "name": "VARCHAR",
            "category": "VARCHAR",
            "payload_json": "TEXT",
            "created_at": "DATETIME",
        },
        "deck_jobs": {
            "session_id": "VARCHAR",
            "startup_id": "INTEGER",
            "deck_type": "VARCHAR",
            "status": "VARCHAR",
            "payload_json": "TEXT",
            "created_at": "DATETIME",
        },
        "document_jobs": {
            "session_id": "VARCHAR",
            "startup_id": "INTEGER",
            "doc_type": "VARCHAR",
            "status": "VARCHAR",
            "payload_json": "TEXT",
            "created_at": "DATETIME",
        },
    }

    async with engine.begin() as conn:
        for table, columns in required_columns.items():
            result = await conn.exec_driver_sql(f"PRAGMA table_info({table})")
            existing = {row[1] for row in result.fetchall()}
            if not existing:
                continue

            for column_name, column_type in columns.items():
                if column_name not in existing:
                    await conn.exec_driver_sql(
                        f"ALTER TABLE {table} ADD COLUMN {column_name} {column_type}"
                    )


@app.on_event("startup")
async def startup_event():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    await ensure_sqlite_columns()


async def upsert_session(
    session_id: str,
    payload: Dict[str, Any],
    startup_id: int = 1,
    founder_id: int = 1,
    privacy_mode: str = "structured_only",
) -> None:
    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(PulseSessionRow).where(PulseSessionRow.session_id == session_id)
        )
        row = result.scalar_one_or_none()

        memory_payload = {
            "partial_memory": payload.get("partial_memory", {}),
            "section_progress": payload.get("section_progress", {}),
            "missing_fields": payload.get("missing_fields", []),
            "operator_notes": payload.get("operator_notes", ""),
            "step": payload.get("step", {}),
        }

        if row:
            row.status = payload.get("status", row.status)
            row.memory_json = json_dumps(memory_payload)
            if payload.get("result"):
                row.result_json = json_dumps(payload.get("result"))
            row.updated_at = now_dt()
        else:
            row = PulseSessionRow(
                session_id=session_id,
                startup_id=startup_id,
                founder_id=founder_id,
                status=payload.get("status", "active"),
                privacy_mode=privacy_mode,
                memory_json=json_dumps(memory_payload),
                result_json=json_dumps(payload.get("result", {})),
            )
            db.add(row)

        await db.commit()


async def save_turn(
    session_id: str,
    step_id: str,
    event: str,
    transcript: str,
    step: Dict[str, Any],
    ai_runtime: Optional[Dict[str, Any]] = None,
    extraction: Optional[Dict[str, Any]] = None,
) -> None:
    async with AsyncSessionLocal() as db:
        db.add(
            SessionTurnRow(
                session_id=session_id,
                step_id=step_id or "",
                event=event,
                transcript=transcript or "",
                step_json=json_dumps(step or {}),
                ai_runtime_json=json_dumps(ai_runtime or {}),
                extraction_json=json_dumps(extraction or {}),
            )
        )
        await db.commit()


async def persist_final_outputs(session_id: str, response: Dict[str, Any]) -> None:
    result = response.get("result", {}) or {}

    async with AsyncSessionLocal() as db:
        await db.execute(
            select(PulseSessionRow).where(PulseSessionRow.session_id == session_id)
        )

        for badge in result.get("badges", []) or []:
            db.add(
                BadgeRow(
                    session_id=session_id,
                    startup_id=int(result.get("startup_id", 1) or 1),
                    badge_id=str(badge.get("id", badge.get("badge_id", badge.get("name", "badge")))),
                    name=str(badge.get("name", "Badge")),
                    category=str(badge.get("category", "general")),
                    payload_json=json_dumps(badge),
                )
            )

        for deck in result.get("deck_actions", []) or []:
            db.add(
                DeckJobRow(
                    session_id=session_id,
                    startup_id=int(result.get("startup_id", 1) or 1),
                    deck_type=str(deck.get("deck_type", deck.get("type", "deck"))),
                    payload_json=json_dumps(deck),
                )
            )

        for doc in result.get("document_actions", []) or []:
            db.add(
                DocumentJobRow(
                    session_id=session_id,
                    startup_id=int(result.get("startup_id", 1) or 1),
                    doc_type=str(doc.get("doc_type", doc.get("type", "document"))),
                    payload_json=json_dumps(doc),
                )
            )

        action_items = (
            result.get("actions", [])
            or result.get("qstp", {}).get("recommended_actions", [])
            or []
        )

        for action in action_items:
            db.add(
                ActionRow(
                    session_id=session_id,
                    startup_id=int(result.get("startup_id", 1) or 1),
                    action_type=str(action.get("action_type", action.get("type", "action"))),
                    department=action.get("department"),
                    title=str(action.get("title", "Pulse action")),
                    payload_json=json_dumps(action),
                )
            )

        row_result = await db.execute(
            select(PulseSessionRow).where(PulseSessionRow.session_id == session_id)
        )
        row = row_result.scalar_one_or_none()
        if row:
            row.status = response.get("status", "complete")
            row.result_json = json_dumps(result)
            row.updated_at = now_dt()

        await db.commit()


@app.get("/health")
async def health():
    return {
        "ok": True,
        "service": "pulse-backend",
        "version": "3.0.0",
        "time": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/debug/openai")
async def debug_openai():
    return openai_engine.status()


@app.get("/debug/key")
async def debug_key():
    key = os.getenv("OPENAI_API_KEY", "")
    return {
        "key_loaded": bool(key),
        "key_prefix": key[:12] if key else None,
        "key_suffix": key[-8:] if key else None,
        "tts_model": os.getenv("OPENAI_TTS_MODEL"),
        "tts_provider": os.getenv("TTS_PROVIDER"),
        "elevenlabs_key_loaded": bool(os.getenv("ELEVENLABS_API_KEY")),
        "elevenlabs_voice_id_loaded": bool(os.getenv("ELEVENLABS_VOICE_ID")),
    }


@app.post("/pulse/session/start")
async def start_session(payload: StartSessionRequest):
    try:
        startup_context = payload.startup_context or {
            "startup_id": payload.startup_id,
            "name": "AquaSense AI",
            "sector": "Water / Climate",
            "stage": "Pilot Validation",
            "program": "QSTP Incubation",
        }

        founder_context = payload.founder_context or {
            "founder_id": payload.founder_id,
            "name": "Founder",
            "session_goal": "calm weekly check-in and KPI/impact capture",
        }

        response = await operator.start(
            startup_context=startup_context,
            founder_context=founder_context,
            privacy_mode=payload.privacy_mode,
        )

        await upsert_session(
            response["session_id"],
            response,
            payload.startup_id,
            payload.founder_id,
            payload.privacy_mode,
        )

        await save_turn(
            response["session_id"],
            response["step"]["step_id"],
            "session_started",
            "",
            response["step"],
            response.get("ai_runtime"),
        )

        return response

    except OpenAIUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"PulseSessionOperator start failed: {exc}",
        )


@app.post("/pulse/session/next")
async def next_session(payload: NextSessionRequest):
    try:
        response = await operator.next(
            session_id=payload.session_id,
            step_id=payload.step_id or "",
            transcript=payload.transcript,
            event=payload.event,
        )

        await save_turn(
            session_id=payload.session_id,
            step_id=payload.step_id or response.get("step", {}).get("step_id", ""),
            event=payload.event,
            transcript=payload.transcript,
            step=response.get("step", {}),
            ai_runtime=response.get("ai_runtime"),
            extraction={
                "micro_ack": response.get("micro_ack"),
                "missing_fields": response.get("missing_fields", []),
                "section_progress": response.get("section_progress", {}),
            },
        )

        await upsert_session(payload.session_id, response)

        if response.get("status") == "complete":
            await persist_final_outputs(payload.session_id, response)

        return response

    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"PulseSessionOperator next failed: {exc}",
        )


@app.post("/pulse/session/finish")
async def finish_session(payload: FinishSessionRequest):
    try:
        response = await operator.finish(payload.session_id)
        await upsert_session(payload.session_id, response)
        await persist_final_outputs(payload.session_id, response)
        return response

    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"PulseSessionOperator finish failed: {exc}",
        )


@app.get("/pulse/session/{session_id}")
async def get_session(session_id: str):
    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(PulseSessionRow).where(PulseSessionRow.session_id == session_id)
        )
        row = result.scalar_one_or_none()

        if not row:
            raise HTTPException(status_code=404, detail="Session not found")

        return {
            "session_id": row.session_id,
            "startup_id": row.startup_id,
            "founder_id": row.founder_id,
            "status": row.status,
            "privacy_mode": row.privacy_mode,
            "memory": json_loads(row.memory_json, {}),
            "result": json_loads(row.result_json, {}),
            "created_at": row.created_at.isoformat() if row.created_at else None,
            "updated_at": row.updated_at.isoformat() if row.updated_at else None,
        }


@app.post("/audio/tts")
async def audio_tts(payload: TTSRequest):
    try:
        return await openai_engine.tts_audio(
            text=payload.text,
            voice_style=payload.voice_style,
            tone=payload.tone,
            response_format=payload.response_format,
        )
    except Exception as exc:
        return {
            "audio_base64": None,
            "mime_type": "audio/mp3",
            "fallback_required": True,
            "ai_runtime": {
                "mode": "fallback",
                "provider": "browser",
                "fallback_used": True,
                "reason": str(exc),
            },
        }


@app.post("/audio/stt")
async def audio_stt(file: UploadFile = File(...)):
    try:
        data = await file.read()
        return await openai_engine.transcribe_audio(
            audio_bytes=data,
            filename=file.filename or "audio.webm",
            content_type=file.content_type or "audio/webm",
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"OpenAI STT failed: {exc}")


@app.post("/audio/stt-and-next")
async def audio_stt_and_next(
    session_id: str = Form(...),
    step_id: str = Form(""),
    event: str = Form("founder_answer"),
    file: UploadFile = File(...),
):
    try:
        data = await file.read()

        transcript = await openai_engine.transcribe_audio(
            audio_bytes=data,
            filename=file.filename or "audio.webm",
            content_type=file.content_type or "audio/webm",
        )

        response = await operator.next(
            session_id=session_id,
            step_id=step_id,
            transcript=transcript.get("text", ""),
            event=event,
        )

        response["transcription"] = transcript

        await save_turn(
            session_id=session_id,
            step_id=step_id or response.get("step", {}).get("step_id", ""),
            event=event,
            transcript=transcript.get("text", ""),
            step=response.get("step", {}),
            ai_runtime=response.get("ai_runtime"),
        )

        await upsert_session(session_id, response)

        return response

    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"STT + session next failed: {exc}",
        )


@app.post("/actions/email-draft")
async def email_draft(payload: EmailDraftRequest):
    try:
        context = {
            "session_id": payload.session_id,
            "startup_name": payload.startup_name,
            "recipient_type": payload.recipient_type,
            "context": payload.context,
        }

        response = await operator.draft_email(context)

        if payload.session_id:
            async with AsyncSessionLocal() as db:
                db.add(
                    ActionRow(
                        session_id=payload.session_id,
                        startup_id=1,
                        action_type="email_draft",
                        department=response.get("department"),
                        title=response.get("subject", "Pulse email draft"),
                        payload_json=json_dumps(response),
                        status="drafted",
                    )
                )
                await db.commit()

        return response

    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"EmailAgent failed: {exc}")


@app.post("/actions/deck")
async def deck_action(payload: DeckRequest):
    try:
        context = {
            "startup_context": payload.startup_context,
            "pulse_context": payload.pulse_context,
        }

        response = await operator.generate_deck_plan(
            session_id=payload.session_id,
            deck_type=payload.deck_type,
            context=context,
        )

        if payload.session_id:
            async with AsyncSessionLocal() as db:
                db.add(
                    DeckJobRow(
                        session_id=payload.session_id,
                        startup_id=1,
                        deck_type=payload.deck_type,
                        payload_json=json_dumps(response),
                        status="proposed",
                    )
                )
                await db.commit()

        return response

    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"DeckAgent failed: {exc}")


@app.post("/actions/document")
async def document_action(payload: DocumentRequest):
    try:
        response = await operator.generate_document_plan(
            session_id=payload.session_id,
            doc_type=payload.doc_type,
            context=payload.context,
        )

        if payload.session_id:
            async with AsyncSessionLocal() as db:
                db.add(
                    DocumentJobRow(
                        session_id=payload.session_id,
                        startup_id=1,
                        doc_type=payload.doc_type,
                        payload_json=json_dumps(response),
                        status="proposed",
                    )
                )
                await db.commit()

        return response

    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"DocumentAgent failed: {exc}")


@app.post("/actions/resource")
async def resource_action(payload: ResourceRequest):
    try:
        context = payload.context or {}

        response = {
            "ok": True,
            "resource_type": payload.resource_type,
            "session_id": payload.session_id,
            "title": context.get("title", "Pulse support packet"),
            "message": "Resource prepared and marked as sent in demo mode.",
            "payload": context,
        }

        if payload.session_id:
            async with AsyncSessionLocal() as db:
                db.add(
                    ActionRow(
                        session_id=payload.session_id,
                        startup_id=1,
                        action_type="resource_handoff",
                        department=context.get("department"),
                        title=response["title"],
                        payload_json=json_dumps(response),
                        status="prepared",
                    )
                )
                await db.commit()

        return response

    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Resource handoff failed: {exc}")


@app.get("/qstp/dashboard")
async def qstp_dashboard():
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(PulseSessionRow).order_by(PulseSessionRow.id.desc()).limit(20))
        sessions = result.scalars().all()

        return {
            "portfolio_summary": {
                "startup_count": len(sessions) or 1,
                "active_sessions": len([s for s in sessions if s.status == "active"]),
                "completed_sessions": len([s for s in sessions if s.status == "complete"]),
                "system_mode": "demo_live",
            },
            "sessions": [
                {
                    "session_id": row.session_id,
                    "startup_id": row.startup_id,
                    "status": row.status,
                    "memory": json_loads(row.memory_json, {}),
                    "result": json_loads(row.result_json, {}),
                    "updated_at": row.updated_at.isoformat() if row.updated_at else None,
                }
                for row in sessions
            ],
        }


@app.get("/founder/{startup_id}/dashboard")
async def founder_dashboard(startup_id: int = 1):
    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(PulseSessionRow)
            .where(PulseSessionRow.startup_id == startup_id)
            .order_by(PulseSessionRow.id.desc())
            .limit(1)
        )
        row = result.scalar_one_or_none()

        if not row:
            return {
                "startup": {
                    "startup_id": startup_id,
                    "name": "AquaSense AI",
                    "sector": "Water / Climate",
                    "stage": "Pilot Validation",
                },
                "pulse": None,
                "message": "No Pulse session yet.",
            }

        return {
            "startup": {
                "startup_id": row.startup_id,
                "name": "AquaSense AI",
                "sector": "Water / Climate",
                "stage": "Pilot Validation",
            },
            "session_id": row.session_id,
            "status": row.status,
            "memory": json_loads(row.memory_json, {}),
            "pulse": json_loads(row.result_json, {}),
        }


@app.post("/demo/reset")
async def demo_reset():
    operator.sessions.clear()

    async with AsyncSessionLocal() as db:
        # Keep DB records for audit/demo continuity.
        await db.commit()

    return {"ok": True, "message": "In-memory sessions reset. DB records preserved."}