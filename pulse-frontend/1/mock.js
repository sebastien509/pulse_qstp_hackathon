export const demoStartup = {
  id: 1,
  name: "AquaSense AI",
  founder: "Sara Ahmed",
  founder_email: "sara@aquasense.ai",
  sector: "Water / Climate",
  stage: "Pilot Validation",
};

export const startups = [
  { id: 1, name: "AquaSense AI", founder: "Sara Ahmed", sector: "Water / Climate", stage: "Pilot Validation", status: "High Momentum", health: 84, momentum: 91, risk: 42, impact: 88, need: "BD introductions" },
  { id: 2, name: "MedRoute", founder: "Omar Nasser", sector: "HealthTech", stage: "MVP", status: "Needs Support", health: 69, momentum: 62, risk: 67, impact: 73, need: "Legal review" },
  { id: 3, name: "FinPilot", founder: "Lina Mansour", sector: "FinTech", stage: "Revenue", status: "Stable", health: 78, momentum: 74, risk: 38, impact: 51, need: "Grant pathway" },
  { id: 4, name: "EduBridge", founder: "Maha Saleh", sector: "EdTech", stage: "Pilot", status: "Low Engagement", health: 58, momentum: 49, risk: 72, impact: 81, need: "Mentorship" },
];

export const portfolio = {
  total_startups: 300,
  checked_in: 214,
  completion_rate: 71,
  support_needed: 42,
  jobs_created: 612,
  qnv_alignment: 84,
};

export const resources = [
  { id: "bd_intro", title: "Business Development Intro", department: "Business Development" },
  { id: "impact_report", title: "Impact Snapshot", department: "Incubation Team" },
];

export const mockAIResult = {
  mental: {
    mood: "motivated but stretched",
    energy_score: 72,
    stress_score: 48,
    confidence_score: 81,
    founder_summary: "You made meaningful progress this week while carrying some operational pressure.",
    qstp_summary: "Founder appears motivated, with tactical BD support likely to reduce pressure.",
  },
  derived_scores: {
    health_score: 84,
    momentum_score: 91,
    risk_score: 42,
    impact_score: 86,
    support_urgency_score: 78,
  },
  founder_next_steps: [
    { title: "Prepare a one-page partnership brief", action_type: "document", priority: "high", why: "This will make the BD intro easier." },
    { title: "Request QSTP BD intro", action_type: "email", priority: "high", why: "Municipal stakeholder access is the biggest blocker." },
    { title: "Book pilot conversion session", action_type: "booking", priority: "medium", why: "Convert early momentum into a signed POC." },
  ],
  qstp_actions: [
    { title: "Connect founder with BD team", action_type: "department_referral", department: "Business Development", priority: "high" },
    { title: "Generate internal memo", action_type: "report", department: "Incubation Team", priority: "medium" },
    { title: "Send partnership brief template", action_type: "resource", department: "Founder Resources", priority: "medium" },
  ],
  insights: [
    { title: "Commercial momentum detected", summary: "A paid pilot and hiring progress indicate strong weekly movement.", severity: "positive" },
    { title: "Support need is clear", summary: "Municipal stakeholder access is the next bottleneck.", severity: "attention" },
  ],
};

export const mockSessionStart = {
  session_id: "mock_session_1",
  status: "active",
  progress: 0.08,
  step: {
    step_id: "arrival_1",
    step_type: "intro",
    label: "Arrival",
    title: "Welcome back. Let’s start with a short reset.",
    spoken: "Welcome back. This is your Pulse session. Before we talk about progress, let us slow everything down for a moment. This is not a report. This is your space to reset, reflect, and move forward clearly.",
    tone: "warm",
    orb_state: "speaking",
    visual_mode: "light_calm",
    expects_input: false,
    input_mode: "none",
    helper: "Pulse will guide the session. You only speak when the listening state appears.",
    captures: ["session readiness", "comfort", "trust"],
    controls: { primary_label: "Continue", allow_pause: true },
  },
};

