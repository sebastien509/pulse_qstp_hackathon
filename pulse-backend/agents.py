import asyncio
import json
import re
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

from ai_engine import openai_engine


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def redact_sensitive(text: str) -> str:
    text = re.sub(
        r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}",
        "[EMAIL]",
        text or "",
    )
    text = re.sub(r"\+?\d[\d\s().-]{7,}\d", "[PHONE]", text)
    text = re.sub(r"\b(?:\d[ -]*?){13,16}\b", "[FINANCIAL_IDENTIFIER]", text)
    return text.strip()


def safe_merge_dict(base: Dict[str, Any], update: Dict[str, Any]) -> Dict[str, Any]:
    merged = dict(base or {})
    for key, value in (update or {}).items():
        if isinstance(value, dict) and isinstance(merged.get(key), dict):
            merged[key] = safe_merge_dict(merged[key], value)
        elif value not in [None, "", [], {}]:
            merged[key] = value
    return merged


def compact_turns(turns: List[Dict[str, Any]], limit: int = 14) -> List[Dict[str, Any]]:
    return turns[-limit:]


SECTION_PLAN = [
    {
        "section_id": "arrival",
        "label": "Arrival",
        "intent": "Check how the founder is arriving today and make the session feel safe. This also verifies audio.",
        "captures": ["wellbeing.arrival", "energy", "tone_preference"],
        "progress": 0.08,
        "step_type": "audio_check",
        "tone": "care",
        "visual_mode": "light_care",
    },
    {
        "section_id": "breath",
        "label": "Breathing Reset",
        "intent": "Guide one short 4-7-8 or grounding breath cycle before business questions.",
        "captures": ["wellbeing.reset"],
        "progress": 0.16,
        "step_type": "breath",
        "tone": "calm",
        "visual_mode": "light_calm",
    },
    {
        "section_id": "post_breath",
        "label": "After the Reset",
        "intent": "Ask a short post-breath check-in and reassure the founder.",
        "captures": ["wellbeing.post_breath", "focus_readiness"],
        "progress": 0.24,
        "step_type": "question",
        "tone": "warm",
        "visual_mode": "light_calm",
    },
    {
        "section_id": "weekly_momentum",
        "label": "Weekly Momentum",
        "intent": "Capture the biggest movement this week: product, customers, pilots, team, funding, partnerships, or blockers.",
        "captures": ["kpis.momentum", "journey.progress", "blockers"],
        "progress": 0.34,
        "step_type": "question",
        "tone": "encouraging",
        "visual_mode": "light_focus",
    },
    {
        "section_id": "traction",
        "label": "Traction",
        "intent": "Understand traction without interrogating: pilots, users, revenue, POCs, conversion, MRR, or active customers.",
        "captures": ["kpis.revenue", "kpis.pilots", "kpis.users", "kpis.pocs"],
        "progress": 0.46,
        "step_type": "question",
        "tone": "warm",
        "visual_mode": "light_focus",
    },
    {
        "section_id": "runway_team",
        "label": "Runway and Team",
        "intent": "Capture runway, funding, hires, team capacity, mentorship needs, and pressure points.",
        "captures": ["kpis.runway", "kpis.funding", "kpis.headcount", "support.team"],
        "progress": 0.58,
        "step_type": "question",
        "tone": "focused",
        "visual_mode": "light_focus",
    },
    {
        "section_id": "impact",
        "label": "Impact",
        "intent": "Capture social, economic, environmental, and QNV2030 impact signals by sector.",
        "captures": ["impact.social", "impact.economic", "impact.environmental", "impact.qnv2030"],
        "progress": 0.70,
        "step_type": "question",
        "tone": "impact",
        "visual_mode": "light_impact",
    },
    {
        "section_id": "support",
        "label": "Support Path",
        "intent": "Identify what help QSTP should offer next: intro, department, mentor, docs, subsidy, meeting, deck support, or partner.",
        "captures": ["support.requests", "support.department", "actions"],
        "progress": 0.82,
        "step_type": "question",
        "tone": "focused",
        "visual_mode": "light_focus",
    },
    {
        "section_id": "gap_round",
        "label": "Quick Clarifier",
        "intent": "Ask at most one gentle clarification only if essential data is missing. Do not repeat old questions.",
        "captures": ["missing_fields", "clarifications"],
        "progress": 0.91,
        "step_type": "reflection",
        "tone": "warm",
        "visual_mode": "light_calm",
    },
    {
        "section_id": "closing",
        "label": "Closing",
        "intent": "Close warmly, reassure the founder, and prepare final Pulse outputs.",
        "captures": ["closing", "next_target"],
        "progress": 0.97,
        "step_type": "closing",
        "tone": "restore",
        "visual_mode": "light_restore",
    },
]


