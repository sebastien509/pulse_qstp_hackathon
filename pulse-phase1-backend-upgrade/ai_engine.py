"""OpenAI + Pulse AI engine.

Supports:
- Structured KPI/impact/wellbeing extraction
- Founder/QSTP insight generation
- Action drafts
- TTS for guided feel-good session voice
- STT for uploaded founder audio

Set AI_MODE=mock, live, or hybrid. Hybrid tries OpenAI and falls back safely.
"""
from __future__ import annotations

import json
import os
import re
import tempfile
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from dotenv import load_dotenv
from openai import OpenAI

from agents import (
    BookingAgent,
    EmailAgent,
    ImpactAgent,
    KPIAgent,
    QSTPDecisionAgent,
    ReportAgent,
    ResourceRoutingAgent,
    WellbeingAgent,
)

load_dotenv()

AI_MODE = os.getenv("AI_MODE", "hybrid").lower()
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
OPENAI_TEXT_MODEL = os.getenv("OPENAI_TEXT_MODEL", "gpt-4o-mini")
OPENAI_TTS_MODEL = os.getenv("OPENAI_TTS_MODEL", "gpt-4o-mini-tts")
OPENAI_STT_MODEL = os.getenv("OPENAI_STT_MODEL", "gpt-4o-mini-transcribe")
OPENAI_TTS_FORMAT = os.getenv("OPENAI_TTS_FORMAT", "mp3")

client = OpenAI(api_key=OPENAI_API_KEY) if OPENAI_API_KEY else None

VOICE_OPTIONS = {
    "calm": {
        "voice": "sage",
        "instructions": "Speak with a warm, calm, reassuring founder-coach tone. Slow rhythm, soft pauses, gentle intonation. Make it feel like a relaxed guided reflection, not a corporate assistant.",
    },
    "warm": {
        "voice": "alloy",
        "instructions": "Speak warmly and clearly with a supportive mentor tone. Natural pace, soft confidence, encouraging emphasis.",
    },
    "breath": {
        "voice": "shimmer",
        "instructions": "Speak very slowly and softly for a breathing exercise. Use calm pauses between phrases. Keep the energy low, safe, and grounded.",
    },
    "focus": {
        "voice": "ash",
        "instructions": "Speak with calm precision and focus. Slightly slower than normal, confident but not forceful.",
    },
    "celebrate": {
        "voice": "nova",
        "instructions": "Speak with gentle celebration, positive energy, and warmth. Encourage the founder without sounding exaggerated.",
    },
}


