import axios from "axios";
import {
  mockAIResult,
  startups,
  portfolio,
  demoStartup,
  resources,
  sessionExperience,
} from "./mock";

const API_URL = import.meta.env.VITE_API_URL || "";
const MOCK_DELAY = 450;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function safeCall(path, payload, fallback, method = "post") {
  if (!API_URL) {
    await sleep(MOCK_DELAY);
    return fallback;
  }

  try {
    const url = `${API_URL}${path}`;
    const res =
      method === "get" ? await axios.get(url) : await axios.post(url, payload);
    return res.data;
  } catch (err) {
    console.warn(`API fallback for ${path}:`, err?.message);
    await sleep(MOCK_DELAY);
    return fallback;
  }
}

/* -------------------------------------------------------------------------- */
/* Demo Founder Context                                                        */
/* -------------------------------------------------------------------------- */

export const DEFAULT_FOUNDER_CONTEXT = {
  founder_id: 1,
  founder_name: "Sebastien Fenelon",
  name: "Sebastien Fenelon",
  location: "Qatar",
  country: "Qatar",
  city: "Doha",
  session_goal: "calm weekly founder check-in and support routing",
};

export const DEFAULT_STARTUP_CONTEXT = {
  startup_id: 1,
  name: "AquaSense AI",
  startup_name: "AquaSense AI",
  sector: "Water / Climate",
  stage: "Pilot Validation",
  program: "QSTP Incubation",
  location: "Qatar",
  country: "Qatar",
  ecosystem: "QSTP / Qatar Foundation",
};

/* -------------------------------------------------------------------------- */
/* Operator-Owned Session APIs                                                 */
/* -------------------------------------------------------------------------- */

const mockStartStep = {
  session_id: "demo-session-001",
  status: "active",
  progress: 0.08,
  step: {
    step_id: "arrival",
    step_type: "audio_check",
    label: "Arrival",
    title: "Welcome back. How are you arriving today?",
    spoken:
      "Welcome back. Before we talk about the company, let us check in with you first. How are you arriving today?",
    helper:
      "Speak naturally. Pulse will listen, then gently guide the session.",
    tone: "care",
    voice_style: "arrival_guide",
    visual_mode: "light_care",
    orb_state: "speaking",
    expects_input: true,
    input_mode: "voice_optional_text",
    captures: ["arrival", "energy", "mental state"],
    controls: { primary_label: "Share", allow_pause: true },
    exercise: null,
    progress: 0.08,
  },
  partial_memory: {
    kpis: {},
    impact: {},
    wellbeing: {},
    support: [],
    facts: ["Startup: AquaSense AI", "Location: Qatar"],
    open_questions: [],
  },
  micro_ack: "I’m here with you.",
};

const mockNextStep = {
  session_id: "demo-session-001",
  status: "active",
  progress: 0.34,
  step: {
    step_id: "weekly_momentum",
    step_type: "question",
    label: "Weekly Momentum",
    title: "What felt lighter, clearer, or more possible this week?",
    spoken:
      "Good. Let us keep it simple. What felt lighter, clearer, or more possible this week for you and the startup?",
    helper:
      "Share whatever comes first. Pulse will organize the useful pieces quietly.",
    tone: "encouraging",
    voice_style: "warm_partner",
    visual_mode: "light_focus",
    orb_state: "speaking",
    expects_input: true,
    input_mode: "voice_optional_text",
    captures: ["confidence", "momentum", "progress"],
    controls: { primary_label: "Share", allow_pause: true },
    exercise: null,
    progress: 0.34,
  },
  partial_memory: {
    kpis: {},
    impact: {},
    wellbeing: { arrival: "calm" },
    support: [],
    facts: ["Startup: AquaSense AI", "Location: Qatar"],
    open_questions: [],
  },
  micro_ack: "That is a useful signal.",
};

const mockCompleteStep = {
  session_id: "demo-session-001",
  status: "complete",
  progress: 1,
  step: {
    step_id: "complete",
    step_type: "complete",
    label: "Complete",
    title: "Your Pulse is ready.",
    spoken:
      "Your Pulse is ready. I organized your reflection into founder insights, support actions, and QSTP-ready intelligence.",
    helper: "Founder dashboard and QSTP dashboard are ready.",
    tone: "restore",
    voice_style: "restore",
    visual_mode: "light_restore",
    orb_state: "complete",
    expects_input: false,
    input_mode: "none",
    captures: ["founder wellbeing", "progress", "support", "badges"],
    controls: { primary_label: "Open dashboard", allow_pause: false },
    exercise: null,
    progress: 1,
  },
  result: mockAIResult,
};

export const startPulseSession = (payload = {}) =>
  safeCall(
    "/pulse/session/start",
    {
      startup_id: payload.startup_id || 1,
      founder_id: payload.founder_id || 1,
      privacy_mode: payload.privacy_mode || "structured_only",
      client: payload.client || "web",
      startup_context: {
        ...DEFAULT_STARTUP_CONTEXT,
        ...(payload.startup_context || {}),
      },
      founder_context: {
        ...DEFAULT_FOUNDER_CONTEXT,
        ...(payload.founder_context || {}),
      },
    },
    mockStartStep
  );

export const nextPulseSessionStep = (payload = {}) =>
  safeCall("/pulse/session/next", payload, mockNextStep);

export const finishPulseSession = (payload = {}) =>
  safeCall("/pulse/session/finish", payload, {
    ...mockCompleteStep,
    result: mockAIResult,
  });

