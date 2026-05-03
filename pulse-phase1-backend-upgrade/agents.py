"""Pulse lightweight agents.

These are intentionally compact and deterministic enough for a live demo.
When OPENAI is enabled, ai_engine.py can enrich/override these outputs.
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional


ROOT = Path(__file__).resolve().parent
KB_PATH = ROOT / "knowledge_base.json"


def _lower(text: str) -> str:
    return (text or "").lower()


def _money_to_number(raw: str) -> Optional[int]:
    if not raw:
        return None
    match = re.search(r"\$?\s*(\d+(?:\.\d+)?)\s*([kKmM]?)", raw)
    if not match:
        return None
    value = float(match.group(1))
    suffix = match.group(2).lower()
    if suffix == "k":
        value *= 1_000
    elif suffix == "m":
        value *= 1_000_000
    return int(value)


def clamp(n: int, low: int = 0, high: int = 100) -> int:
    return max(low, min(high, int(n)))


class ResourceRoutingAgent:
    def __init__(self, kb_path: Path = KB_PATH):
        self.resources = json.loads(kb_path.read_text()) if kb_path.exists() else []

    def match(self, text: str) -> List[Dict[str, Any]]:
        t = _lower(text)
        matches: List[Dict[str, Any]] = []
        for item in self.resources:
            score = sum(1 for trigger in item.get("triggers", []) if _lower(trigger) in t)
            if score:
                enriched = dict(item)
                enriched["match_score"] = score
                matches.append(enriched)
        return sorted(matches, key=lambda x: x["match_score"], reverse=True)[:5]


class KPIAgent:
    def extract(self, text: str, existing: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        t = _lower(text)
        amount = None
        money_candidates = re.findall(r"\$\s*\d+(?:\.\d+)?\s*[kKmM]?|\d+(?:\.\d+)?\s*[kKmM]\s*(?:deal|pilot|revenue|mrr|funding)?", text)
        for candidate in money_candidates:
            amount = _money_to_number(candidate)
            if amount:
                break

        hires = 0
        if "hired" in t or "hire" in t or "intern" in t:
            number = re.search(r"(?:hired|hire|added)\s+(\d+|one|two|three)", t)
            word_map = {"one": 1, "two": 2, "three": 3}
            hires = word_map.get(number.group(1), None) if number else None
            hires = int(hires) if hires is not None and str(hires).isdigit() else (1 if "intern" in t or "hired" in t else 0)

        pocs_signed = 1 if any(x in t for x in ["pilot", "poc", "proof of concept"]) else 0
        pocs_converted = 1 if any(x in t for x in ["converted", "signed contract", "contracted"]) else 0
        partnerships_pending = 1 if any(x in t for x in ["intro", "stakeholder", "partnership", "municipal"]) else 0

        return {
            "weekly_revenue": amount or 0,
            "revenue_mrr": amount or 0,
            "funding_raised_total": 0,
            "funding_raised_this_period": 0,
            "runway_months": (existing or {}).get("runway_months", 7),
            "burn_rate_monthly": None,
            "pocs_signed": pocs_signed,
            "pocs_converted": pocs_converted,
            "headcount_total": max(4, 3 + hires),
            "hires_this_week": hires,
            "partnerships_signed": 0,
            "strategic_partnerships_pending": partnerships_pending,
            "technical_blockers": "technical" in t or "deployment" in t,
        }


class ImpactAgent:
    def extract(self, text: str) -> Dict[str, Any]:
        t = _lower(text)
        liters = None
        water_match = re.search(r"(\d{1,3}(?:,\d{3})*|\d+)\s*(?:liters|litres|l)\s+of\s+water", t)
        if water_match:
            liters = int(water_match.group(1).replace(",", ""))
        jobs_match = re.search(r"(\d+|one|two|three)\s+(?:jobs?|hires?|interns?)", t)
        word_map = {"one": 1, "two": 2, "three": 3}
        jobs = 0
        if jobs_match:
            token = jobs_match.group(1)
            jobs = word_map.get(token, int(token) if token.isdigit() else 0)

        environmental_score = 84 if any(x in t for x in ["water", "emission", "environment", "climate", "energy", "trees"]) else 45
        social_score = 72 if any(x in t for x in ["underserved", "vulnerable", "community", "access"]) else 50
        economic_score = 66 if any(x in t for x in ["cost", "jobs", "empowered", "income", "revenue"]) else 50
        qnv = clamp(round((environmental_score + social_score + economic_score) / 3) + 10)
        impact_score = clamp(round((environmental_score + social_score + economic_score + qnv) / 4))
        return {
            "safe_water_liters_provided": liters,
            "underserved_people_reached": None,
            "vulnerable_people_supported": None,
            "people_economically_empowered": None,
            "jobs_for_underserved_created": jobs,
            "cost_savings_created": None,
            "emissions_saved_kg": None,
            "trees_planted": None,
            "energy_saved_kwh": None,
            "social_impact_score": social_score,
            "economic_impact_score": economic_score,
            "environmental_impact_score": environmental_score,
            "qnv2030_alignment_score": qnv,
            "impact_score": impact_score,
        }


class WellbeingAgent:
    def extract(self, text: str) -> Dict[str, Any]:
        t = _lower(text)
        positive = sum(1 for x in ["excited", "proud", "progress", "closed", "won", "good", "momentum"] if x in t)
        pressure = sum(1 for x in ["stretched", "stress", "heavy", "blocked", "unclear", "tired", "overloaded", "struggling"] if x in t)
        energy = clamp(64 + positive * 4 - pressure * 3)
        stress = clamp(35 + pressure * 8 - positive * 2)
        confidence = clamp(68 + positive * 5 - max(0, pressure - 2) * 4)
        if pressure >= 2 and positive >= 1:
            mood = "Motivated but stretched"
        elif pressure >= 2:
            mood = "Stretched and seeking clarity"
        elif positive >= 2:
            mood = "Energized and confident"
        else:
            mood = "Steady and reflective"
        burnout = "High" if stress >= 70 else "Medium" if stress >= 45 else "Low"
        return {
            "mood": mood,
            "energy_score": energy,
            "stress_score": stress,
            "confidence_score": confidence,
            "burnout_risk_level": burnout,
            "founder_summary": "You made meaningful progress this week. Keep the next step specific and low-admin so momentum does not become overload.",
            "qstp_summary": "Founder shows useful momentum. Share only operational support signals unless the founder consents to deeper wellbeing details.",
            "recommended_reset": "One minute of box breathing, then choose a single next action before the week closes.",
        }


class QSTPDecisionAgent:
    def score(self, kpis: Dict[str, Any], impact: Dict[str, Any], wellbeing: Dict[str, Any], resources: List[Dict[str, Any]]) -> Dict[str, Any]:
        momentum = 55
        if kpis.get("weekly_revenue", 0) > 0:
            momentum += 18
        if kpis.get("pocs_signed", 0):
            momentum += 10
        if kpis.get("hires_this_week", 0):
            momentum += 6
        risk = 30 + (12 if wellbeing.get("stress_score", 0) >= 50 else 0) + (10 if resources else 0)
        support_urgency = 35 + (15 if resources else 0) + (20 if "Business Development" in [r.get("department") for r in resources] else 0)
        health = clamp(round((momentum + impact.get("impact_score", 50) + wellbeing.get("confidence_score", 60) - risk / 2) / 2))
        return {
            "health_score": clamp(health),
            "momentum_score": clamp(momentum),
            "risk_score": clamp(risk),
            "growth_score": clamp(momentum - 12 + (10 if kpis.get("weekly_revenue", 0) else 0)),
            "support_urgency_score": clamp(support_urgency),
            "engagement_score": 94,
            "qnv2030_alignment_score": impact.get("qnv2030_alignment_score", 60),
        }


class EmailAgent:
    def draft(self, context: Dict[str, Any]) -> Dict[str, Any]:
        title = context.get("title") or "QSTP Support"
        recipient = context.get("to") or context.get("default_recipient") or "bd-support@qstp.qa"
        startup = context.get("startup_name", "AquaSense AI")
        need = context.get("need", title)
        return {
            "send_to": recipient,
            "subject": f"Request for {title} — {startup}",
            "body": (
                f"Hi QSTP Team,\n\n"
                f"Following this week's Pulse session, {startup} is requesting support with {need}. "
                "The latest update shows measurable progress and a clear next-step support need.\n\n"
                "Recommended next step: schedule a short support call, review the attached context, and route the founder to the right department.\n\n"
                "Best,\nPulse"
            ),
            "attachments_needed": ["Latest KPI snapshot", "Impact summary", "Relevant one-page brief"],
            "reason": "Generated from the founder Pulse session and matched support-routing context.",
        }


class ReportAgent:
    def report(self, context: Dict[str, Any]) -> Dict[str, Any]:
        startup = context.get("startup_name", "AquaSense AI")
        return {
            "title": f"{startup} — Weekly KPI & Impact Snapshot",
            "summary": "High-momentum update with measurable traction, impact alignment, and one actionable support path.",
            "bullets": [
                "Commercial progress detected",
                "Impact metrics mapped to QNV2030 alignment",
                "Founder capacity signal summarized in privacy-preserving form",
                "Recommended QSTP action generated",
            ],
        }


class BookingAgent:
    def booking(self, context: Dict[str, Any]) -> Dict[str, Any]:
        department = context.get("department") or "Business Development"
        return {
            "meeting_type": f"{department} Support Call",
            "department": department,
            "duration": "25 min",
            "agenda": ["Review latest Pulse update", "Confirm blocker and support need", "Agree one next step"],
            "recommended_attendees": ["Founder", f"QSTP {department} Lead", "Incubation Manager"],
            "pre_call_context": context.get("summary", "Latest Pulse summary and KPI snapshot."),
        }