def redact_sensitive(text: str) -> str:
    """Lightweight demo redaction before AI/storage."""
    if not text:
        return ""
    text = re.sub(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", "[EMAIL]", text)
    text = re.sub(r"(?:\+?\d[\d\s().-]{7,}\d)", "[PHONE]", text)
    text = re.sub(r"\b(?:passport|id|qid|national id)\s*[:#-]?\s*[A-Za-z0-9-]+", "[ID]", text, flags=re.I)
    return text


def load_startup_context(startup: Optional[Dict[str, Any]]) -> Dict[str, Any]:
    return startup or {
        "id": 1,
        "name": "AquaSense AI",
        "founder_name": "Sara Ahmed",
        "sector": "Water / Climate",
        "stage": "Pilot Validation",
        "qnv2030_alignment_area": "Sustainability, water access, underserved communities",
    }


def deterministic_structure(raw_text: str, startup_context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    text = redact_sensitive(raw_text)
    startup = load_startup_context(startup_context)
    router = ResourceRoutingAgent()
    resources = router.match(text)
    kpis = KPIAgent().extract(text)
    impact = ImpactAgent().extract(text)
    mental = WellbeingAgent().extract(text)
    derived = QSTPDecisionAgent().score(kpis, impact, mental, resources)

    founder_next_steps = []
    qstp_actions = []
    if resources:
        for item in resources[:3]:
            founder_next_steps.append(
                {
                    "title": item.get("recommended_action", item.get("title")),
                    "why": item.get("description"),
                    "owner": item.get("department"),
                    "department": item.get("department"),
                    "action_type": item.get("template_type", "email"),
                    "priority": "High" if item.get("match_score", 0) >= 2 else "Medium",
                    "resource_id": item.get("id"),
                }
            )
            qstp_actions.append(
                {
                    "title": f"Route to {item.get('department')}",
                    "department": item.get("department"),
                    "action_type": "department_referral" if item.get("template_type") == "email" else item.get("template_type", "resource"),
                    "priority": "High" if item.get("match_score", 0) >= 2 else "Medium",
                    "resource_id": item.get("id"),
                }
            )
    else:
        founder_next_steps.append(
            {
                "title": "Choose one measurable next target",
                "why": "A single clear target keeps next week focused and low-admin.",
                "owner": "Founder",
                "department": "Founder",
                "action_type": "document",
                "priority": "Medium",
            }
        )

    insights = [
        {
            "type": "growth",
            "title": "Commercial momentum detected" if kpis.get("weekly_revenue") else "Progress signal detected",
            "summary": f"{startup.get('name', 'This startup')} reported measurable progress during this Pulse session.",
            "severity": "positive",
            "confidence": 88,
        },
        {
            "type": "impact",
            "title": "QNV2030 impact alignment",
            "summary": "The update includes social, economic, or environmental signals that can be mapped into QSTP impact reporting.",
            "severity": "positive",
            "confidence": 82,
        },
        {
            "type": "support",
            "title": "Support path detected" if resources else "Keep support light",
            "summary": resources[0]["recommended_action"] if resources else "No urgent routing detected. Recommend one clear target and a short follow-up.",
            "severity": "urgent" if resources else "neutral",
            "confidence": 84,
        },
    ]

    return {
        "startup": startup,
        "redacted_text": text,
        "mental": mental,
        "business_kpis": kpis,
        "impact_kpis": impact,
        "support_needs": resources,
        "derived_scores": derived,
        "insights": insights,
        "founder_next_steps": founder_next_steps,
        "qstp_actions": qstp_actions,
    }


def _json_prompt(raw_text: str, startup_context: Dict[str, Any], resources: List[Dict[str, Any]]) -> List[Dict[str, str]]:
    schema = {
        "mental": {
            "mood": "short operational wellbeing phrase, no diagnosis",
            "energy_score": "0-100 integer",
            "stress_score": "0-100 integer",
            "confidence_score": "0-100 integer",
            "burnout_risk_level": "Low|Medium|High, operational signal only",
            "founder_summary": "supportive founder-facing text",
            "qstp_summary": "privacy-preserving operator-facing support signal",
            "recommended_reset": "short relaxation/focus recommendation",
        },
        "business_kpis": "financial, sales, product, team KPI object",
        "impact_kpis": "social/economic/environmental/QNV2030 KPI object",
        "support_needs": "array of departments/categories/priorities/reasons",
        "derived_scores": "health_score,momentum_score,risk_score,growth_score,support_urgency_score,engagement_score,qnv2030_alignment_score",
        "insights": "array of type,title,summary,severity,confidence",
        "founder_next_steps": "array of title,why,owner,department,action_type,priority",
        "qstp_actions": "array of title,department,action_type,priority,reason",
    }
    return [
        {
            "role": "system",
            "content": (
                "You are Pulse, a privacy-first founder wellbeing and startup KPI intelligence engine for QSTP. "
                "Extract structured business, impact, support, and operational wellbeing signals. "
                "Do not diagnose mental health. Use supportive, non-clinical language. "
                "QSTP-facing wellbeing summaries must preserve privacy and only show support-relevant signals. "
                "Return STRICT JSON only."
            ),
        },
        {
            "role": "user",
            "content": json.dumps(
                {
                    "startup_context": startup_context,
                    "matched_resources": resources,
                    "founder_session_text": raw_text,
                    "required_schema": schema,
                },
                ensure_ascii=False,
            ),
        },
    ]


def structure_pulse_input(raw_text: str, startup_context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    startup = load_startup_context(startup_context)
    redacted = redact_sensitive(raw_text)
    deterministic = deterministic_structure(redacted, startup)

    if AI_MODE == "mock" or not client:
        return deterministic

    try:
        messages = _json_prompt(redacted, startup, deterministic.get("support_needs", []))
        response = client.chat.completions.create(
            model=OPENAI_TEXT_MODEL,
            messages=messages,
            temperature=0.25,
            response_format={"type": "json_object"},
        )
        content = response.choices[0].message.content or "{}"
        parsed = json.loads(content)
        # Merge startup and redacted text from deterministic output for storage consistency.
        parsed["startup"] = startup
        parsed["redacted_text"] = redacted
        # Ensure required top-level fallbacks exist.
        for key, val in deterministic.items():
            parsed.setdefault(key, val)
        return parsed
    except Exception as exc:
        if AI_MODE == "live":
            raise
        deterministic["ai_fallback_reason"] = str(exc)
        return deterministic


def generate_email_draft(context: Dict[str, Any]) -> Dict[str, Any]:
    fallback = EmailAgent().draft(context)
    if AI_MODE == "mock" or not client:
        return fallback
    try:
        response = client.chat.completions.create(
            model=OPENAI_TEXT_MODEL,
            messages=[
                {"role": "system", "content": "Generate a polished, concise QSTP founder-support email draft. Return strict JSON with send_to, subject, body, attachments_needed, reason."},
                {"role": "user", "content": json.dumps(context, ensure_ascii=False)},
            ],
            temperature=0.35,
            response_format={"type": "json_object"},
        )
        return json.loads(response.choices[0].message.content or "{}")
    except Exception:
        return fallback


def generate_report(context: Dict[str, Any]) -> Dict[str, Any]:
    fallback = ReportAgent().report(context)
    if AI_MODE == "mock" or not client:
        return fallback
    try:
        response = client.chat.completions.create(
            model=OPENAI_TEXT_MODEL,
            messages=[
                {"role": "system", "content": "Generate a clean QSTP KPI and impact report summary. Return strict JSON with title, summary, bullets, risks, recommended_actions."},
                {"role": "user", "content": json.dumps(context, ensure_ascii=False)},
            ],
            temperature=0.25,
            response_format={"type": "json_object"},
        )
        return json.loads(response.choices[0].message.content or "{}")
    except Exception:
        return fallback


def generate_internal_memo(context: Dict[str, Any]) -> Dict[str, Any]:
    fallback = {
        "title": f"Internal Memo — {context.get('startup_name', 'Startup')}",
        "summary": "Founder Pulse indicates useful momentum and a clear support path.",
        "decision_points": ["Confirm support owner", "Schedule founder follow-up", "Attach KPI snapshot"],
        "recommended_owner": context.get("department", "Incubation Team"),
    }
    if AI_MODE == "mock" or not client:
        return fallback
    try:
        response = client.chat.completions.create(
            model=OPENAI_TEXT_MODEL,
            messages=[
                {"role": "system", "content": "Generate a concise internal memo for QSTP operators. Return strict JSON."},
                {"role": "user", "content": json.dumps(context, ensure_ascii=False)},
            ],
            temperature=0.25,
            response_format={"type": "json_object"},
        )
        return json.loads(response.choices[0].message.content or "{}")
    except Exception:
        return fallback


def generate_booking(context: Dict[str, Any]) -> Dict[str, Any]:
    return BookingAgent().booking(context)


def tts_script_for_stage(stage: str, prompt: Optional[str] = None) -> Tuple[str, str]:
    """Return a voice style and script text for session stage."""
    if stage == "intro":
        return "calm", "Welcome back. Before we talk about progress, take one small moment for yourself. This is not a report. This is a reset."
    if stage == "breathing":
        return "breath", "Let's breathe together. Inhale slowly for four. Hold for two. Exhale gently for six. One more time. Inhale. Hold. Exhale."
    if stage == "closing":
        return "breath", "You did enough for today. Let the next step be simple. One clear action, one calm breath, and then you can move forward."
    if stage == "celebrate":
        return "celebrate", "That is real progress. Let's turn it into a clear next step and make it easier for the right people to support you."
    return "warm", prompt or "Tell me what moved forward this week. Speak naturally. I will structure the important parts quietly."


def synthesize_speech(text: str, voice_style: str = "calm", response_format: str = OPENAI_TTS_FORMAT) -> Tuple[bytes, str]:
    """Return audio bytes and MIME type. Falls back to an empty text marker if no API key."""
    style = VOICE_OPTIONS.get(voice_style, VOICE_OPTIONS["calm"])
    mime = "audio/mpeg" if response_format == "mp3" else f"audio/{response_format}"
    if not client or AI_MODE == "mock":
        # Demo-safe placeholder. Frontend can ignore body and use browser speechSynthesis.
        return b"", mime
    audio = client.audio.speech.create(
        model=OPENAI_TTS_MODEL,
        voice=style["voice"],
        input=text,
        instructions=style["instructions"],
        response_format=response_format,
    )
    # SDK returns binary-like response; read() works in modern OpenAI Python clients.
    data = audio.read() if hasattr(audio, "read") else bytes(audio)
    return data, mime


def transcribe_audio_bytes(audio_bytes: bytes, filename: str = "pulse_audio.webm", mime_type: str = "audio/webm") -> Dict[str, Any]:
    if not client or AI_MODE == "mock":
        return {
            "text": "This week we closed a $5k pilot, hired one intern, and need municipal stakeholder introductions. I feel excited but stretched.",
            "model": "mock-stt",
        }
    suffix = Path(filename).suffix or ".webm"
    with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as tmp:
        tmp.write(audio_bytes)
        tmp_path = tmp.name
    try:
        with open(tmp_path, "rb") as f:
            transcript = client.audio.transcriptions.create(
                model=OPENAI_STT_MODEL,
                file=f,
                response_format="json",
            )
        text = getattr(transcript, "text", None) or (transcript.get("text") if isinstance(transcript, dict) else "")
        return {"text": text, "model": OPENAI_STT_MODEL}
    finally:
        try:
            os.remove(tmp_path)
        except OSError:
            pass