/* -------------------------------------------------------------------------- */
/* Voice APIs                                                                  */
/* -------------------------------------------------------------------------- */

export async function generateSessionTTS(payload = {}) {
  return safeCall("/audio/tts", payload, {
    audio_base64: null,
    mime_type: "audio/mp3",
    fallback_required: true,
    ai_runtime: {
      provider: "browser",
      used_openai: false,
      used_elevenlabs: false,
      fallback_used: true,
      model: "browser-fallback",
      voice_style: payload?.voice_style || "warm_partner",
      tone: payload?.tone || "warm",
    },
  });
}

export async function getSessionAmbient(payload = {}) {
  return safeCall("/audio/ambient", payload, {
    emotion: payload?.emotion || "calm",
    sound_type: "soft_pad",
    volume: 0.12,
    fallback_used: true,
  });
}

/* -------------------------------------------------------------------------- */
/* Legacy Session APIs                                                         */
/* -------------------------------------------------------------------------- */

export const getSessionExperience = (startupId = 1) =>
  safeCall(
    `/pulse/session/experience/${startupId}`,
    null,
    sessionExperience,
    "get"
  );

export const getSessionVoice = (payload = {}) =>
  safeCall("/audio/session-voice", payload, {
    voice_style: payload?.voice_style || "warm",
    emotion: payload?.emotion || "calm",
    palette: payload?.palette || ["#020617", "#7c3aed", "#38bdf8"],
    rate:
      payload?.voice_style === "breath"
        ? 0.72
        : payload?.voice_style === "focus"
        ? 0.92
        : 0.84,
    pitch: payload?.voice_style === "celebrate" ? 1.12 : 0.95,
    text: payload?.text || "",
  });

export const submitPulseSession = (payload = {}) =>
  safeCall("/pulse/session", payload, mockAIResult);

/* -------------------------------------------------------------------------- */
/* Dashboard APIs                                                              */
/* -------------------------------------------------------------------------- */

export const getFounderDashboard = (startupId = 1) =>
  safeCall(
    `/founder/${startupId}/dashboard`,
    null,
    {
      startup: demoStartup,
      pulse: mockAIResult,
    },
    "get"
  );

export const getQstpDashboard = () =>
  safeCall(
    "/qstp/dashboard",
    null,
    {
      portfolio,
      startups,
      insights: mockAIResult.insights,
      actions: mockAIResult.qstp_actions,
    },
    "get"
  );

export const getStartupDetail = (startupId = 1) =>
  safeCall(
    `/qstp/startups/${startupId}`,
    null,
    {
      startup: startups.find((s) => s.id === startupId) || startups[0],
      pulse: mockAIResult,
      resources,
    },
    "get"
  );

/* -------------------------------------------------------------------------- */
/* Action APIs                                                                 */
/* -------------------------------------------------------------------------- */

export const generateEmailDraft = (context = {}) =>
  safeCall("/actions/email-draft", context, {
    send_to: context?.to || "bd-support@qstp.qa",
    subject: `Request for ${context?.title || "QSTP Support"} — AquaSense AI`,
    body: `Hi QSTP Team,

Following this week’s Pulse update, AquaSense AI is requesting support with ${
      context?.title || "a strategic next step"
    }.

The company has meaningful founder momentum and needs a clear next support path from QSTP.

Recommended next step: schedule a short support call and review the relevant brief.

Best,
Pulse`,
    attachments_needed: [
      "One-page support brief",
      "Latest Pulse snapshot",
      "Impact summary",
    ],
    reason:
      "Generated from founder Pulse session and QSTP support routing.",
  });

export const generateReport = (context = {}) =>
  safeCall("/actions/document", context, {
    title: "AquaSense AI — Weekly Pulse Snapshot",
    summary:
      "Founder momentum, support needs, and impact alignment structured from the latest Pulse session.",
    bullets: [
      "Founder clarity improved",
      "Support path identified",
      "Impact direction captured",
      "Next actions prepared",
    ],
  });

export const generateBooking = (context = {}) =>
  safeCall("/actions/booking", context, {
    meeting_type: "Founder Support Call",
    department: "QSTP Incubation Team",
    duration: "25 min",
    agenda: [
      "Founder pulse review",
      "Support needs",
      "Next-step handoff",
    ],
    recommended_attendees: [
      "Founder",
      "QSTP Incubation Manager",
      "Relevant Support Lead",
    ],
  });

export const sendResource = (context = {}) =>
  safeCall("/actions/resource", context, {
    ok: true,
    message: "Resource prepared and marked as sent in demo mode.",
  });

export const generateInternalMemo = (context = {}) =>
  safeCall("/actions/internal-memo", context, {
    title: "Internal Memo — AquaSense AI",
    summary:
      "AquaSense AI shows founder momentum and needs a structured QSTP support handoff.",
    recommendations: [
      "Review founder Pulse",
      "Route to relevant QSTP support team",
      "Schedule next-step check-in",
    ],
  });

export const generateDeck = (context = {}) =>
  safeCall("/actions/deck", context, {
    title: context?.title || "Pulse Founder Deck",
    deck_type: context?.deck_type || "investor",
    status: "prepared",
    slides: [
      "Founder Story",
      "Problem",
      "Solution",
      "Product",
      "Momentum",
      "Impact",
      "Support Needed",
      "Roadmap",
      "Ask",
    ],
  });