SESSION_STEP_SCHEMA: Dict[str, Any] = {
    "type": "object",
    "additionalProperties": False,
    "required": ["status", "step", "partial_memory", "operator_notes"],
    "properties": {
        "status": {"type": "string", "enum": ["active", "complete"]},
        "operator_notes": {"type": "string"},
        "partial_memory": {
            "type": "object",
            "additionalProperties": True,
            "required": [
                "kpis",
                "impact",
                "wellbeing",
                "support",
                "facts",
                "open_questions",
            ],
            "properties": {
                "kpis": {"type": "object", "additionalProperties": True},
                "impact": {"type": "object", "additionalProperties": True},
                "wellbeing": {"type": "object", "additionalProperties": True},
                "support": {"type": "array", "items": {"type": "string"}},
                "facts": {"type": "array", "items": {"type": "string"}},
                "open_questions": {"type": "array", "items": {"type": "string"}},
            },
        },
        "step": {
            "type": "object",
            "additionalProperties": True,
            "required": [
                "step_id",
                "step_type",
                "label",
                "title",
                "spoken",
                "helper",
                "tone",
                "voice_style",
                "visual_mode",
                "orb_state",
                "expects_input",
                "input_mode",
                "captures",
                "controls",
                "exercise",
                "progress",
            ],
            "properties": {
                "step_id": {"type": "string"},
                "step_type": {
                    "type": "string",
                    "enum": [
                        "intro",
                        "audio_check",
                        "breath",
                        "cue",
                        "question",
                        "followup",
                        "reflection",
                        "confirmation",
                        "summary",
                        "closing",
                        "complete",
                    ],
                },
                "label": {"type": "string"},
                "title": {"type": "string"},
                "spoken": {"type": "string"},
                "helper": {"type": "string"},
                "tone": {
                    "type": "string",
                    "enum": [
                        "calm",
                        "warm",
                        "focused",
                        "care",
                        "impact",
                        "encouraging",
                        "celebrate",
                        "restore",
                    ],
                },
                "voice_style": {
                    "type": "string",
                    "enum": [
                        "arrival_guide",
                        "calm_guide",
                        "warm_partner",
                        "curious_partner",
                        "focus_coach",
                        "impact_listener",
                        "celebration",
                        "restore",
                        "breath_counter",
                    ],
                },
                "visual_mode": {
                    "type": "string",
                    "enum": [
                        "light_calm",
                        "light_focus",
                        "light_impact",
                        "light_care",
                        "light_restore",
                        "light_celebrate",
                    ],
                },
                "orb_state": {
                    "type": "string",
                    "enum": [
                        "idle",
                        "speaking",
                        "listening",
                        "breathingIn",
                        "holding",
                        "breathingOut",
                        "processing",
                        "complete",
                    ],
                },
                "expects_input": {"type": "boolean"},
                "input_mode": {
                    "type": "string",
                    "enum": ["none", "voice", "voice_optional_text"],
                },
                "captures": {"type": "array", "items": {"type": "string"}},
                "controls": {
                    "type": "object",
                    "additionalProperties": True,
                    "required": ["primary_label", "allow_pause"],
                    "properties": {
                        "primary_label": {"type": "string"},
                        "allow_pause": {"type": "boolean"},
                    },
                },
                "exercise": {
                    "anyOf": [
                        {"type": "null"},
                        {
                            "type": "object",
                            "additionalProperties": True,
                            "required": ["type", "phases"],
                            "properties": {
                                "type": {"type": "string"},
                                "phases": {
                                    "type": "array",
                                    "items": {
                                        "type": "object",
                                        "additionalProperties": True,
                                        "required": [
                                            "label",
                                            "seconds",
                                            "orb_state",
                                            "spoken",
                                        ],
                                        "properties": {
                                            "label": {"type": "string"},
                                            "seconds": {"type": "integer"},
                                            "orb_state": {"type": "string"},
                                            "spoken": {"type": "string"},
                                        },
                                    },
                                },
                            },
                        },
                    ]
                },
                "progress": {"type": "number"},
            },
        },
    },
}


EXTRACTION_SCHEMA: Dict[str, Any] = {
    "type": "object",
    "additionalProperties": False,
    "required": [
        "kpis",
        "impact",
        "wellbeing",
        "support",
        "facts",
        "missing_fields",
        "confidence",
        "short_ack",
    ],
    "properties": {
        "kpis": {"type": "object", "additionalProperties": True},
        "impact": {"type": "object", "additionalProperties": True},
        "wellbeing": {"type": "object", "additionalProperties": True},
        "support": {"type": "array", "items": {"type": "string"}},
        "facts": {"type": "array", "items": {"type": "string"}},
        "missing_fields": {"type": "array", "items": {"type": "string"}},
        "confidence": {"type": "object", "additionalProperties": True},
        "short_ack": {"type": "string"},
    },
}


