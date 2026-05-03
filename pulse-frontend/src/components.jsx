import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  HeartPulse,
  Home,
  Layers,
  Mail,
  MapPin,
  Mic,
  PieChart,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Users,
  X,
  Zap,
} from "lucide-react";

import { demoStartup, mockAIResult, portfolio, startups } from "./mock";

import {
  generateBooking,
  generateEmailDraft,
  generateReport,
  sendResource,
} from "./api";

/* -------------------------------------------------------------------------- */
/* Shared UI                                                                  */
/* -------------------------------------------------------------------------- */

const softCard =
  "border border-white/70 bg-white/62 shadow-[0_24px_90px_rgba(15,23,42,0.08)] backdrop-blur-2xl";

const darkCard =
  "border border-white/10 bg-white/[0.075] shadow-[0_24px_90px_rgba(0,0,0,0.30)] backdrop-blur-2xl";

function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}

function PulseLogo({ size = "md" }) {
  const sizes = {
    sm: "h-9 w-9",
    md: "h-12 w-12",
    lg: "h-20 w-20",
  };

  return (
    <motion.div
      animate={{ scale: [1, 1.06, 1], rotate: [0, 4, -2, 0] }}
      transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
      className={cx(
        sizes[size],
        "rounded-full bg-[radial-gradient(circle_at_30%_25%,#fff_0%,#fecdd3_20%,#fb7185_43%,#8b5cf6_69%,#38bdf8_100%)] shadow-[0_18px_60px_rgba(251,113,133,.22)]"
      )}
    />
  );
}

function BentoCard({ children, className = "", dark = false, onClick }) {
  return (
    <motion.div
      whileHover={onClick ? { y: -5, scale: 1.006 } : { y: -2 }}
      transition={{ type: "spring", stiffness: 240, damping: 24 }}
      onClick={onClick}
      className={cx(
        "relative overflow-hidden rounded-[2rem] p-5 md:p-6",
        dark ? `${darkCard} text-white` : `${softCard} text-slate-900`,
        onClick && "cursor-pointer",
        className
      )}
    >
      {children}
    </motion.div>
  );
}

function Pill({ label, value, tone = "slate", dark = false }) {
  const light = {
    slate: "bg-slate-100 text-slate-700 border-slate-200",
    rose: "bg-rose-100 text-rose-700 border-rose-200",
    violet: "bg-violet-100 text-violet-700 border-violet-200",
    cyan: "bg-cyan-100 text-cyan-700 border-cyan-200",
    emerald: "bg-emerald-100 text-emerald-700 border-emerald-200",
    amber: "bg-amber-100 text-amber-700 border-amber-200",
  };

  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-black",
        dark ? "border-white/10 bg-white/10 text-white/75" : light[tone]
      )}
    >
      {label}
      {value !== undefined && <span>{value}</span>}
    </span>
  );
}

function SectionLabel({ children, dark = false }) {
  return (
    <p
      className={cx(
        "text-[11px] font-black uppercase tracking-[0.26em]",
        dark ? "text-white/35" : "text-slate-400"
      )}
    >
      {children}
    </p>
  );
}