const dynamicSteps = [
  {
    step_id: "breath_478_1",
    step_type: "breath",
    label: "Breathing reset",
    title: "Follow one 4-7-8 breathing cycle.",
    spoken: "Let us do one breathing cycle together. Inhale for four. Hold for seven. Exhale for eight. Let your shoulders drop.",
    tone: "calm",
    orb_state: "breathingIn",
    visual_mode: "light_calm",
    expects_input: false,
    input_mode: "none",
    helper: "Follow the orb. No answer needed yet.",
    captures: ["stress baseline", "focus readiness"],
    exercise: { type: "478", phases: [{ label: "Inhale", seconds: 4, orb_state: "breathingIn" }, { label: "Hold", seconds: 7, orb_state: "holding" }, { label: "Exhale", seconds: 8, orb_state: "breathingOut" }] },
    controls: { primary_label: "Continue", allow_pause: true },
  },
  {
    step_id: "proud_1",
    step_type: "question",
    label: "Reflection",
    title: "What is one thing you’re proud of this week?",
    spoken: "What is one thing you are proud of this week? It can be small, internal, technical, emotional, or commercial.",
    tone: "warm",
    orb_state: "speaking",
    visual_mode: "light_calm",
    expects_input: true,
    input_mode: "voice",
    helper: "Speak naturally. Pulse will identify wins and confidence signals.",
    captures: ["wins", "confidence", "positive momentum"],
  },
  {
    step_id: "progress_1",
    step_type: "question",
    label: "Progress",
    title: "What moved forward in the startup this week?",
    spoken: "What moved forward in the startup this week? Mention customers, revenue, pilots, hiring, product, funding, or partnerships.",
    tone: "focused",
    orb_state: "speaking",
    visual_mode: "light_focus",
    expects_input: true,
    input_mode: "voice",
    helper: "This fuels traction, revenue, hiring, and journey KPIs.",
    captures: ["product progress", "traction", "revenue", "hiring"],
  },
  {
    step_id: "impact_1",
    step_type: "question",
    label: "Impact",
    title: "Did your work create social, economic, or environmental impact?",
    spoken: "Did your work create social, economic, or environmental impact this week? Mention people helped, jobs created, water provided, emissions reduced, or economic empowerment.",
    tone: "impact",
    orb_state: "speaking",
    visual_mode: "light_impact",
    expects_input: true,
    input_mode: "voice",
    helper: "This fuels QSTP impact tracking and QNV twenty thirty aligned reporting.",
    captures: ["social impact", "economic impact", "environmental impact"],
  },
  {
    step_id: "blocker_1",
    step_type: "question",
    label: "Support",
    title: "What feels blocked, heavy, or unclear right now?",
    spoken: "What feels blocked, heavy, or unclear right now? You can mention sales, legal, funding, hiring, partnerships, product, or operational pressure.",
    tone: "care",
    orb_state: "speaking",
    visual_mode: "light_care",
    expects_input: true,
    input_mode: "voice",
    helper: "Pulse uses this to route help and recommend the right QSTP support path.",
    captures: ["risk", "stress", "support need", "department routing"],
  },
  {
    step_id: "commitment_1",
    step_type: "question",
    label: "Next focus",
    title: "What is the one target you want to move forward before next Friday?",
    spoken: "To close the session, what is the one target you want to move forward before next Friday?",
    tone: "encouraging",
    orb_state: "speaking",
    visual_mode: "light_restore",
    expects_input: true,
    input_mode: "voice",
    helper: "This becomes your weekly target and journey roadmap update.",
    captures: ["weekly target", "roadmap", "accountability"],
  },
  {
    step_id: "complete_1",
    step_type: "complete",
    label: "Complete",
    title: "Your Pulse is ready.",
    spoken: "Good. Your Pulse is ready. I am turning this reflection into clear next steps now.",
    tone: "restore",
    orb_state: "complete",
    visual_mode: "light_restore",
    expects_input: false,
    input_mode: "none",
    helper: "Pulse has generated founder insights and QSTP-ready intelligence.",
    captures: ["session completion", "dashboard update"],
  },
];

export const mockSessionNext = (payload = {}) => {
  const turnIndex = payload?.turn_index ?? 0;
  const step = dynamicSteps[Math.min(turnIndex, dynamicSteps.length - 1)];
  return {
    session_id: payload?.session_id || "mock_session_1",
    status: step.step_type === "complete" ? "complete" : "active",
    progress: Math.min(1, (turnIndex + 1) / dynamicSteps.length),
    step,
    partial_memory: {
      kpi_signals: ["revenue", "pilot", "hiring"],
      support_signals: ["BD intro"],
    },
  };
};

export const mockSessionComplete = {
  session_id: "mock_session_1",
  status: "complete",
  result: mockAIResult,
};