FINAL_RESULT_SCHEMA: Dict[str, Any] = {
    "type": "object",
    "additionalProperties": True,
    "required": ["founder", "qstp", "badges", "deck_actions", "actions", "ai_summary"],
    "properties": {
        "ai_summary": {"type": "string"},
        "founder": {
            "type": "object",
            "additionalProperties": True,
            "required": [
                "headline",
                "mental_pulse",
                "weekly_summary",
                "next_steps",
                "targets",
                "journey_update",
            ],
            "properties": {
                "headline": {"type": "string"},
                "mental_pulse": {"type": "object", "additionalProperties": True},
                "weekly_summary": {"type": "object", "additionalProperties": True},
                "next_steps": {
                    "type": "array",
                    "items": {"type": "object", "additionalProperties": True},
                },
                "targets": {
                    "type": "array",
                    "items": {"type": "object", "additionalProperties": True},
                },
                "journey_update": {"type": "object", "additionalProperties": True},
            },
        },
        "qstp": {
            "type": "object",
            "additionalProperties": True,
            "required": [
                "health_score",
                "momentum_score",
                "risk_score",
                "impact_score",
                "support_urgency_score",
                "kpi_snapshot",
                "insights",
                "recommended_actions",
                "visibility_notes",
            ],
            "properties": {
                "health_score": {"type": "integer"},
                "momentum_score": {"type": "integer"},
                "risk_score": {"type": "integer"},
                "impact_score": {"type": "integer"},
                "support_urgency_score": {"type": "integer"},
                "kpi_snapshot": {"type": "object", "additionalProperties": True},
                "insights": {
                    "type": "array",
                    "items": {"type": "object", "additionalProperties": True},
                },
                "recommended_actions": {
                    "type": "array",
                    "items": {"type": "object", "additionalProperties": True},
                },
                "visibility_notes": {"type": "string"},
            },
        },
        "badges": {
            "type": "array",
            "items": {"type": "object", "additionalProperties": True},
        },
        "deck_actions": {
            "type": "array",
            "items": {"type": "object", "additionalProperties": True},
        },
        "actions": {
            "type": "array",
            "items": {"type": "object", "additionalProperties": True},
        },
    },
}


class ExtractionAgent:
    async def extract(
        self,
        memory: Dict[str, Any],
        last_step: Dict[str, Any],
        transcript: str,
    ) -> Dict[str, Any]:
        if not transcript.strip():
            return {
                "kpis": {},
                "impact": {},
                "wellbeing": {},
                "support": [],
                "facts": [],
                "missing_fields": [],
                "confidence": {},
                "short_ack": "Got it.",
            }

        system = (
            "You are Pulse ExtractionAgent. Quietly extract structured founder data from a natural voice transcript. "
            "Do not interrogate. Do not invent. Keep partial values if exact values are unclear. "
            "Extract useful data even if incomplete. Missing fields should be saved for the final gap round, not repeated immediately. "
            "Return only JSON."
        )

        user = json.dumps(
            {
                "last_step": last_step,
                "transcript": transcript,
                "existing_partial_memory": memory.get("partial_memory", {}),
                "instructions": [
                    "Capture KPI values when available: revenue, MRR, ARR, funding raised, pilots, POCs signed, POCs converted, users, headcount, runway, partnerships, product milestones, IP filings, subsidy uptake, mentorship hours.",
                    "Capture impact values: jobs created, underserved/vulnerable communities, economic empowerment, emissions saved, trees planted, safe water provided, customer demographics, QNV2030 alignment.",
                    "Capture wellbeing only as support signals, never as diagnosis.",
                    "If a number is unclear, store it as a raw note and mark the exact missing field.",
                    "Create a short_ack of 2 to 6 words, warm and human, avoiding repeated 'Thanks for sharing'.",
                ],
            }
        )

        return await openai_engine.structured_json(
            system=system,
            user=user,
            schema=EXTRACTION_SCHEMA,
            temperature=0.2,
            purpose="pulse_extraction_v3",
        )