function EnergyLines({ dark = false, values = [78, 45, 84], labels }) {
  const localLabels = labels || ["Energy", "Pressure", "Confidence"];

  return (
    <div className="space-y-4">
      {values.map((value, index) => (
        <div key={localLabels[index] || index}>
          <div
            className={cx(
              "mb-1 flex justify-between text-xs font-bold",
              dark ? "text-white/50" : "text-slate-500"
            )}
          >
            <span>{localLabels[index]}</span>
            <span>{value}/100</span>
          </div>

          <div
            className={cx(
              "h-3 overflow-hidden rounded-full",
              dark ? "bg-white/10" : "bg-slate-200/70"
            )}
          >
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(value, 100)}%` }}
              transition={{ duration: 1, delay: index * 0.12 }}
              className={cx(
                "h-full rounded-full bg-gradient-to-r",
                index === 0 && "from-emerald-300 to-cyan-300",
                index === 1 && "from-amber-300 to-rose-400",
                index === 2 && "from-violet-400 to-sky-300",
                index > 2 && "from-fuchsia-300 to-indigo-300"
              )}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function MobileNav({ onNavigate }) {
  return (
    <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 gap-2 rounded-full border border-white/70 bg-white/85 p-2 shadow-2xl backdrop-blur-2xl md:hidden">
      {[
        ["session", Mic],
        ["founder", Home],
        ["qstp", Activity],
      ].map(([screen, Icon]) => (
        <button
          key={screen}
          onClick={() => onNavigate(screen)}
          className="grid h-11 w-11 place-items-center rounded-full text-slate-700"
        >
          <Icon size={18} />
        </button>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Demo Data                                                                  */
/* -------------------------------------------------------------------------- */

const founderViews = {
  wellbeing: {
    label: "Wellbeing",
    title: "Founder wellbeing",
    icon: HeartPulse,
    gradient: "from-rose-100/95 via-pink-100/80 to-violet-100/90",
    summary:
      "A calm founder layer focused on emotional clarity, stress recovery, confidence, and energy protection.",
    target: "Protect two deep-work blocks and reduce scattered pressure.",
    insight:
      "Founder is progressing but needs support that feels relieving, not administrative.",
    tasks: [
      "Take one 5-minute Pulse reset before the next founder meeting.",
      "Write the one thing that would make this week feel lighter.",
      "Reduce two operational loose ends into one QSTP handoff.",
    ],
  },
  growth: {
    label: "Growth",
    title: "Growth signals",
    icon: TrendingUp,
    gradient: "from-cyan-100/95 via-sky-100/80 to-emerald-100/90",
    summary:
      "Pilot traction, revenue clarity, user movement, conversion quality, and partner momentum.",
    target: "Turn the paid pilot signal into a structured POC conversion story.",
    insight:
      "Revenue and pilot details are strong enough to become a sharper partner narrative.",
    tasks: [
      "Confirm paid pilot amount, timeline, and stakeholder owner.",
      "Package the strongest pilot proof into a one-page brief.",
      "Create a next-step intro request for municipal partners.",
    ],
  },
  impact: {
    label: "Impact",
    title: "Impact direction",
    icon: Sparkles,
    gradient: "from-emerald-100/95 via-lime-100/70 to-cyan-100/90",
    summary:
      "QNV2030 alignment, economic value, environmental value, jobs created, and community outcomes.",
    target: "Convert water, climate, and job outcomes into QNV2030-ready proof points.",
    insight:
      "Impact data can become a reusable QSTP story for sector reporting and founder visibility.",
    tasks: [
      "Translate water monitoring into environmental impact proof.",
      "Connect job creation and pilot outcomes to QNV2030 language.",
      "Prepare impact bullets for QSTP sector reporting.",
    ],
  },
  support: {
    label: "Support",
    title: "Support pathway",
    icon: ShieldCheck,
    gradient: "from-violet-100/95 via-indigo-100/75 to-cyan-100/90",
    summary:
      "The next QSTP handoff, best department, useful attachments, and follow-up workflow.",
    target: "Route one clean BD support request with attachments and meeting agenda.",
    insight:
      "The founder needs a clean bridge to QSTP support, not another form to fill.",
    tasks: [
      "Draft one support email with the correct attachments.",
      "Book a 25-minute BD support call with clear agenda.",
      "Share the founder packet with QSTP staff for review.",
    ],
  },
};

const founderBadges = [
  {
    title: "Reset Started",
    detail: "Founder completed a calm opening and entered the session with more clarity.",
    icon: HeartPulse,
    tone: "rose",
  },
  {
    title: "Clarity Point",
    detail: "Pulse identified the most important founder focus for this week.",
    icon: Sparkles,
    tone: "violet",
  },
  {
    title: "Momentum Logged",
    detail: "Pilot, revenue, or traction signal was captured and structured.",
    icon: TrendingUp,
    tone: "cyan",
  },
  {
    title: "Impact Signal",
    detail: "A QNV2030-aligned outcome was detected and prepared for reporting.",
    icon: Star,
    tone: "amber",
  },
  {
    title: "Support Ready",
    detail: "A useful QSTP handoff can now be generated without more founder admin.",
    icon: ShieldCheck,
    tone: "emerald",
  },
];

const founderActions = [
  {
    title: "Draft QSTP support email",
    type: "email",
    priority: "High",
    desc: "Founder-ready email to the right QSTP support contact.",
    icon: Mail,
  },
  {
    title: "Book BD support call",
    type: "booking",
    priority: "High",
    desc: "25-minute call with agenda, context, and attendees.",
    icon: Calendar,
  },
  {
    title: "Generate weekly founder brief",
    type: "report",
    priority: "Medium",
    desc: "Clean summary of wellbeing, traction, impact, and needs.",
    icon: FileText,
  },
  {
    title: "Create investor deck outline",
    type: "deck",
    priority: "Medium",
    desc: "Deck slides from Pulse insights and traction data.",
    icon: BookOpen,
  },
];

const qstpViews = {
  overview: ["Overview", BarChart3],
  startups: ["Startups", Users],
  sectors: ["Sectors", PieChart],
  kpis: ["KPI Types", ClipboardList],
  actions: ["Actions", Zap],
};

const sectorFilters = [
  "All",
  "Water / Climate",
  "HealthTech",
  "Energy",
  "FinTech",
  "AI / Data",
];

const kpiFilters = [
  "Overall",
  "Financial",
  "Traction",
  "Impact",
  "Program",
  "Wellbeing",
];

const qstpActions = [
  {
    title: "Route BD intro",
    type: "email",
    priority: "High",
    desc: "Send a structured support request to the right QSTP team.",
    icon: Mail,
  },
  {
    title: "Book founder call",
    type: "booking",
    priority: "High",
    desc: "Generate call agenda, attendees, and reason for booking.",
    icon: Calendar,
  },
  {
    title: "Generate KPI snapshot",
    type: "report",
    priority: "Medium",
    desc: "Export structured KPI and impact update.",
    icon: FileSpreadsheet,
  },
  {
    title: "Create pilot deck",
    type: "deck",
    priority: "Medium",
    desc: "Generate product/investor deck outline from Pulse data.",
    icon: BookOpen,
  },
];

const richStartupRows = [
  {
    startup: "AquaSense AI",
    sector: "Water / Climate",
    stage: "Pilot Validation",
    revenue: "$40k",
    mrr: "$5k",
    pilots: 2,
    poc: "1 converted",
    jobs: 3,
    runway: "7 mo",
    qnv: 88,
    wellbeing: "Focused / pressure",
    risk: "Medium",
    need: "BD intro",
  },
  {
    startup: "MedNoura",
    sector: "HealthTech",
    stage: "Regulatory Prep",
    revenue: "$12k",
    mrr: "$2k",
    pilots: 1,
    poc: "Pending",
    jobs: 5,
    runway: "5 mo",
    qnv: 81,
    wellbeing: "High load",
    risk: "High",
    need: "Compliance route",
  },
  {
    startup: "GridNova",
    sector: "Energy",
    stage: "Prototype",
    revenue: "$0",
    mrr: "$0",
    pilots: 0,
    poc: "Not yet",
    jobs: 2,
    runway: "4 mo",
    qnv: 74,
    wellbeing: "Motivated",
    risk: "Medium",
    need: "Grant support",
  },
  {
    startup: "FinNakhla",
    sector: "FinTech",
    stage: "MVP",
    revenue: "$8k",
    mrr: "$1.5k",
    pilots: 1,
    poc: "Active",
    jobs: 4,
    runway: "6 mo",
    qnv: 69,
    wellbeing: "Stable",
    risk: "Low",
    need: "Investor readiness",
  },
  {
    startup: "DesertML",
    sector: "AI / Data",
    stage: "Product Build",
    revenue: "$3k",
    mrr: "$500",
    pilots: 1,
    poc: "Discovery",
    jobs: 6,
    runway: "8 mo",
    qnv: 79,
    wellbeing: "Energized",
    risk: "Low",
    need: "Enterprise pilot",
  },
];

/* -------------------------------------------------------------------------- */
/* Shell                                                                      */
/* -------------------------------------------------------------------------- */

function DashboardShell({
  children,
  mode = "founder",
  onNavigate,
  founderView,
  setFounderView = () => {},
  qstpView = "overview",
  setQstpView = () => {},
  selectedSector = "All",
  setSelectedSector = () => {},
  selectedKpi = "Overall",
  setSelectedKpi = () => {},
  startupQuery = "",
  setStartupQuery = () => {},
  onSelectStartup = () => {},
}) {
  const dark = mode === "qstp";

  return (
    <section
      className={cx(
        "min-h-screen",
        dark
          ? "bg-[radial-gradient(circle_at_16%_8%,rgba(45,212,191,.14),transparent_28%),radial-gradient(circle_at_92%_4%,rgba(168,85,247,.16),transparent_28%),#020617]"
          : "bg-[radial-gradient(circle_at_10%_6%,rgba(254,205,211,.8),transparent_24%),radial-gradient(circle_at_85%_0%,rgba(207,250,254,.95),transparent_27%),linear-gradient(135deg,#f8fafc,#fdf2f8,#ddd6fe,#cffafe)]"
      )}
    >
      <aside
        className={cx(
          "fixed left-4 top-4 z-40 hidden h-[calc(100vh-2rem)] w-72 overflow-y-auto rounded-[2rem] p-5 pb-6 md:block",
          dark ? `${darkCard} text-white` : `${softCard} text-slate-900`
        )}
      >
        <div className="flex items-center gap-3">
          <PulseLogo size="sm" />
          <div>
            <h2 className="text-xl font-black">Pulse</h2>
            <p
              className={cx(
                "text-xs",
                dark ? "text-white/40" : "text-slate-500"
              )}
            >
              QSTP founder intelligence
            </p>
          </div>
        </div>

        <div className="mt-8 space-y-2">
          {[
            ["session", Mic, "Session"],
            ["founder", Home, "Founder"],
            ["qstp", Activity, "QSTP"],
          ].map(([screen, Icon, label]) => (
            <button
              key={screen}
              onClick={() => onNavigate(screen)}
              className={cx(
                "flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-black transition",
                dark
                  ? "text-white/65 hover:bg-white/10 hover:text-white"
                  : "text-slate-600 hover:bg-white/70 hover:text-slate-950"
              )}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </div>

        {mode === "founder" && (
          <SidebarDropdown title="Founder subscreens" dark={dark} defaultOpen>
            {Object.entries(founderViews).map(([key, item]) => {
              const Icon = item.icon;
              return (
                <button
                  key={key}
                  onClick={() => setFounderView(key)}
                  className={cx(
                    "flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-black transition",
                    founderView === key
                      ? "bg-slate-950 text-white"
                      : "text-slate-600 hover:bg-white/70"
                  )}
                >
                  <Icon size={16} />
                  {item.label}
                </button>
              );
            })}
          </SidebarDropdown>
        )}

        {mode === "qstp" && (
          <div className="mt-6 space-y-5">
            <SidebarDropdown title="QSTP views" dark defaultOpen>
              {Object.entries(qstpViews).map(([key, [label, Icon]]) => (
                <button
                  key={key}
                  onClick={() => setQstpView(key)}
                  className={cx(
                    "flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-black transition",
                    qstpView === key
                      ? "bg-white text-slate-950"
                      : "bg-white/8 text-white/65 hover:bg-white/12"
                  )}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </SidebarDropdown>

            <SidebarDropdown title="Search startups" dark defaultOpen>
              <div className="flex items-center gap-2 rounded-2xl bg-white/10 px-3 py-2">
                <Search size={15} />
                <input
                  value={startupQuery}
                  onChange={(e) => setStartupQuery(e.target.value)}
                  placeholder="Search..."
                  className="w-full bg-transparent text-xs outline-none placeholder:text-white/35"
                />
              </div>

              <div className="mt-3 max-h-56 space-y-2 overflow-auto pr-1">
                {startups.slice(0, 12).map((startup) => (
                  <button
                    key={startup.id}
                    onClick={() => onSelectStartup(startup.id)}
                    className="w-full rounded-2xl bg-white/8 p-3 text-left text-xs transition hover:bg-white/12"
                  >
                    <b>{startup.name}</b>
                    <p className="mt-1 text-white/40">{startup.sector}</p>
                  </button>
                ))}
              </div>
            </SidebarDropdown>

            <SidebarDropdown title="Sectors" dark defaultOpen>
              <div className="flex flex-wrap gap-2">
                {sectorFilters.map((sector) => (
                  <button
                    key={sector}
                    onClick={() => setSelectedSector(sector)}
                    className={cx(
                      "rounded-full px-3 py-1 text-xs font-black",
                      selectedSector === sector
                        ? "bg-white text-slate-950"
                        : "bg-white/10 text-white/65"
                    )}
                  >
                    {sector}
                  </button>
                ))}
              </div>
            </SidebarDropdown>

            <SidebarDropdown title="KPI types" dark defaultOpen>
              <div className="flex flex-wrap gap-2">
                {kpiFilters.map((kpi) => (
                  <button
                    key={kpi}
                    onClick={() => setSelectedKpi(kpi)}
                    className={cx(
                      "rounded-full px-3 py-1 text-xs font-black",
                      selectedKpi === kpi
                        ? "bg-white text-slate-950"
                        : "bg-white/10 text-white/65"
                    )}
                  >
                    {kpi}
                  </button>
                ))}
              </div>
            </SidebarDropdown>
          </div>
        )}

        <div
          className={cx(
            "mt-8 rounded-[1.5rem] p-4",
            dark ? "bg-white/8" : "bg-white/55"
          )}
        >
          <p className="text-sm font-black">Demo ready</p>
          <p
            className={cx(
              "mt-1 text-xs leading-5",
              dark ? "text-white/40" : "text-slate-500"
            )}
          >
            Badges, agents, decks, KPI tables, triage, and handoffs.
          </p>
        </div>
      </aside>

      <main className="pb-24 md:pl-[19.5rem] md:pb-0">{children}</main>
      <MobileNav onNavigate={onNavigate} />
    </section>
  );
}

function SidebarDropdown({ title, children, dark = false, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        className={cx(
          "flex w-full items-center justify-between text-xs font-black uppercase tracking-[0.22em]",
          dark ? "text-white/35" : "text-slate-400"
        )}
      >
        {title}
        <ChevronDown
          size={14}
          className={cx("transition", open && "rotate-180")}
        />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="mt-3 space-y-2 overflow-hidden"
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function TopBar({ title, subtitle, dark = false, onNavigate, action }) {
  return (
    <header
      className={cx(
        "rounded-[2rem] p-4 md:p-5",
        dark ? `${darkCard} text-white` : `${softCard} text-slate-900`
      )}
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p
            className={cx(
              "text-sm font-semibold",
              dark ? "text-white/45" : "text-slate-500"
            )}
          >
            {subtitle}
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight md:text-5xl">
            {title}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {action}
          <button
            className={cx(
              "grid h-11 w-11 place-items-center rounded-full",
              dark ? "bg-white/10" : "bg-white/70"
            )}
          >
            <Bell size={18} />
          </button>
          <button
            onClick={() => onNavigate("session")}
            className={cx(
              "hidden rounded-full px-5 py-3 text-sm font-black md:block",
              dark ? "bg-white text-slate-950" : "bg-slate-950 text-white"
            )}
          >
            Start Session
          </button>
        </div>
      </div>
    </header>
  );
}

/* -------------------------------------------------------------------------- */
/* Founder Dashboard                                                          */
/* -------------------------------------------------------------------------- */

export function FounderDashboard({ pulse = mockAIResult, onNavigate }) {
  const [view, setView] = useState("wellbeing");
  const [modal, setModal] = useState(null);

  const active = founderViews[view];
  const ActiveIcon = active.icon;

  return (
    <DashboardShell
      mode="founder"
      onNavigate={onNavigate}
      founderView={view}
      setFounderView={setView}
    >
      <div className="mx-auto max-w-7xl p-4 md:p-8">
        <TopBar
          title="Founder Dashboard"
          subtitle="Calm, clarity, journey, badges, and next-step support."
          onNavigate={onNavigate}
          action={
            <button className="rounded-full bg-white/70 px-4 py-3 text-sm font-black text-slate-700">
              Doha, Qatar
            </button>
          }
        />

        <div className="mt-5 flex gap-2 overflow-x-auto pb-1 md:hidden">
          {Object.entries(founderViews).map(([key, item]) => {
            const Icon = item.icon;
            return (
              <button
                key={key}
                onClick={() => setView(key)}
                className={cx(
                  "flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-black transition",
                  view === key
                    ? "bg-slate-950 text-white"
                    : "bg-white/60 text-slate-600 hover:bg-white"
                )}
              >
                <Icon size={15} />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-12">
          <BentoCard
            className={cx(
              "min-h-[360px] md:col-span-7 bg-gradient-to-br",
              active.gradient
            )}
          >
            <motion.div
              animate={{ y: [0, -10, 0], rotate: [0, 2, -2, 0] }}
              transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
              className="absolute right-7 top-7"
            >
              <PulseLogo size="lg" />
            </motion.div>

            <SectionLabel>Founder pulse</SectionLabel>

            <h2 className="mt-5 max-w-xl text-2xl font-black tracking-tight md:text-6xl">
              Good morning, {demoStartup.founder || "Founder"}.
            </h2>

            <p className="mt-5 max-w-xl text-sm leading-6 text-slate-600">
              {active.summary}
            </p>

            <div className="mt-7 flex flex-wrap gap-2">
              <Pill
                label="Startup"
                value={demoStartup.name || "AquaSense AI"}
                tone="violet"
              />
              <Pill
                label="Mood"
                value={pulse?.mental?.mood || "Focused"}
                tone="rose"
              />
              <Pill
                label="Energy"
                value={pulse?.mental?.energy_score || 78}
                tone="cyan"
              />
              <Pill label="Support" value="Ready" tone="emerald" />
            </div>

            <div className="mt-7 rounded-[1.7rem] bg-white/48 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">
                    Gamified progress
                  </p>
                  <h3 className="mt-1 text-xl font-black">Founder badges</h3>
                </div>
                <Award className="text-amber-500" />
              </div>

              <div className="mt-4 flex gap-3 overflow-x-auto pb-1">
                {founderBadges.map((badge, index) => {
                  const Icon = badge.icon;
                  return (
                    <motion.button
                      key={badge.title}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.06 }}
                      onClick={() =>
                        setModal({
                          type: "badge",
                          title: badge.title,
                          payload: badge,
                        })
                      }
                      className="min-w-[150px] rounded-[1.4rem] bg-white/68 p-3 text-left shadow-sm"
                    >
                      <div className="grid h-9 w-9 place-items-center rounded-2xl bg-slate-950 text-white">
                        <Icon size={16} />
                      </div>
                      <p className="mt-3 text-sm font-black">{badge.title}</p>
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                        {badge.detail}
                      </p>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          </BentoCard>

          <BentoCard
            className="md:col-span-5"
            onClick={() =>
              setModal({ type: "wellbeing", title: "Mental Pulse Details" })
            }
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <SectionLabel>Selected lens</SectionLabel>
                <h3 className="mt-3 text-2xl font-black">{active.title}</h3>
              </div>
              <ActiveIcon className="text-violet-500" />
            </div>

            <p className="mt-4 text-sm leading-6 text-slate-600">
              {active.insight}
            </p>

            <div className="mt-6">
              <EnergyLines
                values={[
                  pulse?.mental?.energy_score || 78,
                  pulse?.mental?.stress_score || 44,
                  pulse?.mental?.confidence_score || 84,
                ]}
              />
            </div>
          </BentoCard>

          <BentoCard className="md:col-span-4">
            <div className="flex items-start justify-between">
              <div>
                <SectionLabel>Focus target</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">This week</h3>
              </div>
              <Target className="text-slate-700" />
            </div>

            <div className="mt-4 space-y-3">
              {active.tasks.map((task, index) => (
                <ColoredTarget
                  key={task}
                  title={`Target ${index + 1}`}
                  text={task}
                  tone={view}
                />
              ))}
            </div>
          </BentoCard>

          <BentoCard className="md:col-span-5">
            <div className="flex items-center justify-between">
              <div>
                <SectionLabel>Journey</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">Moving path</h3>
              </div>
              <MapPin className="text-cyan-600" />
            </div>

            <FounderJourney />
          </BentoCard>

          <BentoCard className="md:col-span-3">
            <div className="flex items-center justify-between">
              <div>
                <SectionLabel>Quick wins</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">Unlocked</h3>
              </div>
              <Award className="text-amber-500" />
            </div>

            <div className="mt-5 space-y-3">
              {founderBadges.slice(0, 3).map((badge, index) => {
                const Icon = badge.icon;
                return (
                  <motion.button
                    key={badge.title}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.08 }}
                    onClick={() =>
                      setModal({
                        type: "badge",
                        title: badge.title,
                        payload: badge,
                      })
                    }
                    className="flex w-full items-center gap-3 rounded-[1.4rem] bg-white/60 p-3 text-left"
                  >
                    <div className="grid h-10 w-10 place-items-center rounded-2xl bg-slate-950 text-white">
                      <Icon size={16} />
                    </div>
                    <div>
                      <p className="text-sm font-black">{badge.title}</p>
                      <p className="text-xs text-slate-500">{badge.detail}</p>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </BentoCard>

          <BentoCard className="md:col-span-8">
            <div className="flex items-start justify-between">
              <div>
                <SectionLabel>Agents</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">
                  Action handoff center
                </h3>
                <p className="mt-2 text-sm text-slate-500">
                  Full demo outputs for emails, calls, reports, resources, and
                  deck generation.
                </p>
              </div>
              <Zap className="text-violet-500" />
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {founderActions.map((action) => (
                <AgentTile
                  key={action.title}
                  action={action}
                  onClick={() =>
                    setModal({
                      type: action.type,
                      title: action.title,
                      action,
                    })
                  }
                />
              ))}
            </div>
          </BentoCard>

          <BentoCard className="md:col-span-4">
            <div className="flex items-center justify-between">
              <div>
                <SectionLabel>Recommended</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">Founder support</h3>
              </div>
              <Sparkles className="text-violet-500" />
            </div>

            <div className="mt-5 grid gap-3">
              {[
                "Prepare one-page partnership brief",
                "Ask QSTP for municipal intro",
                "Package pilot revenue and impact proof",
              ].map((item) => (
                <button
                  key={item}
                  onClick={() => setModal({ type: "report", title: item })}
                  className="flex items-center justify-between rounded-[1.4rem] bg-white/55 p-4 text-left text-sm font-black"
                >
                  {item}
                  <ChevronRight size={16} />
                </button>
              ))}
            </div>
          </BentoCard>
        </div>
      </div>

      <ActionModal modal={modal} setModal={setModal} />
    </DashboardShell>
  );
}

function ColoredTarget({ title, text, tone }) {
  const tones = {
    wellbeing: "from-rose-100 to-pink-50 text-rose-800 border-rose-200",
    growth: "from-cyan-100 to-sky-50 text-cyan-800 border-cyan-200",
    impact: "from-emerald-100 to-lime-50 text-emerald-800 border-emerald-200",
    support: "from-violet-100 to-indigo-50 text-violet-800 border-violet-200",
  };

  return (
    <motion.div
      whileHover={{ x: 4 }}
      className={cx(
        "rounded-[1.5rem] border bg-gradient-to-br p-4",
        tones[tone] || tones.wellbeing
      )}
    >
      <p className="text-xs font-black uppercase tracking-[0.2em] opacity-60">
        {title}
      </p>
      <p className="mt-1 text-sm font-black leading-6">{text}</p>
    </motion.div>
  );
}

function FounderJourney() {
  const steps = [
    ["Reset", HeartPulse, "done", "Breath and pressure lowered"],
    ["Reflect", Sparkles, "done", "Founder context captured"],
    ["Pilot", TrendingUp, "active", "Traction story forming"],
    ["Handoff", ShieldCheck, "next", "Support package ready"],
    ["Scale", Star, "future", "Next milestone unlocked"],
  ];

  return (
    <div className="mt-7 rounded-[1.6rem] bg-gradient-to-br from-white/70 via-violet-50 to-cyan-50 p-4">
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {steps.map(([label, Icon, state, copy], index) => (
          <React.Fragment key={label}>
            <motion.div
              animate={state === "active" ? { scale: [1, 1.08, 1] } : {}}
              transition={{ duration: 1.8, repeat: Infinity }}
              className={cx(
                "grid min-h-[116px] min-w-[112px] place-items-center rounded-[1.6rem] p-3 text-center text-xs font-black",
                state === "done" && "bg-emerald-100 text-emerald-700",
                state === "active" &&
                  "bg-gradient-to-br from-violet-600 to-fuchsia-500 text-white shadow-[0_20px_60px_rgba(124,58,237,.28)]",
                state === "next" && "bg-cyan-100 text-cyan-700",
                state === "future" && "bg-slate-100 text-slate-400"
              )}
            >
              <Icon size={20} />
              <span className="mt-2">{label}</span>
              <span className="mt-1 text-[10px] font-bold leading-4 opacity-70">
                {copy}
              </span>
            </motion.div>

            {index < steps.length - 1 && (
              <motion.div
                animate={{
                  opacity: [0.25, 1, 0.25],
                  scaleX: [0.85, 1, 0.85],
                }}
                transition={{ duration: 2, repeat: Infinity, delay: index * 0.15 }}
                className="h-1 min-w-10 flex-1 rounded-full bg-gradient-to-r from-rose-300 via-violet-300 to-cyan-300"
              />
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

function AgentTile({ action, onClick, dark = false }) {
  const Icon = action.icon || FileText;

  return (
    <button
      onClick={onClick}
      className={cx(
        "rounded-[1.5rem] p-4 text-left transition",
        dark
          ? "bg-white/8 text-white hover:bg-white/12"
          : "bg-white/60 text-slate-900 hover:bg-white"
      )}
    >
      <div
        className={cx(
          "mb-4 grid h-11 w-11 place-items-center rounded-2xl",
          dark ? "bg-white/12" : "bg-slate-950 text-white"
        )}
      >
        <Icon size={18} />
      </div>
      <p className="font-black">{action.title}</p>
      <p
        className={cx(
          "mt-2 text-xs leading-5",
          dark ? "text-white/45" : "text-slate-500"
        )}
      >
        {action.desc || action.why}
      </p>
      <p
        className={cx(
          "mt-3 text-xs font-black",
          dark ? "text-cyan-200" : "text-violet-600"
        )}
      >
        {action.priority || "Medium"} priority
      </p>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* QSTP Dashboard                                                             */
/* -------------------------------------------------------------------------- */

export function QSTPDashboard({ pulse = mockAIResult, onNavigate, onSelectStartup }) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState("overview");
  const [sector, setSector] = useState("All");
  const [kpiType, setKpiType] = useState("Overall");
  const [modal, setModal] = useState(null);

  const filtered = useMemo(() => {
    return startups.filter((startup) => {
      const matchesQuery = `${startup.name} ${startup.sector} ${startup.stage} ${startup.status}`
        .toLowerCase()
        .includes(query.toLowerCase());
      const matchesSector = sector === "All" || startup.sector === sector;
      return matchesQuery && matchesSector;
    });
  }, [query, sector]);

  const [viewLabel, ViewIcon] = qstpViews[view] || qstpViews.overview;

  return (
    <DashboardShell
      mode="qstp"
      onNavigate={onNavigate}
      qstpView={view}
      setQstpView={setView}
      selectedSector={sector}
      setSelectedSector={setSector}
      selectedKpi={kpiType}
      setSelectedKpi={setKpiType}
      startupQuery={query}
      setStartupQuery={setQuery}
      onSelectStartup={onSelectStartup}
    >
      <div className="mx-auto max-w-7xl p-4 text-white md:p-8">
        <TopBar
          title="QSTP Portal"
          subtitle="KPI intelligence, startup triage, actions, and portfolio analytics."
          dark
          onNavigate={onNavigate}
          action={
            <button className="rounded-full bg-white/10 px-4 py-3 text-sm font-black">
              300-startup ready
            </button>
          }
        />

        <div className="mt-5 grid gap-5 md:grid-cols-12">
          <BentoCard
            dark
            className="min-h-[240px] bg-gradient-to-br from-white/[0.11] via-cyan-300/[0.06] to-violet-400/[0.08] md:col-span-12"
          >
            <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
              <div>
                <div className="flex items-center gap-3">
                  <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10">
                    <ViewIcon size={22} />
                  </div>
                  <div>
                    <SectionLabel dark>Active view</SectionLabel>
                    <h2 className="mt-1 text-3xl font-black">{viewLabel}</h2>
                  </div>
                </div>

                <p className="mt-5 max-w-3xl text-sm leading-6 text-white/55">
                  Monitor the full incubated portfolio through weekly founder
                  voice sessions, structured KPI fields, impact mapping,
                  wellbeing triage, and action agents.
                </p>
              </div>

              <PulseLogo size="lg" />
            </div>
          </BentoCard>

          <BentoCard dark className="md:col-span-12">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
              <PortfolioMetric label="Startups" value={portfolio?.total_startups || 300} />
              <PortfolioMetric label="Checked in" value={`${portfolio?.completion_rate || 73}%`} />
              <PortfolioMetric label="Need support" value={portfolio?.support_needed || 42} />
              <PortfolioMetric label="Jobs created" value={portfolio?.jobs_created || 184} />
              <PortfolioMetric label="QNV2030" value={`${portfolio?.qnv_alignment || 86}%`} />
              <PortfolioMetric label="KPI type" value={kpiType} small />
            </div>
          </BentoCard>

          <BentoCard dark className="md:col-span-7">
            <div className="flex items-center justify-between">
              <div>
                <SectionLabel dark>Startup grid</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">KPI triage</h3>
              </div>
              <Layers className="text-violet-300" />
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {filtered.map((startup) => (
                <button
                  key={startup.id}
                  onClick={() => onSelectStartup(startup.id)}
                  className="rounded-[1.6rem] bg-white/8 p-4 text-left transition hover:bg-white/12"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-black">{startup.name}</p>
                      <p className="mt-1 text-xs text-white/45">
                        {startup.sector} • {startup.stage}
                      </p>
                    </div>
                    <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-black">
                      {startup.status}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Pill label="Health" value={startup.health || 82} dark />
                    <Pill label="Momentum" value={startup.momentum || 78} dark />
                    <Pill label="Risk" value={startup.risk || 34} dark />
                    <Pill label="Impact" value={startup.impact || 88} dark />
                  </div>

                  <p className="mt-4 text-sm text-white/55">
                    Need: {startup.need || "Structured support routing"}
                  </p>
                </button>
              ))}
            </div>
          </BentoCard>

          <BentoCard dark className="md:col-span-5">
            <div className="flex items-center justify-between">
              <div>
                <SectionLabel dark>Advanced data</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">Download-ready table</h3>
              </div>
              <Download className="text-cyan-300" />
            </div>

            <p className="mt-3 text-sm leading-6 text-white/50">
              Demo table can represent overall, per-startup, per-sector, or
              KPI-type exports.
            </p>

            <div className="mt-5 space-y-3">
              {[
                "Download overall portfolio CSV",
                `Download ${sector} sector report`,
                `Download ${kpiType} KPI table`,
                "Download selected startup packet",
              ].map((item) => (
                <button
                  key={item}
                  onClick={() => setModal({ type: "table", title: item })}
                  className="flex w-full items-center justify-between rounded-[1.4rem] bg-white/8 p-4 text-left text-sm font-black transition hover:bg-white/12"
                >
                  {item}
                  <Download size={16} />
                </button>
              ))}
            </div>
          </BentoCard>

          <BentoCard dark className="md:col-span-12">
            <div className="flex items-center justify-between">
              <div>
                <SectionLabel dark>Portfolio KPI table</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">Structured data layer</h3>
              </div>
              <FileSpreadsheet className="text-emerald-300" />
            </div>

            <KpiTable rows={richStartupRows} />
          </BentoCard>

          <BentoCard dark className="md:col-span-8">
            <div className="flex items-center justify-between">
              <div>
                <SectionLabel dark>Sector intelligence</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">Impact sectors</h3>
              </div>
              <PieChart className="text-cyan-300" />
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-3">
              {[
                ["Water / Climate", "BD intros", 88, "Pilot conversion window"],
                ["HealthTech", "Regulatory route", 81, "Compliance support"],
                ["Energy", "Grant support", 74, "Partner discovery"],
              ].map(([sectorName, need, impact, alert]) => (
                <button
                  key={sectorName}
                  onClick={() =>
                    setModal({ type: "report", title: `${sectorName} Sector Brief` })
                  }
                  className="rounded-[1.6rem] bg-white/8 p-4 text-left transition hover:bg-white/12"
                >
                  <p className="font-black">{sectorName}</p>
                  <p className="mt-2 text-sm text-white/55">Top need: {need}</p>
                  <p className="mt-1 text-xs text-white/35">{alert}</p>
                  <div className="mt-4">
                    <Pill label="Impact" value={impact} dark />
                  </div>
                </button>
              ))}
            </div>
          </BentoCard>

          <BentoCard dark className="md:col-span-4">
            <div className="flex items-center justify-between">
              <div>
                <SectionLabel dark>Alerts</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">Priority signals</h3>
              </div>
              <Bell className="text-amber-300" />
            </div>

            <div className="mt-5 space-y-3">
              {(pulse?.insights || [
                {
                  title: "Pilot conversion opportunity",
                  summary:
                    "AquaSense AI needs a BD intro while momentum is fresh.",
                },
                {
                  title: "Founder pressure signal",
                  summary:
                    "Founder shows progress but needs operational focus support.",
                },
                {
                  title: "Impact story ready",
                  summary:
                    "Water monitoring outcomes can be converted into QNV2030 impact proof.",
                },
              ])
                .slice(0, 4)
                .map((insight) => (
                  <button
                    key={insight.title}
                    onClick={() =>
                      setModal({ type: "report", title: insight.title })
                    }
                    className="w-full rounded-[1.5rem] bg-white/8 p-4 text-left transition hover:bg-white/12"
                  >
                    <p className="font-black">{insight.title}</p>
                    <p className="mt-1 text-sm leading-6 text-white/55">
                      {insight.summary}
                    </p>
                  </button>
                ))}
            </div>
          </BentoCard>

          <BentoCard dark className="md:col-span-12">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <SectionLabel dark>Agents</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">QSTP action center</h3>
                <p className="mt-2 text-sm text-white/45">
                  Demo-ready actions with strong fallback outputs: email,
                  booking, report, resource packet, and deck outline.
                </p>
              </div>
              <Zap className="text-amber-300" />
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {qstpActions.map((action) => (
                <AgentTile
                  key={action.title}
                  action={action}
                  dark
                  onClick={() =>
                    setModal({
                      type: action.type,
                      title: action.title,
                      action,
                    })
                  }
                />
              ))}
            </div>
          </BentoCard>
        </div>
      </div>

      <ActionModal modal={modal} setModal={setModal} dark />
    </DashboardShell>
  );
}

function PortfolioMetric({ label, value, small = false }) {
  return (
    <div className="rounded-[1.5rem] bg-white/8 p-4">
      <p className="text-[11px] font-black uppercase tracking-[0.2em] text-white/35">
        {label}
      </p>
      <p className={cx("mt-2 font-black", small ? "text-lg" : "text-3xl")}>
        {value}
      </p>
    </div>
  );
}

function KpiTable({ rows }) {
  return (
    <div className="mt-5 overflow-x-auto rounded-[1.5rem] border border-white/10">
      <table className="w-full min-w-[980px] text-left text-sm">
        <thead className="bg-white/10 text-xs uppercase tracking-[0.18em] text-white/45">
          <tr>
            {[
              "Startup",
              "Sector",
              "Stage",
              "Revenue",
              "MRR",
              "Pilots",
              "POC",
              "Jobs",
              "Runway",
              "QNV",
              "Wellbeing",
              "Risk",
              "Need",
            ].map((h) => (
              <th key={h} className="px-4 py-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.startup} className="border-t border-white/10">
              {Object.values(row).map((value, i) => (
                <td key={`${row.startup}-${i}`} className="px-4 py-3 text-white/70">
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Startup Detail                                                             */
/* -------------------------------------------------------------------------- */

export function StartupDetail({ startup = startups[0], pulse = mockAIResult, onNavigate }) {
  const [modal, setModal] = useState(null);

  const groups = [
    {
      title: "Financial KPIs",
      icon: Briefcase,
      data: {
        MRR: "$5k",
        Revenue: "+$40k",
        Runway: "7 mo",
        Funding: "Pre-seed",
        Subsidy: "Pending",
      },
    },
    {
      title: "Traction KPIs",
      icon: TrendingUp,
      data: {
        "POCs signed": 2,
        Converted: 1,
        Users: "Pilot",
        Partners: "Municipal",
        Pipeline: "Active",
      },
    },
    {
      title: "Impact KPIs",
      icon: Sparkles,
      data: {
        Water: "20k L",
        Social: 72,
        Economic: 66,
        Environmental: 84,
        QNV: 88,
      },
    },
    {
      title: "Program KPIs",
      icon: Users,
      data: {
        Streak: "3 weeks",
        Mentorship: "5h",
        Requests: 1,
        Docs: "2 ready",
        Engagement: 94,
      },
    },
  ];

  return (
    <DashboardShell mode="qstp" onNavigate={onNavigate}>
      <div className="mx-auto max-w-7xl p-4 text-white md:p-8">
        <button
          onClick={() => onNavigate("qstp")}
          className="mb-4 rounded-full bg-white/10 px-4 py-2 text-sm font-black"
        >
          ← Back to QSTP
        </button>

        <BentoCard dark className="bg-gradient-to-br from-slate-900 via-slate-900 to-teal-950">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-white/50">
                {startup.sector} • {startup.stage}
              </p>
              <h1 className="mt-2 text-4xl font-black tracking-tight md:text-6xl">
                {startup.name}
              </h1>
              <p className="mt-3 text-white/55">
                Founder: {startup.founder || demoStartup.founder || "Founder"} • Qatar
              </p>

              <div className="mt-6 flex flex-wrap gap-2">
                <Pill label="Health" value={startup.health || 82} dark />
                <Pill label="Momentum" value={startup.momentum || 78} dark />
                <Pill label="Risk" value={startup.risk || 34} dark />
                <Pill label="Impact" value={startup.impact || 88} dark />
                <Pill
                  label="Urgency"
                  value={pulse?.derived_scores?.support_urgency_score || 76}
                  dark
                />
              </div>
            </div>

            <PulseLogo size="lg" />
          </div>
        </BentoCard>

        <div className="mt-5 grid gap-5 md:grid-cols-12">
          <BentoCard dark className="md:col-span-7">
            <SectionLabel dark>Insights</SectionLabel>
            <h3 className="mt-2 text-2xl font-black">Startup intelligence</h3>

            <div className="mt-5 grid gap-3">
              {(pulse?.insights || [
                {
                  title: "Pilot momentum",
                  summary:
                    "Startup has enough traction to package a stronger POC conversion story.",
                },
                {
                  title: "Support need",
                  summary:
                    "BD and partner introductions are the most useful next handoff.",
                },
                {
                  title: "Impact angle",
                  summary:
                    "Water and climate proof points should be structured for QNV2030 impact reporting.",
                },
              ])
                .slice(0, 4)
                .map((insight) => (
                  <div key={insight.title} className="rounded-[1.5rem] bg-white/8 p-4">
                    <p className="font-black">{insight.title}</p>
                    <p className="mt-1 text-sm leading-6 text-white/55">
                      {insight.summary}
                    </p>
                  </div>
                ))}
            </div>
          </BentoCard>

          <BentoCard dark className="md:col-span-5">
            <SectionLabel dark>Founder signal</SectionLabel>
            <h3 className="mt-2 text-2xl font-black">
              {pulse?.mental?.mood || "Focused with pressure"}
            </h3>
            <p className="mt-3 text-sm leading-6 text-white/55">
              {pulse?.mental?.qstp_summary ||
                "Founder has useful momentum, but QSTP should reduce operational load with targeted support."}
            </p>

            <div className="mt-6">
              <EnergyLines
                dark
                values={[
                  pulse?.mental?.energy_score || 78,
                  pulse?.mental?.stress_score || 44,
                  pulse?.mental?.confidence_score || 84,
                ]}
              />
            </div>
          </BentoCard>

          {groups.map((group) => (
            <KpiGroup key={group.title} {...group} />
          ))}

          <BentoCard dark className="md:col-span-12">
            <SectionLabel dark>Startup KPI table</SectionLabel>
            <h3 className="mt-2 text-2xl font-black">Download-ready startup data</h3>
            <KpiTable
              rows={richStartupRows
                .filter(
                  (r) => r.startup === startup.name || startup.name === "AquaSense AI"
                )
                .slice(0, 1)}
            />
          </BentoCard>

          <BentoCard dark className="md:col-span-12">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <SectionLabel dark>Actions</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">Startup decision actions</h3>
                <p className="mt-2 text-sm text-white/45">
                  Create reviewable emails, calls, reports, resource packets,
                  and deck outlines.
                </p>
              </div>
              <Zap className="text-amber-300" />
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {qstpActions.map((action) => (
                <AgentTile
                  key={action.title}
                  action={action}
                  dark
                  onClick={() =>
                    setModal({
                      type: action.type,
                      title: action.title,
                      action,
                    })
                  }
                />
              ))}
            </div>
          </BentoCard>
        </div>
      </div>

      <ActionModal modal={modal} setModal={setModal} dark />
    </DashboardShell>
  );
}

function KpiGroup({ title, icon: Icon, data }) {
  return (
    <BentoCard dark className="md:col-span-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-black">{title}</h3>
        <Icon size={18} className="text-white/45" />
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {Object.entries(data).map(([key, value]) => (
          <Pill key={key} label={key} value={value} dark />
        ))}
      </div>
    </BentoCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Action Modal                                                               */
/* -------------------------------------------------------------------------- */

function fallbackFor(type, title) {
  if (type === "email") {
    return {
      send_to: "bd-support@qstp.qa",
      cc: "incubation@qstp.qa",
      subject: `${title} — AquaSense AI`,
      body:
        "Hi QSTP Team,\n\nFollowing this week’s Pulse session, AquaSense AI is requesting targeted support with a BD introduction and pilot conversion path.\n\nFounder context:\n- Startup: AquaSense AI\n- Sector: Water / Climate\n- Stage: Pilot Validation\n- Location: Qatar\n- Current support need: municipal stakeholder intro + partner brief review\n\nKPI signal:\n- 2 active paid pilots\n- $40k pilot revenue signal\n- $5k MRR baseline\n- 1 POC conversion opportunity\n- 7 months runway\n\nImpact signal:\n- Water/climate alignment\n- 20,000 liters monitored\n- Environmental impact narrative is ready for QNV2030 reporting\n\nRecommended next step:\nPlease schedule a short BD support call this week and review the attached one-page partnership brief.\n\nBest,\nPulse",
      attachments_needed: [
        "One-page partnership brief",
        "Weekly KPI snapshot",
        "Impact summary",
        "Pilot conversion notes",
      ],
      reason:
        "Generated from founder Pulse session, support routing, and QSTP portfolio triage.",
    };
  }

  if (type === "booking") {
    return {
      meeting_type: "BD Support Call",
      department: "Business Development",
      duration: "25 min",
      recommended_window: "This week, morning Doha time",
      agenda: [
        "Founder pulse and current pressure points",
        "Pilot progress and revenue signal review",
        "Municipal stakeholder intro map",
        "Partnership brief feedback",
        "Next support owner and follow-up date",
      ],
      recommended_attendees: [
        "Founder",
        "QSTP BD Lead",
        "Incubation Manager",
        "Sector mentor",
      ],
      preparation: [
        "Founder uploads one-page partnership brief",
        "QSTP reviews KPI snapshot",
        "BD lead confirms intro target",
      ],
    };
  }

  if (type === "deck") {
    return {
      title,
      summary:
        "Deck agent prepared a founder-ready investor/product deck outline from the latest Pulse session, startup KPIs, and QNV2030 impact signals.",
      format: "10-slide demo deck",
      audience_options: ["Investor focused", "Product focused", "QSTP internal pilot"],
      slides: [
        {
          title: "Founder Story",
          content:
            "Why AquaSense AI exists, the founder insight, and the urgency around water intelligence.",
        },
        {
          title: "Problem",
          content:
            "Water quality monitoring is fragmented, slow, and hard to operationalize across municipalities.",
        },
        {
          title: "Solution",
          content:
            "AI-powered water intelligence layer for real-time monitoring, risk detection, and decision support.",
        },
        {
          title: "Market",
          content:
            "Municipal, industrial, and climate-resilience water infrastructure buyers across GCC and emerging markets.",
        },
        {
          title: "Product",
          content:
            "Sensor + AI dashboard + alerting workflow + reporting layer for compliance and impact teams.",
        },
        {
          title: "Traction",
          content:
            "2 paid pilots, $40k revenue signal, $5k MRR baseline, 1 POC conversion opportunity.",
        },
        {
          title: "Impact",
          content:
            "20,000 liters monitored, environmental resilience, QNV2030 water/climate alignment.",
        },
        {
          title: "Business Model",
          content:
            "Pilot setup fee, recurring monitoring subscription, enterprise reporting package.",
        },
        {
          title: "QSTP Support Needed",
          content:
            "BD introductions, municipal stakeholder routing, pilot conversion support, sector mentor.",
        },
        {
          title: "Ask",
          content:
            "Secure one municipal intro, finalize partner brief, and convert pilot into longer commercial agreement.",
        },
      ],
    };
  }

  if (type === "table") {
    return {
      title,
      summary:
        "Prepared a download-ready KPI table for QSTP review. This supports overall, per-sector, per-startup, and KPI-type reporting.",
      rows: richStartupRows,
    };
  }

  if (type === "badge") {
    return {
      title,
      detail:
        "This badge marks a founder progress moment that makes the session feel rewarding while still producing structured QSTP data.",
      next_unlock: "Complete one support action to unlock the next badge.",
    };
  }

  return {
    title,
    summary:
      "High momentum week with paid pilot progress, support need clarity, and strong QNV2030 impact alignment.",
    sections: {
      founder:
        "Founder is focused and progressing, but needs the next step to feel lighter and more guided.",
      growth:
        "Two paid pilots and a $40k revenue signal create a strong base for pilot conversion support.",
      impact:
        "Water and climate outcomes are ready to be structured into QNV2030 impact reporting.",
      support:
        "Recommended action is a BD support call with partnership brief review and municipal intro mapping.",
    },
    bullets: [
      "Revenue signal: $40k pilot revenue",
      "MRR baseline: $5k",
      "POCs: 2 active pilots, 1 conversion opportunity",
      "Impact: water/climate alignment and measurable outcomes",
      "Founder need: focused BD support and partner routing",
    ],
  };
}

function ActionModal({ modal, setModal, dark = false }) {
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showJson, setShowJson] = useState(false);

  useEffect(() => {
    async function run() {
      if (!modal) return;

      setLoading(true);
      setPayload(null);
      setShowJson(false);

      try {
        let response;

        if (modal.type === "email") response = await generateEmailDraft({ title: modal.title });
        else if (modal.type === "booking") response = await generateBooking({ title: modal.title });
        else if (modal.type === "resource") response = await sendResource({ title: modal.title });
        else if (modal.type === "deck") response = fallbackFor("deck", modal.title);
        else if (modal.type === "badge") response = modal.payload || fallbackFor("badge", modal.title);
        else if (modal.type === "table") response = fallbackFor("table", modal.title);
        else response = await generateReport({ title: modal.title });

        const enriched =
          response && Object.keys(response).length > 2
            ? response
            : fallbackFor(modal.type, modal.title);

        setPayload(enriched);
      } catch (error) {
        setPayload(fallbackFor(modal.type, modal.title));
      } finally {
        setLoading(false);
      }
    }

    run();
  }, [modal]);

  if (!modal) return null;

  return (
    <div className="fixed inset-0 z-[80] grid place-items-center bg-black/45 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className={cx(
          "max-h-[86vh] w-full max-w-4xl overflow-auto rounded-[2rem] p-6",
          dark ? `${darkCard} text-white` : `${softCard} text-slate-900`
        )}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <SectionLabel dark={dark}>Agent preview</SectionLabel>
            <h3 className="mt-1 text-2xl font-black">{modal.title}</h3>
          </div>

          <button
            onClick={() => setModal(null)}
            className={cx(
              "grid h-10 w-10 place-items-center rounded-full",
              dark ? "bg-white/10" : "bg-white/70"
            )}
          >
            <X size={18} />
          </button>
        </div>

        {loading ? (
          <div
            className={cx(
              "mt-6 rounded-[1.5rem] p-5",
              dark ? "bg-white/8" : "bg-white/60"
            )}
          >
            <p className="font-black">Preparing agent output...</p>
            <p
              className={cx(
                "mt-1 text-sm",
                dark ? "text-white/45" : "text-slate-500"
              )}
            >
              Pulse is formatting this into a reviewable workflow.
            </p>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {payload?.send_to ? (
              <EmailPreview payload={payload} dark={dark} />
            ) : payload?.agenda ? (
              <BookingPreview payload={payload} dark={dark} />
            ) : payload?.slides ? (
              <DeckPreview payload={payload} dark={dark} />
            ) : payload?.rows ? (
              <TablePreview payload={payload} dark={dark} />
            ) : payload?.detail ? (
              <BadgePreview payload={payload} dark={dark} />
            ) : (
              <ReportPreview payload={payload} dark={dark} />
            )}

            <div className="flex flex-wrap gap-3">
              <button className="inline-flex items-center gap-2 rounded-full bg-slate-950 px-4 py-3 text-sm font-black text-white">
                <Copy size={16} />
                Copy
              </button>

              <button className="inline-flex items-center gap-2 rounded-full bg-violet-600 px-4 py-3 text-sm font-black text-white">
                <Send size={16} />
                Mark sent
              </button>

              <button
                onClick={() => setShowJson((v) => !v)}
                className={cx(
                  "rounded-full px-4 py-3 text-sm font-black",
                  dark ? "bg-white/10 text-white" : "bg-white/70 text-slate-700"
                )}
              >
                {showJson ? "Hide" : "Show"} API payload
              </button>
            </div>

            {showJson && (
              <pre
                className={cx(
                  "whitespace-pre-wrap rounded-[1.5rem] p-4 text-xs",
                  dark ? "bg-white/8" : "bg-white/60"
                )}
              >
                {JSON.stringify(payload, null, 2)}
              </pre>
            )}
          </div>
        )}
      </motion.div>
    </div>
  );
}

function EmailPreview({ payload, dark }) {
  return (
    <div className={cx("rounded-[1.5rem] p-4", dark ? "bg-white/8" : "bg-white/60")}>
      <SectionLabel dark={dark}>Email draft</SectionLabel>
      <p className="mt-3 text-sm">
        <b>To:</b> {payload.send_to}
      </p>
      {payload.cc && (
        <p className="text-sm">
          <b>CC:</b> {payload.cc}
        </p>
      )}
      <p className="text-sm">
        <b>Subject:</b> {payload.subject}
      </p>

      <div className="mt-4 whitespace-pre-wrap rounded-2xl bg-black/10 p-4 text-sm leading-6">
        {payload.body}
      </div>

      <p className={cx("mt-3 text-xs", dark ? "text-white/45" : "text-slate-500")}>
        Attachments: {payload.attachments_needed?.join(", ") || "Pulse snapshot"}
      </p>

      {payload.reason && (
        <p className={cx("mt-2 text-xs", dark ? "text-white/35" : "text-slate-500")}>
          Reason: {payload.reason}
        </p>
      )}
    </div>
  );
}

function BookingPreview({ payload, dark }) {
  return (
    <div className={cx("rounded-[1.5rem] p-4", dark ? "bg-white/8" : "bg-white/60")}>
      <SectionLabel dark={dark}>Booking recommendation</SectionLabel>
      <h4 className="mt-2 text-xl font-black">{payload.meeting_type}</h4>
      <p className={cx("mt-1 text-sm", dark ? "text-white/55" : "text-slate-500")}>
        {payload.department} • {payload.duration}
      </p>

      {payload.recommended_window && (
        <p className={cx("mt-1 text-sm", dark ? "text-white/45" : "text-slate-500")}>
          Recommended window: {payload.recommended_window}
        </p>
      )}

      <div className="mt-4 grid gap-2">
        {payload.agenda?.map((item) => (
          <div key={item} className="rounded-2xl bg-black/10 p-3 text-sm font-bold">
            {item}
          </div>
        ))}
      </div>

      {payload.recommended_attendees && (
        <div className="mt-4 flex flex-wrap gap-2">
          {payload.recommended_attendees.map((person) => (
            <Pill key={person} label={person} dark={dark} />
          ))}
        </div>
      )}
    </div>
  );
}

function DeckPreview({ payload, dark }) {
  return (
    <div className={cx("rounded-[1.5rem] p-4", dark ? "bg-white/8" : "bg-white/60")}>
      <SectionLabel dark={dark}>Deck agent</SectionLabel>
      <h4 className="mt-2 text-xl font-black">{payload.title}</h4>
      <p className={cx("mt-2 text-sm leading-6", dark ? "text-white/55" : "text-slate-500")}>
        {payload.summary}
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {(payload.audience_options || []).map((option) => (
          <Pill key={option} label={option} dark={dark} />
        ))}
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {payload.slides?.map((slide, index) => (
          <div key={slide.title || slide} className="rounded-2xl bg-black/10 p-3">
            <p className={cx("text-xs font-black", dark ? "text-white/35" : "text-slate-400")}>
              Slide {index + 1}
            </p>
            <p className="mt-1 text-sm font-black">{slide.title || slide}</p>
            {slide.content && (
              <p className={cx("mt-1 text-xs leading-5", dark ? "text-white/45" : "text-slate-500")}>
                {slide.content}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function TablePreview({ payload, dark }) {
  return (
    <div className={cx("rounded-[1.5rem] p-4", dark ? "bg-white/8" : "bg-white/60")}>
      <SectionLabel dark={dark}>Download table</SectionLabel>
      <h4 className="mt-2 text-xl font-black">{payload.title}</h4>
      <p className={cx("mt-2 text-sm", dark ? "text-white/55" : "text-slate-500")}>
        {payload.summary}
      </p>
      <KpiTable rows={payload.rows || richStartupRows} />
    </div>
  );
}

function BadgePreview({ payload, dark }) {
  const Icon = payload.icon || Award;

  return (
    <div className={cx("rounded-[1.5rem] p-4", dark ? "bg-white/8" : "bg-white/60")}>
      <SectionLabel dark={dark}>Badge unlocked</SectionLabel>
      <div className="mt-3 flex items-center gap-4">
        <div className="grid h-14 w-14 place-items-center rounded-2xl bg-slate-950 text-white">
          <Icon size={22} />
        </div>
        <div>
          <h4 className="text-xl font-black">{payload.title}</h4>
          <p className={cx("mt-1 text-sm leading-6", dark ? "text-white/55" : "text-slate-500")}>
            {payload.detail}
          </p>
        </div>
      </div>
      {payload.next_unlock && (
        <p className={cx("mt-4 text-sm", dark ? "text-white/45" : "text-slate-500")}>
          Next unlock: {payload.next_unlock}
        </p>
      )}
    </div>
  );
}

function ReportPreview({ payload, dark }) {
  return (
    <div className={cx("rounded-[1.5rem] p-4", dark ? "bg-white/8" : "bg-white/60")}>
      <SectionLabel dark={dark}>Generated document</SectionLabel>
      <h4 className="mt-2 text-xl font-black">{payload?.title || "Prepared output"}</h4>
      <p className={cx("mt-2 text-sm leading-6", dark ? "text-white/55" : "text-slate-500")}>
        {payload?.summary || payload?.message || "Ready for review."}
      </p>

      {payload?.sections && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {Object.entries(payload.sections).map(([key, value]) => (
            <div key={key} className="rounded-2xl bg-black/10 p-3">
              <p className="text-xs font-black uppercase tracking-[0.18em] opacity-50">
                {key}
              </p>
              <p className="mt-1 text-sm leading-6">{value}</p>
            </div>
          ))}
        </div>
      )}

      {payload?.bullets && (
        <div className="mt-4 grid gap-2">
          {payload.bullets.map((item) => (
            <div key={item} className="rounded-2xl bg-black/10 p-3 text-sm font-bold">
              {item}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}