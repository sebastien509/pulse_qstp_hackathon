from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import Column, Integer, String, Text, create_engine
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from ai_engine import (
    AI_MODE,
    generate_booking,
    generate_email_draft,
    generate_internal_memo,
    generate_report,
    structure_pulse_input,
    synthesize_speech,
    transcribe_audio_bytes,
    tts_script_for_stage,
)

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./pulse.db")
FRONTEND_ORIGINS = os.getenv("FRONTEND_ORIGINS", "http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173").split(",")

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {})
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base = declarative_base()


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class Startup(Base):
    __tablename__ = "startups"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    founder_name = Column(String, default="")
    founder_email = Column(String, default="")
    sector = Column(String, default="")
    subsector = Column(String, default="")
    stage = Column(String, default="")
    program_track = Column(String, default="QSTP Incubation")
    status = Column(String, default="Active")
    qnv2030_alignment_area = Column(String, default="")
    priority_sector = Column(String, default="")
    created_at = Column(String, default=now_iso)


class PulseSession(Base):
    __tablename__ = "pulse_sessions"
    id = Column(Integer, primary_key=True, index=True)
    startup_id = Column(Integer, index=True)
    raw_text = Column(Text, default="")
    redacted_text = Column(Text, default="")
    session_mode = Column(String, default="voice_text_demo")
    privacy_mode = Column(String, default="structured_only")
    mood = Column(String, default="")
    energy_score = Column(Integer, default=0)
    stress_score = Column(Integer, default=0)
    confidence_score = Column(Integer, default=0)
    burnout_risk_level = Column(String, default="Low")
    summary = Column(Text, default="")
    created_at = Column(String, default=now_iso)


class KPISnapshot(Base):
    __tablename__ = "kpi_snapshots"
    id = Column(Integer, primary_key=True, index=True)
    startup_id = Column(Integer, index=True)
    session_id = Column(Integer, index=True)
    financial_json = Column(Text, default="{}")
    sales_json = Column(Text, default="{}")
    product_json = Column(Text, default="{}")
    team_json = Column(Text, default="{}")
    impact_json = Column(Text, default="{}")
    engagement_json = Column(Text, default="{}")
    derived_scores_json = Column(Text, default="{}")
    created_at = Column(String, default=now_iso)


class Insight(Base):
    __tablename__ = "insights"
    id = Column(Integer, primary_key=True, index=True)
    startup_id = Column(Integer, index=True)
    session_id = Column(Integer, index=True)
    audience = Column(String, default="qstp")
    type = Column(String, default="general")
    title = Column(String, default="")
    summary = Column(Text, default="")
    severity = Column(String, default="neutral")
    confidence = Column(Integer, default=80)
    recommended_action = Column(Text, default="")
    created_at = Column(String, default=now_iso)


class ActionLog(Base):
    __tablename__ = "actions"
    id = Column(Integer, primary_key=True, index=True)
    startup_id = Column(Integer, index=True)
    session_id = Column(Integer, index=True, nullable=True)
    action_type = Column(String, default="")
    department = Column(String, default="")
    title = Column(String, default="")
    payload_json = Column(Text, default="{}")
    status = Column(String, default="draft")
    created_at = Column(String, default=now_iso)


Base.metadata.create_all(bind=engine)