class SessionExperienceAgent:
    def __init__(self, knowledge: Dict[str, Any]):
        self.knowledge = knowledge

    async def create_step(
        self,
        memory: Dict[str, Any],
        section: Dict[str, Any],
        extraction: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        if section["section_id"] == "breath":
            return self._breath_step(memory, section)

        if section["section_id"] == "closing":
            return self._closing_step(memory, section)

        system = self._system_prompt()

        recent_questions = memory.get("asked_questions", [])[-8:]
        recent_turns = compact_turns(memory.get("turns", []), limit=8)
        missing_fields = memory.get("missing_fields", [])

        user = json.dumps(
            {
                "task": "create_next_founder_session_step",
                "current_section": section,
                "session_memory": {
                    "startup_context": memory.get("startup_context", {}),
                    "founder_context": memory.get("founder_context", {}),
                    "partial_memory": memory.get("partial_memory", {}),
                    "section_progress": memory.get("section_progress", {}),
                    "missing_fields": missing_fields,
                    "recent_turns": recent_turns,
                    "asked_questions": recent_questions,
                    "tone_history": memory.get("tone_history", [])[-8:],
                },
                "latest_extraction": extraction or {},
                "strict_rules": [
                    "Do not repeat the same question.",
                    "Do not stay stuck in the same KPI area.",
                    "One question per step only.",
                    "Avoid the phrase 'Thanks for sharing' unless absolutely natural.",
                    "Use warmer acknowledgements: 'That is real progress', 'I hear you', 'Good, we can work with that', 'That gives us a useful signal'.",
                    "The founder should feel helped, not audited.",
                    "Ask naturally, like a supportive QSTP partner, not a form.",
                    "If data is incomplete, accept it and move forward unless this is gap_round.",
                    "In gap_round, ask at most one concise clarifying question based on the highest-value missing field.",
                    "Use short visual text. The spoken text can be slightly warmer, but not long.",
                ],
            }
        )

        data = await openai_engine.structured_json(
            system=system,
            user=user,
            schema=SESSION_STEP_SCHEMA,
            temperature=0.48,
            purpose=f"pulse_conversation_{section['section_id']}_v3",
        )

        return self._normalize_step_data(data, section, memory)

    def _breath_step(
        self,
        memory: Dict[str, Any],
        section: Dict[str, Any],
    ) -> Dict[str, Any]:
        step_id = f"breath_{uuid.uuid4().hex[:6]}"

        step = {
            "step_id": step_id,
            "step_type": "breath",
            "label": "Breathing Reset",
            "title": "Let’s take one clean reset together.",
            "spoken": (
                "Good. Before we move into the work, let us take one reset together. "
                "Inhale for four. Hold for seven. Exhale for eight. Let your shoulders drop."
            ),
            "helper": "Follow the orb. No answer needed.",
            "tone": "calm",
            "voice_style": "breath_counter",
            "visual_mode": "light_calm",
            "orb_state": "breathingIn",
            "expects_input": False,
            "input_mode": "none",
            "captures": section.get("captures", []),
            "controls": {"primary_label": "Continue", "allow_pause": True},
            "exercise": {
                "type": "478",
                "phases": [
                    {
                        "label": "Inhale",
                        "seconds": 4,
                        "orb_state": "breathingIn",
                        "spoken": "Inhale.",
                    },
                    {
                        "label": "Hold",
                        "seconds": 7,
                        "orb_state": "holding",
                        "spoken": "Hold.",
                    },
                    {
                        "label": "Exhale",
                        "seconds": 8,
                        "orb_state": "breathingOut",
                        "spoken": "Exhale slowly.",
                    },
                ],
            },
            "progress": section["progress"],
        }

        return {
            "status": "active",
            "step": step,
            "partial_memory": memory.get("partial_memory", {}),
            "operator_notes": "Guided reset before moving into business capture.",
        }

    def _closing_step(
        self,
        memory: Dict[str, Any],
        section: Dict[str, Any],
    ) -> Dict[str, Any]:
        step = {
            "step_id": f"closing_{uuid.uuid4().hex[:6]}",
            "step_type": "closing",
            "label": "Closing",
            "title": "You did enough for today.",
            "spoken": (
                "You did enough for today. I am going to organize this into your founder view, "
                "QSTP insight view, and a few useful next actions."
            ),
            "helper": "Pulse is preparing your summary.",
            "tone": "restore",
            "voice_style": "restore",
            "visual_mode": "light_restore",
            "orb_state": "speaking",
            "expects_input": False,
            "input_mode": "none",
            "captures": section.get("captures", []),
            "controls": {"primary_label": "Build Pulse", "allow_pause": False},
            "exercise": None,
            "progress": section["progress"],
        }

        return {
            "status": "active",
            "step": step,
            "partial_memory": memory.get("partial_memory", {}),
            "operator_notes": "Closing step before final output generation.",
        }

    def _normalize_step_data(
        self,
        data: Dict[str, Any],
        section: Dict[str, Any],
        memory: Dict[str, Any],
    ) -> Dict[str, Any]:
        partial = safe_merge_dict(
            memory.get("partial_memory", {}),
            data.get("partial_memory", {}),
        )

        step = data.get("step", {})
        step["step_id"] = step.get("step_id") or f"{section['section_id']}_{uuid.uuid4().hex[:6]}"
        step["label"] = section.get("label", step.get("label", "Pulse"))
        step["progress"] = section.get("progress", step.get("progress", 0.1))
        step["captures"] = step.get("captures") or section.get("captures", [])
        step["step_type"] = section.get("step_type", step.get("step_type", "question"))
        step["tone"] = step.get("tone") or section.get("tone", "warm")
        step["visual_mode"] = step.get("visual_mode") or section.get(
            "visual_mode",
            "light_calm",
        )
        step["expects_input"] = step.get("expects_input", step["step_type"] not in ["closing", "cue", "summary"])
        step["input_mode"] = step.get("input_mode") or (
            "voice_optional_text" if step["expects_input"] else "none"
        )
        step["orb_state"] = step.get("orb_state") or (
            "listening" if step["expects_input"] else "speaking"
        )
        step["controls"] = step.get("controls") or {
            "primary_label": "Submit" if step["expects_input"] else "Continue",
            "allow_pause": True,
        }
        step["exercise"] = step.get("exercise", None)

        if not step.get("voice_style"):
            step["voice_style"] = self._voice_style_for(step)

        if not step.get("title"):
            step["title"] = "What would be most useful to focus on next?"
        if not step.get("spoken"):
            step["spoken"] = step["title"]
        if not step.get("helper"):
            step["helper"] = "Speak naturally. Pulse will organize the details quietly."

        return {
            "status": data.get("status", "active"),
            "step": step,
            "partial_memory": partial,
            "operator_notes": data.get("operator_notes", ""),
        }

    def _voice_style_for(self, step: Dict[str, Any]) -> str:
        tone = step.get("tone", "warm")
        step_type = step.get("step_type", "question")

        if step_type == "breath":
            return "breath_counter"
        if tone == "impact":
            return "impact_listener"
        if tone == "focused":
            return "focus_coach"
        if tone == "celebrate":
            return "celebration"
        if tone in ["calm", "care"]:
            return "calm_guide"
        if tone == "restore":
            return "restore"
        return "warm_partner"

    def _system_prompt(self) -> str:
        return (
            "You are PulseSessionOperator's ConversationAgent for a 5-minute QSTP founder session. "
            "You do not act like a survey. You do not act like a KPI auditor. "
            "You are a calm, encouraging, highly capable founder partner. "
            "You help the founder feel grounded while capturing useful business, impact, and support data. "
            "Keep visible text short. Keep spoken text warm and conversational. "
            "Do not repeat questions. Do not chase one missing KPI for multiple turns. "
            "Accept imperfect data and move the session forward. "
            "Only in the gap_round may you ask one precise clarification, and only one. "
            "Never diagnose mental health. Only summarize wellbeing as support signals, energy, confidence, or focus. "
            "Return only valid JSON."
        )


class FinalSynthesisAgent:
    def __init__(self, knowledge: Dict[str, Any]):
        self.knowledge = knowledge

    async def finish(self, memory: Dict[str, Any]) -> Dict[str, Any]:
        system = (
            "You are Pulse FinalSynthesisAgent. Turn the full session memory into founder-friendly insights and QSTP-ready intelligence. "
            "Use all raw turns and extracted memory. Do not over-penalize missing exact values. "
            "Create a clean KPI snapshot with exact, estimated, unknown, and needs_followup fields. "
            "Founder output should feel encouraging and useful. QSTP output should be operational and decision-ready. "
            "Include recommended actions, email/doc/deck handoffs, and badge opportunities."
        )

        user = json.dumps(
            {
                "session_memory": memory,
                "knowledge": self.knowledge,
                "instructions": [
                    "Bulk-process all founder responses before deciding what is missing.",
                    "If exact values are missing, create needs_followup fields instead of inventing.",
                    "Founder view should use less data and more insight.",
                    "QSTP view should include KPI, impact, risk, urgency, and recommended action structures.",
                    "Create deck_actions for investor deck, product deck, or QSTP progress deck when relevant.",
                    "Create actions for email, document request, booking, department routing, and founder support.",
                ],
            }
        )

        return await openai_engine.structured_json(
            system=system,
            user=user,
            schema=FINAL_RESULT_SCHEMA,
            temperature=0.34,
            purpose="pulse_final_synthesis_v3",
        )


class BadgeAgent:
    def __init__(self, knowledge: Dict[str, Any]):
        self.rules = knowledge.get("badge_rules", [])

    async def evaluate(self, memory: Dict[str, Any]) -> List[Dict[str, Any]]:
        system = (
            "You are Pulse BadgeAgent. Award founder accomplishment badges that feel meaningful, not childish. "
            "Badges should map to revenue, traction, funding, impact, mental resilience, product progress, support readiness, and consistency."
        )

        schema = {
            "type": "object",
            "additionalProperties": False,
            "required": ["badges"],
            "properties": {
                "badges": {
                    "type": "array",
                    "items": {"type": "object", "additionalProperties": True},
                }
            },
        }

        user = json.dumps(
            {
                "session_memory": memory,
                "badge_rules": self.rules,
                "default_badge_sets": [
                    "Revenue Signal",
                    "Pilot Momentum",
                    "Impact Builder",
                    "Founder Reset",
                    "Support Ready",
                    "Customer Discovery",
                    "Runway Awareness",
                    "Hiring Step",
                    "QNV Alignment",
                    "Deck Ready",
                ],
            }
        )

        data = await openai_engine.structured_json(
            system=system,
            user=user,
            schema=schema,
            temperature=0.36,
            purpose="badge_agent_v2",
        )
        return data.get("badges", [])


class DeckAgent:
    async def propose(self, memory: Dict[str, Any]) -> List[Dict[str, Any]]:
        system = (
            "You are Pulse DeckAgent. Propose useful deck-generation actions based on founder progress. "
            "Support investor deck, product deck, QSTP progress deck, impact deck, and pilot update deck."
        )

        schema = {
            "type": "object",
            "additionalProperties": False,
            "required": ["deck_actions"],
            "properties": {
                "deck_actions": {
                    "type": "array",
                    "items": {"type": "object", "additionalProperties": True},
                }
            },
        }

        user = json.dumps(
            {
                "session_memory": memory,
                "instructions": [
                    "Include deck_type, title, reason, suggested_slide_count, source_data_used, missing_inputs, and CTA label.",
                    "Deck actions are demo handoffs for the Founder and QSTP screens.",
                ],
            }
        )

        data = await openai_engine.structured_json(
            system=system,
            user=user,
            schema=schema,
            temperature=0.34,
            purpose="deck_agent_v2",
        )
        return data.get("deck_actions", [])


class DocumentAgent:
    async def generate_plan(self, memory: Dict[str, Any], doc_type: str = "weekly_update") -> Dict[str, Any]:
        system = (
            "You are Pulse DocumentAgent. Generate document handoff plans from Pulse session data. "
            "Documents may include KPI snapshot, weekly progress memo, impact report, support request, pilot brief, or investor update."
        )

        schema = {
            "type": "object",
            "additionalProperties": True,
            "required": ["doc_type", "title", "sections", "missing_inputs", "ready_to_generate"],
            "properties": {
                "doc_type": {"type": "string"},
                "title": {"type": "string"},
                "sections": {
                    "type": "array",
                    "items": {"type": "object", "additionalProperties": True},
                },
                "missing_inputs": {"type": "array", "items": {"type": "string"}},
                "ready_to_generate": {"type": "boolean"},
            },
        }

        user = json.dumps({"session_memory": memory, "doc_type": doc_type})

        return await openai_engine.structured_json(
            system=system,
            user=user,
            schema=schema,
            temperature=0.35,
            purpose="document_agent_v1",
        )


class EmailAgent:
    async def draft(self, context: Dict[str, Any]) -> Dict[str, Any]:
        system = (
            "You are Pulse EmailAgent. Create a human, concise email draft for QSTP support handoff. "
            "Do not output JSON-looking text inside the email. Make it ready for UI display."
        )

        schema = {
            "type": "object",
            "additionalProperties": True,
            "required": ["send_to", "subject", "body", "attachments_needed", "reason"],
            "properties": {
                "send_to": {"type": "string"},
                "subject": {"type": "string"},
                "body": {"type": "string"},
                "attachments_needed": {"type": "array", "items": {"type": "string"}},
                "reason": {"type": "string"},
            },
        }

        return await openai_engine.structured_json(
            system=system,
            user=json.dumps(context),
            schema=schema,
            temperature=0.42,
            purpose="email_agent_v2",
        )


class ResourceRoutingAgent:
    def __init__(self, knowledge: Dict[str, Any]):
        self.knowledge = knowledge

    async def route(self, memory: Dict[str, Any]) -> List[Dict[str, Any]]:
        text = json.dumps(memory).lower()
        routes = []

        for dept in self.knowledge.get("departments", []):
            score = sum(1 for trigger in dept.get("triggers", []) if trigger.lower() in text)
            if score:
                routes.append(
                    {
                        "department_id": dept.get("id"),
                        "department": dept.get("name"),
                        "score": score,
                        "resources": dept.get("resources", []),
                        "recommended_action": dept.get("default_action"),
                    }
                )

        return sorted(routes, key=lambda item: item["score"], reverse=True)


class VoiceRelaxationAgent:
    def style_for_step(self, step: Dict[str, Any]) -> Dict[str, str]:
        tone = step.get("tone", "warm")
        step_type = step.get("step_type")

        if step_type == "breath":
            return {"voice_style": "breath_counter", "tone": "calm"}
        if tone == "restore":
            return {"voice_style": "restore", "tone": tone}
        if tone == "focused":
            return {"voice_style": "focus_coach", "tone": tone}
        if tone == "celebrate":
            return {"voice_style": "celebration", "tone": tone}
        if tone == "impact":
            return {"voice_style": "impact_listener", "tone": tone}
        if tone in ["calm", "care"]:
            return {"voice_style": "calm_guide", "tone": tone}

        return {"voice_style": "warm_partner", "tone": tone}


class PulseSessionOperator:
    def __init__(self, knowledge: Dict[str, Any]):
        self.knowledge = knowledge
        self.extraction = ExtractionAgent()
        self.experience = SessionExperienceAgent(knowledge)
        self.final = FinalSynthesisAgent(knowledge)
        self.badges = BadgeAgent(knowledge)
        self.deck = DeckAgent()
        self.documents = DocumentAgent()
        self.email = EmailAgent()
        self.resources = ResourceRoutingAgent(knowledge)
        self.voice = VoiceRelaxationAgent()
        self.sessions: Dict[str, Dict[str, Any]] = {}

    async def start(
        self,
        startup_context: Dict[str, Any],
        founder_context: Dict[str, Any],
        privacy_mode: str = "structured_only",
    ) -> Dict[str, Any]:
        session_id = f"pulse_{uuid.uuid4().hex[:12]}"

        memory = {
            "session_id": session_id,
            "startup_context": startup_context,
            "founder_context": founder_context,
            "privacy_mode": privacy_mode,
            "turns": [],
            "raw_turns": [],
            "asked_questions": [],
            "tone_history": [],
            "missing_fields": [],
            "section_index": 0,
            "section_progress": {},
            "partial_memory": {
                "kpis": {},
                "impact": {},
                "wellbeing": {},
                "support": [],
                "facts": [
                    f"Startup: {startup_context.get('name', 'Unknown')}",
                    f"Sector: {startup_context.get('sector', 'Unknown')}",
                    f"Stage: {startup_context.get('stage', 'Unknown')}",
                    f"Program: {startup_context.get('program', 'QSTP')}",
                ],
                "open_questions": [],
            },
            "started_at": now_iso(),
        }

        self.sessions[session_id] = memory

        step_data = await self.experience.create_step(
            memory=memory,
            section=SECTION_PLAN[0],
            extraction=None,
        )

        self._apply_step(session_id, step_data)
        return self._response(session_id, step_data)

    async def next(
        self,
        session_id: str,
        step_id: str,
        transcript: str = "",
        event: str = "founder_answer",
    ) -> Dict[str, Any]:
        memory = self._get(session_id)
        last_step = memory.get("last_step", {})
        clean = redact_sensitive(transcript or "")

        self._cache_turn(memory, step_id, event, clean, last_step)

        extraction_task = self.extraction.extract(memory, last_step, clean)
        extraction = await extraction_task
        self._merge_extraction(memory, extraction)

        next_section = self._advance_section(memory, last_step, clean, event)

        if next_section is None:
            return await self.finish(session_id)

        step_data = await self.experience.create_step(
            memory=memory,
            section=next_section,
            extraction=extraction,
        )

        self._apply_step(session_id, step_data)
        return self._response(session_id, step_data, extraction=extraction)

    async def finish(self, session_id: str) -> Dict[str, Any]:
        memory = self._get(session_id)

        routes_task = self.resources.route(memory)
        final_task = self.final.finish(memory)
        badges_task = self.badges.evaluate(memory)
        decks_task = self.deck.propose(memory)
        doc_task = self.documents.generate_plan(memory, "weekly_pulse_update")

        routes, final, badges, decks, doc_plan = await asyncio.gather(
            routes_task,
            final_task,
            badges_task,
            decks_task,
            doc_task,
        )

        final["badges"] = badges or final.get("badges", [])
        final["deck_actions"] = decks or final.get("deck_actions", [])
        final["document_actions"] = [doc_plan] if doc_plan else []
        final["resources"] = routes
        final["session_memory_snapshot"] = {
            "partial_memory": memory.get("partial_memory", {}),
            "missing_fields": memory.get("missing_fields", []),
            "turn_count": len(memory.get("turns", [])),
            "raw_turn_count": len(memory.get("raw_turns", [])),
        }

        memory["completed_at"] = now_iso()
        memory["final"] = final
        memory["status"] = "complete"

        return {
            "session_id": session_id,
            "status": "complete",
            "progress": 1,
            "step": {
                "step_id": "complete",
                "step_type": "complete",
                "label": "Complete",
                "title": "Your Pulse is ready.",
                "spoken": (
                    "Your Pulse is ready. I organized your reflection into founder insights, "
                    "support actions, QSTP intelligence, badges, and deck handoffs."
                ),
                "helper": "Founder and QSTP views are ready.",
                "tone": "restore",
                "voice_style": "restore",
                "visual_mode": "light_restore",
                "orb_state": "complete",
                "expects_input": False,
                "input_mode": "none",
                "captures": [
                    "KPIs",
                    "impact",
                    "wellbeing",
                    "support",
                    "badges",
                    "documents",
                    "deck actions",
                ],
                "controls": {"primary_label": "Open dashboard", "allow_pause": False},
                "exercise": None,
                "progress": 1,
            },
            "partial_memory": memory.get("partial_memory", {}),
            "result": final,
            "ai_runtime": final.get("ai_runtime"),
        }

    async def draft_email(self, context: Dict[str, Any]) -> Dict[str, Any]:
        session_id = context.get("session_id")
        if session_id and session_id in self.sessions:
            context["session_memory"] = self.sessions[session_id]
        return await self.email.draft(context)

    async def generate_document_plan(
        self,
        session_id: Optional[str],
        doc_type: str,
        context: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        memory = context or {}
        if session_id and session_id in self.sessions:
            memory = self.sessions[session_id]
        return await self.documents.generate_plan(memory, doc_type)

    async def generate_deck_plan(
        self,
        session_id: Optional[str],
        deck_type: str,
        context: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        memory = context or {}
        if session_id and session_id in self.sessions:
            memory = self.sessions[session_id]

        system = (
            "You are Pulse DeckGenerationAgent. Create a structured deck-generation plan. "
            "Support uploaded base decks later, but for demo produce slide content, narrative, missing data, and visual direction."
        )

        schema = {
            "type": "object",
            "additionalProperties": True,
            "required": ["title", "deck_type", "slides", "missing_inputs", "design_direction", "ready_to_generate"],
            "properties": {
                "title": {"type": "string"},
                "deck_type": {"type": "string"},
                "slides": {
                    "type": "array",
                    "items": {"type": "object", "additionalProperties": True},
                },
                "missing_inputs": {"type": "array", "items": {"type": "string"}},
                "design_direction": {"type": "string"},
                "ready_to_generate": {"type": "boolean"},
            },
        }

        return await openai_engine.structured_json(
            system=system,
            user=json.dumps({"deck_type": deck_type, "session_memory": memory}),
            schema=schema,
            temperature=0.38,
            purpose="deck_generation_agent_v1",
        )

    def _cache_turn(
        self,
        memory: Dict[str, Any],
        step_id: str,
        event: str,
        transcript: str,
        last_step: Dict[str, Any],
    ) -> None:
        turn = {
            "step_id": step_id or last_step.get("step_id"),
            "event": event,
            "transcript": transcript,
            "created_at": now_iso(),
            "step": {
                "step_type": last_step.get("step_type"),
                "label": last_step.get("label"),
                "title": last_step.get("title"),
                "captures": last_step.get("captures", []),
            },
        }

        memory.setdefault("turns", []).append(turn)
        memory.setdefault("raw_turns", []).append(
            {
                "step_id": turn["step_id"],
                "event": event,
                "raw_text": transcript,
                "created_at": turn["created_at"],
            }
        )

    def _merge_extraction(self, memory: Dict[str, Any], extraction: Dict[str, Any]) -> None:
        partial = memory.setdefault(
            "partial_memory",
            {"kpis": {}, "impact": {}, "wellbeing": {}, "support": [], "facts": [], "open_questions": []},
        )

        partial["kpis"] = safe_merge_dict(partial.get("kpis", {}), extraction.get("kpis", {}))
        partial["impact"] = safe_merge_dict(partial.get("impact", {}), extraction.get("impact", {}))
        partial["wellbeing"] = safe_merge_dict(
            partial.get("wellbeing", {}),
            extraction.get("wellbeing", {}),
        )

        support = partial.get("support", [])
        for item in extraction.get("support", []) or []:
            if item and item not in support:
                support.append(item)
        partial["support"] = support

        facts = partial.get("facts", [])
        for item in extraction.get("facts", []) or []:
            if item and item not in facts:
                facts.append(item)
        partial["facts"] = facts

        missing = memory.get("missing_fields", [])
        for item in extraction.get("missing_fields", []) or []:
            if item and item not in missing:
                missing.append(item)
        memory["missing_fields"] = missing[:20]

        if extraction.get("short_ack"):
            memory["last_short_ack"] = extraction["short_ack"]

    def _advance_section(
        self,
        memory: Dict[str, Any],
        last_step: Dict[str, Any],
        transcript: str,
        event: str,
    ) -> Optional[Dict[str, Any]]:
        section_index = int(memory.get("section_index", 0))
        current_section = SECTION_PLAN[min(section_index, len(SECTION_PLAN) - 1)]

        section_progress = memory.setdefault("section_progress", {})
        section_progress[current_section["section_id"]] = {
            "completed_at": now_iso(),
            "last_step_id": last_step.get("step_id"),
            "had_response": bool(transcript.strip()),
        }

        next_index = section_index + 1
        memory["section_index"] = next_index

        if next_index >= len(SECTION_PLAN):
            return None

        return SECTION_PLAN[next_index]

    def _apply_step(self, session_id: str, step_data: Dict[str, Any]) -> None:
        memory = self._get(session_id)
        step = step_data.get("step", {})

        voice_meta = self.voice.style_for_step(step)
        step.setdefault("voice_style", voice_meta["voice_style"])
        step.setdefault("tone", voice_meta["tone"])

        memory["last_step"] = step
        memory["partial_memory"] = safe_merge_dict(
            memory.get("partial_memory", {}),
            step_data.get("partial_memory", {}),
        )

        if step.get("title"):
            asked = memory.setdefault("asked_questions", [])
            if step["title"] not in asked:
                asked.append(step["title"])

        if step.get("tone"):
            memory.setdefault("tone_history", []).append(step["tone"])

    def _get(self, session_id: str) -> Dict[str, Any]:
        if session_id not in self.sessions:
            raise KeyError(f"Session not found: {session_id}")
        return self.sessions[session_id]

    def _response(
        self,
        session_id: str,
        step_data: Dict[str, Any],
        extraction: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        memory = self._get(session_id)
        step = step_data.get("step", {})

        return {
            "session_id": session_id,
            "status": step_data.get("status", "active"),
            "progress": step.get("progress", 0.1),
            "step": step,
            "partial_memory": memory.get("partial_memory", {}),
            "operator_notes": step_data.get("operator_notes", ""),
            "micro_ack": (extraction or {}).get("short_ack") or memory.get("last_short_ack"),
            "section_index": memory.get("section_index", 0),
            "section_progress": memory.get("section_progress", {}),
            "missing_fields": memory.get("missing_fields", []),
            "ai_runtime": step_data.get("ai_runtime"),
        }