app = FastAPI(title="Pulse Phase 1 Backend", version="1.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[x.strip() for x in FRONTEND_ORIGINS if x.strip()] + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ----------------------- Schemas -----------------------
class SessionAnswer(BaseModel):
    question_id: str
    question: Optional[str] = None
    answer: Optional[str] = None
    extraction: Optional[List[str]] = None


class PulseSessionIn(BaseModel):
    startup_id: int = 1
    founder_id: Optional[int] = 1
    session_mode: str = "voice_text_demo"
    raw_text: str = ""
    answers: List[SessionAnswer] = Field(default_factory=list)
    privacy_mode: str = "structured_only"


class TTSIn(BaseModel):
    text: Optional[str] = None
    stage: str = "question"
    voice_style: str = "calm"
    response_format: str = "mp3"


class ActionIn(BaseModel):
    startup_id: int = 1
    session_id: Optional[int] = None
    title: Optional[str] = None
    department: Optional[str] = None
    action_type: Optional[str] = None
    to: Optional[str] = None
    context: Dict[str, Any] = Field(default_factory=dict)


# ----------------------- Helpers -----------------------
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def startup_to_dict(s: Startup) -> Dict[str, Any]:
    return {
        "id": s.id,
        "name": s.name,
        "founder_name": s.founder_name,
        "founder": s.founder_name,
        "founder_email": s.founder_email,
        "sector": s.sector,
        "subsector": s.subsector,
        "stage": s.stage,
        "program_track": s.program_track,
        "status": s.status,
        "qnv2030_alignment_area": s.qnv2030_alignment_area,
        "priority_sector": s.priority_sector,
    }


def latest_session(db: Session, startup_id: int) -> Optional[PulseSession]:
    return db.query(PulseSession).filter(PulseSession.startup_id == startup_id).order_by(PulseSession.id.desc()).first()


def latest_snapshot(db: Session, startup_id: int) -> Optional[KPISnapshot]:
    return db.query(KPISnapshot).filter(KPISnapshot.startup_id == startup_id).order_by(KPISnapshot.id.desc()).first()


def json_load(value: str, default: Any) -> Any:
    try:
        return json.loads(value or "")
    except Exception:
        return default


def build_startup_card(db: Session, s: Startup) -> Dict[str, Any]:
    snap = latest_snapshot(db, s.id)
    scores = json_load(snap.derived_scores_json, {}) if snap else {}
    impact = json_load(snap.impact_json, {}) if snap else {}
    actions = db.query(ActionLog).filter(ActionLog.startup_id == s.id).order_by(ActionLog.id.desc()).limit(1).all()
    latest_action = actions[0].title if actions else "No urgent action"
    return {
        **startup_to_dict(s),
        "health": scores.get("health_score", 70),
        "momentum": scores.get("momentum_score", 66),
        "risk": scores.get("risk_score", 42),
        "impact": impact.get("impact_score", scores.get("impact_score", 58)),
        "need": latest_action,
        "qnv": scores.get("qnv2030_alignment_score", impact.get("qnv2030_alignment_score", 60)),
    }


def seed_if_empty(db: Session):
    if db.query(Startup).count() > 0:
        return
    startups = [
        Startup(id=1, name="AquaSense AI", founder_name="Sara Ahmed", founder_email="sara@aquasense.ai", sector="Water / Climate", subsector="Water Intelligence", stage="Pilot Validation", status="High momentum", qnv2030_alignment_area="Sustainability, water access, underserved communities", priority_sector="Water"),
        Startup(id=2, name="MedRoute", founder_name="Omar Nasser", founder_email="omar@medroute.qa", sector="HealthTech", subsector="Care Navigation", stage="MVP", status="Needs support", qnv2030_alignment_area="Healthcare access", priority_sector="Health"),
        Startup(id=3, name="FinPilot", founder_name="Lina Saleh", founder_email="lina@finpilot.qa", sector="FinTech", subsector="SME Finance", stage="Early Revenue", status="Growing", qnv2030_alignment_area="Economic diversification", priority_sector="Finance"),
        Startup(id=4, name="EduBridge", founder_name="Maha Ali", founder_email="maha@edubridge.qa", sector="EdTech", subsector="Workforce Learning", stage="Pilot", status="Inactive risk", qnv2030_alignment_area="Human development", priority_sector="Education"),
        Startup(id=5, name="GreenGrid", founder_name="Yousef Karim", founder_email="yousef@greengrid.qa", sector="Energy", subsector="Grid Optimization", stage="POC", status="Strong impact", qnv2030_alignment_area="Environmental development", priority_sector="Energy"),
        Startup(id=6, name="LogiFlow", founder_name="Nour Hassan", founder_email="nour@logiflow.qa", sector="Logistics", subsector="AI Routing", stage="MVP", status="Stable", qnv2030_alignment_area="Logistics and trade", priority_sector="Logistics"),
    ]
    db.add_all(startups)
    db.commit()


# ----------------------- Routes -----------------------
@app.on_event("startup")
def on_startup():
    db = SessionLocal()
    try:
        seed_if_empty(db)
    finally:
        db.close()


@app.get("/health")
def health():
    return {"ok": True, "service": "pulse-backend", "ai_mode": AI_MODE, "time": now_iso()}


@app.post("/seed")
def seed():
    db = SessionLocal()
    try:
        seed_if_empty(db)
        return {"ok": True, "count": db.query(Startup).count()}
    finally:
        db.close()


@app.post("/demo/reset")
def reset_demo():
    db = SessionLocal()
    try:
        db.query(ActionLog).delete()
        db.query(Insight).delete()
        db.query(KPISnapshot).delete()
        db.query(PulseSession).delete()
        db.commit()
        seed_if_empty(db)
        return {"ok": True}
    finally:
        db.close()


@app.post("/pulse/session")
def create_pulse_session(payload: PulseSessionIn):
    db = SessionLocal()
    try:
        seed_if_empty(db)
        startup = db.get(Startup, payload.startup_id) or db.get(Startup, 1)
        startup_ctx = startup_to_dict(startup)
        answer_text = "\n".join([a.answer or "" for a in payload.answers if a.answer])
        raw_text = payload.raw_text or answer_text
        result = structure_pulse_input(raw_text, startup_ctx)
        mental = result.get("mental", {})

        session = PulseSession(
            startup_id=startup.id,
            raw_text=raw_text if payload.privacy_mode == "demo" else "",
            redacted_text=result.get("redacted_text", ""),
            session_mode=payload.session_mode,
            privacy_mode=payload.privacy_mode,
            mood=mental.get("mood", ""),
            energy_score=mental.get("energy_score", 0),
            stress_score=mental.get("stress_score", 0),
            confidence_score=mental.get("confidence_score", 0),
            burnout_risk_level=mental.get("burnout_risk_level", "Low"),
            summary=mental.get("founder_summary", ""),
        )
        db.add(session)
        db.commit()
        db.refresh(session)

        business = result.get("business_kpis", {})
        impact = result.get("impact_kpis", {})
        derived = result.get("derived_scores", {})
        snapshot = KPISnapshot(
            startup_id=startup.id,
            session_id=session.id,
            financial_json=json.dumps({k: business.get(k) for k in ["weekly_revenue", "revenue_mrr", "funding_raised_total", "funding_raised_this_period", "runway_months", "burn_rate_monthly"]}),
            sales_json=json.dumps({k: business.get(k) for k in ["pocs_signed", "pocs_converted", "partnerships_signed", "strategic_partnerships_pending"]}),
            product_json=json.dumps({"technical_blockers": business.get("technical_blockers"), "deployment_readiness_score": derived.get("pilot_readiness_score", 70)}),
            team_json=json.dumps({k: business.get(k) for k in ["headcount_total", "hires_this_week"]} | {"energy_score": mental.get("energy_score"), "stress_score": mental.get("stress_score"), "confidence_score": mental.get("confidence_score")}),
            impact_json=json.dumps(impact),
            engagement_json=json.dumps({"weekly_checkin_completed": True, "checkin_streak": 3, "program_engagement_score": derived.get("engagement_score", 94)}),
            derived_scores_json=json.dumps(derived),
        )
        db.add(snapshot)

        for i in result.get("insights", []):
            db.add(Insight(startup_id=startup.id, session_id=session.id, audience="qstp", type=i.get("type", "general"), title=i.get("title", ""), summary=i.get("summary", ""), severity=i.get("severity", "neutral"), confidence=i.get("confidence", 80), recommended_action=i.get("recommended_action", "")))
        for a in result.get("qstp_actions", []):
            db.add(ActionLog(startup_id=startup.id, session_id=session.id, action_type=a.get("action_type", ""), department=a.get("department", ""), title=a.get("title", ""), payload_json=json.dumps(a), status="draft"))
        db.commit()

        result["session_id"] = session.id
        result["startup_id"] = startup.id
        return result
    finally:
        db.close()


@app.get("/founder/{startup_id}/dashboard")
def founder_dashboard(startup_id: int):
    db = SessionLocal()
    try:
        seed_if_empty(db)
        startup = db.get(Startup, startup_id) or db.get(Startup, 1)
        session = latest_session(db, startup.id)
        snap = latest_snapshot(db, startup.id)
        insights = db.query(Insight).filter(Insight.startup_id == startup.id).order_by(Insight.id.desc()).limit(6).all()
        actions = db.query(ActionLog).filter(ActionLog.startup_id == startup.id).order_by(ActionLog.id.desc()).limit(6).all()
        pulse = {
            "mental": {
                "mood": session.mood if session else "Motivated but stretched",
                "energy_score": session.energy_score if session else 72,
                "stress_score": session.stress_score if session else 48,
                "confidence_score": session.confidence_score if session else 81,
                "burnout_risk_level": session.burnout_risk_level if session else "Medium",
                "founder_summary": session.summary if session else "Your weekly Pulse is ready. Keep next week focused and low-admin.",
            },
            "business_kpis": json_load(snap.financial_json, {}) | json_load(snap.sales_json, {}) | json_load(snap.team_json, {}) if snap else {},
            "impact_kpis": json_load(snap.impact_json, {}) if snap else {},
            "derived_scores": json_load(snap.derived_scores_json, {}) if snap else {"momentum_score": 91, "support_urgency_score": 78},
            "insights": [{"type": i.type, "title": i.title, "summary": i.summary, "severity": i.severity, "confidence": i.confidence} for i in insights],
            "founder_next_steps": [{"title": a.title, "department": a.department, "action_type": a.action_type, "priority": "High"} for a in actions],
        }
        return {"startup": startup_to_dict(startup), "pulse": pulse}
    finally:
        db.close()


@app.get("/qstp/dashboard")
def qstp_dashboard():
    db = SessionLocal()
    try:
        seed_if_empty(db)
        startup_rows = db.query(Startup).all()
        cards = [build_startup_card(db, s) for s in startup_rows]
        insights = db.query(Insight).order_by(Insight.id.desc()).limit(10).all()
        actions = db.query(ActionLog).order_by(ActionLog.id.desc()).limit(10).all()
        checked_in = db.query(PulseSession.startup_id).distinct().count()
        portfolio = {
            "total_startups": 300,
            "tracked_demo_startups": len(cards),
            "checked_in": max(214, checked_in),
            "completion_rate": 71,
            "high_momentum": sum(1 for c in cards if c.get("momentum", 0) >= 80) or 38,
            "support_needed": max(42, len(actions)),
            "high_risk": sum(1 for c in cards if c.get("risk", 0) >= 70) or 16,
            "funding_raised": "$18.4M",
            "jobs_created": 612,
            "qnv_alignment": 84,
            "impact_score": 79,
        }
        sector_map: Dict[str, Dict[str, Any]] = {}
        for c in cards:
            sec = c.get("sector", "Other")
            sector_map.setdefault(sec, {"sector": sec, "startup_count": 0, "avg_momentum": 0, "avg_impact": 0, "top_need": c.get("need", "")})
            sector_map[sec]["startup_count"] += 1
            sector_map[sec]["avg_momentum"] += c.get("momentum", 0)
            sector_map[sec]["avg_impact"] += c.get("impact", 0)
        for sec in sector_map.values():
            n = sec["startup_count"] or 1
            sec["avg_momentum"] = round(sec["avg_momentum"] / n)
            sec["avg_impact"] = round(sec["avg_impact"] / n)
        return {
            "portfolio": portfolio,
            "sector_breakdown": list(sector_map.values()),
            "startups": cards,
            "insights": [{"type": i.type, "title": i.title, "summary": i.summary, "severity": i.severity, "confidence": i.confidence} for i in insights],
            "actions": [{"id": a.id, "title": a.title, "department": a.department, "action_type": a.action_type, "status": a.status} for a in actions],
        }
    finally:
        db.close()


@app.get("/qstp/startups/{startup_id}")
def startup_detail(startup_id: int):
    db = SessionLocal()
    try:
        seed_if_empty(db)
        startup = db.get(Startup, startup_id) or db.get(Startup, 1)
        session = latest_session(db, startup.id)
        snap = latest_snapshot(db, startup.id)
        insights = db.query(Insight).filter(Insight.startup_id == startup.id).order_by(Insight.id.desc()).limit(10).all()
        actions = db.query(ActionLog).filter(ActionLog.startup_id == startup.id).order_by(ActionLog.id.desc()).limit(10).all()
        return {
            "startup": build_startup_card(db, startup),
            "latest_session": {
                "id": session.id,
                "mood": session.mood,
                "energy_score": session.energy_score,
                "stress_score": session.stress_score,
                "confidence_score": session.confidence_score,
                "summary": session.summary,
                "created_at": session.created_at,
            } if session else None,
            "kpis": {
                "financial": json_load(snap.financial_json, {}) if snap else {},
                "sales": json_load(snap.sales_json, {}) if snap else {},
                "product": json_load(snap.product_json, {}) if snap else {},
                "team": json_load(snap.team_json, {}) if snap else {},
                "impact": json_load(snap.impact_json, {}) if snap else {},
                "engagement": json_load(snap.engagement_json, {}) if snap else {},
                "derived": json_load(snap.derived_scores_json, {}) if snap else {},
            },
            "insights": [{"type": i.type, "title": i.title, "summary": i.summary, "severity": i.severity, "confidence": i.confidence} for i in insights],
            "recommended_actions": [{"id": a.id, "title": a.title, "department": a.department, "action_type": a.action_type, "status": a.status} for a in actions],
        }
    finally:
        db.close()


@app.post("/actions/email-draft")
def action_email(payload: ActionIn):
    data = {**payload.context, "title": payload.title, "department": payload.department, "to": payload.to, "startup_name": payload.context.get("startup_name", "AquaSense AI")}
    return generate_email_draft(data)


@app.post("/actions/report")
def action_report(payload: ActionIn):
    return generate_report({**payload.context, "title": payload.title, "department": payload.department, "startup_name": payload.context.get("startup_name", "AquaSense AI")})


@app.post("/actions/internal-memo")
def action_memo(payload: ActionIn):
    return generate_internal_memo({**payload.context, "title": payload.title, "department": payload.department, "startup_name": payload.context.get("startup_name", "AquaSense AI")})


@app.post("/actions/booking")
def action_booking(payload: ActionIn):
    return generate_booking({**payload.context, "title": payload.title, "department": payload.department or "Business Development"})


@app.post("/actions/resource")
def action_resource(payload: ActionIn):
    return {"ok": True, "message": "Resource prepared and marked as sent in demo mode.", "resource": payload.title, "department": payload.department}


@app.post("/actions/department-referral")
def action_referral(payload: ActionIn):
    return generate_email_draft({**payload.context, "title": payload.title or "Department Referral", "department": payload.department, "to": payload.to})


@app.post("/actions/export-kpi")
def action_export_kpi(payload: ActionIn):
    db = SessionLocal()
    try:
        startup = db.get(Startup, payload.startup_id) or db.get(Startup, 1)
        detail = startup_detail(startup.id)
        return {"title": f"{startup.name} KPI Export", "format": "json", "data": detail}
    finally:
        db.close()


# ----------------------- Audio -----------------------
@app.post("/audio/tts")
def audio_tts(payload: TTSIn):
    style, stage_text = tts_script_for_stage(payload.stage, payload.text)
    voice_style = payload.voice_style or style
    text = payload.text or stage_text
    audio_bytes, mime = synthesize_speech(text=text, voice_style=voice_style, response_format=payload.response_format)
    headers = {"X-Pulse-Voice-Style": voice_style, "X-Pulse-Stage": payload.stage}
    return Response(content=audio_bytes, media_type=mime, headers=headers)


@app.post("/audio/session-voice")
def audio_session_voice(stage: str = Form("intro"), prompt: Optional[str] = Form(None), voice_style: Optional[str] = Form(None)):
    style, text = tts_script_for_stage(stage, prompt)
    audio_bytes, mime = synthesize_speech(text=text, voice_style=voice_style or style)
    return Response(content=audio_bytes, media_type=mime, headers={"X-Pulse-Text": text[:200], "X-Pulse-Voice-Style": voice_style or style})


@app.post("/audio/stt")
async def audio_stt(file: UploadFile = File(...)):
    data = await file.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty audio file")
    return transcribe_audio_bytes(data, filename=file.filename or "pulse_audio.webm", mime_type=file.content_type or "audio/webm")


@app.post("/audio/stt-and-session")
async def audio_stt_and_session(startup_id: int = Form(1), privacy_mode: str = Form("structured_only"), file: UploadFile = File(...)):
    data = await file.read()
    transcribed = transcribe_audio_bytes(data, filename=file.filename or "pulse_audio.webm", mime_type=file.content_type or "audio/webm")
    payload = PulseSessionIn(startup_id=startup_id, raw_text=transcribed.get("text", ""), session_mode="audio_upload", privacy_mode=privacy_mode)
    result = create_pulse_session(payload)
    return {"transcription": transcribed, "pulse": result}
