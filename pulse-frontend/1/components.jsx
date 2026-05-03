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
  Copy,
  FileText,
  HeartPulse,
  Home,
  Layers,
  Mail,
  MapPin,
  Mic,
  Moon,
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
/* Shared UI                                                                   */
/* -------------------------------------------------------------------------- */

const softCard =
  "border border-white/70 bg-white/60 shadow-[0_24px_90px_rgba(15,23,42,0.08)] backdrop-blur-2xl";
const darkCard =
  "border border-white/10 bg-white/[0.075] shadow-[0_24px_90px_rgba(0,0,0,0.28)] backdrop-blur-2xl";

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

          <div className={cx("h-3 overflow-hidden rounded-full", dark ? "bg-white/10" : "bg-slate-200/70")}>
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

function DashboardShell({ children, mode = "founder", onNavigate }) {
  const dark = mode === "qstp";

  const nav = [
    ["session", Mic, "Session"],
    ["founder", Home, "Founder"],
    ["qstp", Activity, "QSTP"],
  ];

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
          "fixed left-4 top-4 z-40 hidden h-[calc(100vh-2rem)] w-64 rounded-[2rem] p-5 md:block",
          dark ? `${darkCard} text-white` : `${softCard} text-slate-900`
        )}
      >
        <div className="flex items-center gap-3">
          <PulseLogo size="sm" />
          <div>
            <h2 className="text-xl font-black">Pulse</h2>
            <p className={cx("text-xs", dark ? "text-white/40" : "text-slate-500")}>
              QSTP founder intelligence
            </p>
          </div>
        </div>

        <div className="mt-10 space-y-2">
          {nav.map(([screen, Icon, label]) => (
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

        <div className={cx("absolute bottom-5 left-5 right-5 rounded-[1.5rem] p-4", dark ? "bg-white/8" : "bg-white/55")}>
          <p className="text-sm font-black">Demo ready</p>
          <p className={cx("mt-1 text-xs leading-5", dark ? "text-white/40" : "text-slate-500")}>
            Badges, agents, deck actions, KPI triage, and founder handoffs.
          </p>
        </div>
      </aside>

      <main className="pb-24 md:pl-72 md:pb-0">{children}</main>
      <MobileNav onNavigate={onNavigate} />
    </section>
  );
}

function TopBar({ title, subtitle, dark = false, onNavigate, action }) {
  return (
    <header className={cx("rounded-[2rem] p-4 md:p-5", dark ? `${darkCard} text-white` : `${softCard} text-slate-900`)}>
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className={cx("text-sm font-semibold", dark ? "text-white/45" : "text-slate-500")}>
            {subtitle}
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight md:text-5xl">{title}</h1>
        </div>

        <div className="flex items-center gap-2">
          {action}
          <button className={cx("grid h-11 w-11 place-items-center rounded-full", dark ? "bg-white/10" : "bg-white/70")}>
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
/* Founder Dashboard                                                           */
/* -------------------------------------------------------------------------- */

const founderViews = {
  wellbeing: {
    label: "Wellbeing",
    title: "Founder wellbeing",
    icon: HeartPulse,
    summary: "Mental clarity, pressure level, calm recovery, and founder confidence.",
  },
  journey: {
    label: "Journey",
    title: "Startup journey",
    icon: MapPin,
    summary: "Where the founder is now, what changed this week, and what unlocks next.",
  },
  traction: {
    label: "Traction",
    title: "Growth signals",
    icon: TrendingUp,
    summary: "Revenue, pilots, users, partner movement, and progress confidence.",
  },
  support: {
    label: "Support",
    title: "Next-step support",
    icon: ShieldCheck,
    summary: "Best QSTP handoff path, draftable actions, and founder support requests.",
  },
};

const founderBadges = [
  { title: "Reset Started", detail: "Founder completed a calm opening.", icon: HeartPulse, tone: "rose" },
  { title: "Clarity Point", detail: "One clear priority was surfaced.", icon: Sparkles, tone: "violet" },
  { title: "Momentum Logged", detail: "Progress converted into a support-ready signal.", icon: TrendingUp, tone: "cyan" },
  { title: "Support Ready", detail: "A next-step handoff can be created.", icon: ShieldCheck, tone: "emerald" },
];

const founderActions = [
  {
    title: "Draft QSTP support email",
    type: "email",
    priority: "High",
    desc: "Warm founder-ready email to the right support contact.",
    icon: Mail,
  },
  {
    title: "Book BD support call",
    type: "booking",
    priority: "High",
    desc: "25-minute call with agenda and recommended attendees.",
    icon: Calendar,
  },
  {
    title: "Generate weekly founder brief",
    type: "report",
    priority: "Medium",
    desc: "Clean PDF-style content for founder and QSTP review.",
    icon: FileText,
  },
  {
    title: "Create investor deck outline",
    type: "deck",
    priority: "Medium",
    desc: "Slides from Pulse insights, traction, and support needs.",
    icon: BookOpen,
  },
];

export function FounderDashboard({ pulse = mockAIResult, onNavigate }) {
  const [view, setView] = useState("wellbeing");
  const [modal, setModal] = useState(null);

  const active = founderViews[view];
  const ActiveIcon = active.icon;

  return (
    <DashboardShell mode="founder" onNavigate={onNavigate}>
      <div className="mx-auto max-w-7xl p-4 md:p-8">
        <TopBar
          title="Founder Dashboard"
          subtitle="Calm, clarity, journey, and next-step support."
          onNavigate={onNavigate}
          action={
            <button className="rounded-full bg-white/70 px-4 py-3 text-sm font-black text-slate-700">
              Doha, Qatar
            </button>
          }
        />

        <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
          {Object.entries(founderViews).map(([key, item]) => {
            const Icon = item.icon;
            return (
              <button
                key={key}
                onClick={() => setView(key)}
                className={cx(
                  "flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-black transition",
                  view === key ? "bg-slate-950 text-white" : "bg-white/60 text-slate-600 hover:bg-white"
                )}
              >
                <Icon size={15} />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-12">
          <BentoCard className="min-h-[330px] bg-gradient-to-br from-rose-100/95 via-violet-100/85 to-cyan-100/90 md:col-span-7">
            <motion.div
              animate={{ y: [0, -10, 0], rotate: [0, 2, -2, 0] }}
              transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
              className="absolute right-7 top-7"
            >
              <PulseLogo size="lg" />
            </motion.div>

            <SectionLabel>Founder state</SectionLabel>

            <h2 className="mt-5 max-w-2xl text-4xl font-black tracking-tight md:text-6xl">
              Good morning, {demoStartup.founder || "Founder"}.
            </h2>

            <p className="mt-5 max-w-xl text-sm leading-6 text-slate-600">
              Pulse transformed your session into a calm founder view: emotional signals,
              progress, badges, next steps, and QSTP-ready handoffs.
            </p>

            <div className="mt-7 flex flex-wrap gap-2">
              <Pill label="Mood" value={pulse?.mental?.mood || "Focused"} tone="rose" />
              <Pill label="Energy" value={pulse?.mental?.energy_score || 78} tone="cyan" />
              <Pill label="Confidence" value={pulse?.mental?.confidence_score || 84} tone="violet" />
              <Pill label="Next help" value="BD intro" tone="emerald" />
            </div>
          </BentoCard>

          <BentoCard className="md:col-span-5" onClick={() => setModal({ type: "wellbeing", title: "Mental Pulse Details" })}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <SectionLabel>Mental pulse</SectionLabel>
                <h3 className="mt-3 text-2xl font-black">
                  {pulse?.mental?.mood || "Clear but carrying pressure"}
                </h3>
              </div>
              <HeartPulse className="text-rose-500" />
            </div>

            <p className="mt-4 text-sm leading-6 text-slate-600">
              {pulse?.mental?.founder_summary ||
                "Founder is showing useful momentum but needs focused support to reduce pressure and protect energy."}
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
                <SectionLabel>Selected view</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">{active.title}</h3>
              </div>
              <ActiveIcon className="text-violet-500" />
            </div>

            <p className="mt-4 text-sm leading-6 text-slate-600">{active.summary}</p>

            <div className="mt-5 rounded-[1.5rem] bg-white/55 p-4">
              <p className="text-sm font-black">
                {view === "wellbeing" && "Founder can stay calm while still giving QSTP usable progress data."}
                {view === "journey" && "Founder is moving from pilot validation toward structured POC conversion."}
                {view === "traction" && "Traction should be packaged into a clearer revenue and pilot narrative."}
                {view === "support" && "The next handoff should connect BD support with a partnership brief."}
              </p>
            </div>

            <button
              onClick={() => setModal({ type: "report", title: `${active.title} brief` })}
              className="mt-5 rounded-full bg-slate-950 px-5 py-3 text-sm font-black text-white"
            >
              Open details
            </button>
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
                <SectionLabel>Badges</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">Founder wins</h3>
              </div>
              <Award className="text-amber-500" />
            </div>

            <div className="mt-5 space-y-3">
              {founderBadges.map((badge, index) => {
                const Icon = badge.icon;
                return (
                  <motion.button
                    key={badge.title}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.08 }}
                    onClick={() => setModal({ type: "badge", title: badge.title, payload: badge })}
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
                <h3 className="mt-2 text-2xl font-black">Action handoff center</h3>
                <p className="mt-2 text-sm text-slate-500">
                  Demo actions connected to backend endpoints with reviewable modals.
                </p>
              </div>
              <Zap className="text-violet-500" />
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {founderActions.map((action) => (
                <AgentTile key={action.title} action={action} onClick={() => setModal({ type: action.type, title: action.title, action })} />
              ))}
            </div>
          </BentoCard>

          <BentoCard className="md:col-span-4">
            <div className="flex items-center justify-between">
              <div>
                <SectionLabel>Targets</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">This week</h3>
              </div>
              <Target className="text-slate-700" />
            </div>

            {[
              ["Founder", "Protect two deep-work blocks and reduce scattered pressure."],
              ["Startup", "Convert current pilot signal into a POC-ready story."],
              ["QSTP", "Request BD support with a short, clean partnership brief."],
            ].map(([label, text]) => (
              <div key={label} className="mt-4 rounded-[1.4rem] bg-white/55 p-4">
                <p className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">{label}</p>
                <p className="mt-1 text-sm font-bold leading-6 text-slate-700">{text}</p>
              </div>
            ))}
          </BentoCard>
        </div>
      </div>

      <ActionModal modal={modal} setModal={setModal} />
    </DashboardShell>
  );
}

function FounderJourney() {
  const steps = [
    ["Reset", HeartPulse, "done"],
    ["Reflect", Sparkles, "done"],
    ["Pilot", TrendingUp, "active"],
    ["Handoff", ShieldCheck, "next"],
    ["Scale", Star, "future"],
  ];

  return (
    <div className="mt-8 flex items-center gap-2 overflow-x-auto pb-3">
      {steps.map(([label, Icon, state], index) => (
        <React.Fragment key={label}>
          <motion.div
            animate={state === "active" ? { scale: [1, 1.08, 1] } : {}}
            transition={{ duration: 1.8, repeat: Infinity }}
            className={cx(
              "grid h-20 min-w-20 place-items-center rounded-[1.6rem] text-center text-xs font-black",
              state === "done" && "bg-emerald-100 text-emerald-700",
              state === "active" && "bg-violet-600 text-white shadow-[0_20px_60px_rgba(124,58,237,.28)]",
              state === "next" && "bg-cyan-100 text-cyan-700",
              state === "future" && "bg-slate-100 text-slate-400"
            )}
          >
            <Icon size={18} />
            <span className="mt-1">{label}</span>
          </motion.div>

          {index < steps.length - 1 && (
            <motion.div
              animate={{ opacity: [0.25, 1, 0.25], scaleX: [0.85, 1, 0.85] }}
              transition={{ duration: 2, repeat: Infinity, delay: index * 0.15 }}
              className="h-1 min-w-10 flex-1 rounded-full bg-gradient-to-r from-rose-300 via-violet-300 to-cyan-300"
            />
          )}
        </React.Fragment>
      ))}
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
        dark ? "bg-white/8 text-white hover:bg-white/12" : "bg-white/60 text-slate-900 hover:bg-white"
      )}
    >
      <div className={cx("mb-4 grid h-11 w-11 place-items-center rounded-2xl", dark ? "bg-white/12" : "bg-slate-950 text-white")}>
        <Icon size={18} />
      </div>
      <p className="font-black">{action.title}</p>
      <p className={cx("mt-2 text-xs leading-5", dark ? "text-white/45" : "text-slate-500")}>{action.desc || action.why}</p>
      <p className={cx("mt-3 text-xs font-black", dark ? "text-cyan-200" : "text-violet-600")}>
        {action.priority || "Medium"} priority
      </p>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* QSTP Dashboard                                                              */
/* -------------------------------------------------------------------------- */

const qstpViews = {
  overview: ["Overview", BarChart3],
  triage: ["Triage", HeartPulse],
  sectors: ["Sectors", PieChart],
  actions: ["Actions", Zap],
};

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
    icon: FileText,
  },
  {
    title: "Create pilot deck",
    type: "deck",
    priority: "Medium",
    desc: "Generate a product/investor deck outline from Pulse data.",
    icon: BookOpen,
  },
];

export function QSTPDashboard({ pulse = mockAIResult, onNavigate, onSelectStartup }) {
  const [query, setQuery] = useState("");
  const [view, setView] = useState("overview");
  const [modal, setModal] = useState(null);

  const filtered = useMemo(() => {
    return startups.filter((startup) =>
      `${startup.name} ${startup.sector} ${startup.stage} ${startup.status}`
        .toLowerCase()
        .includes(query.toLowerCase())
    );
  }, [query]);

  const [viewLabel, ViewIcon] = qstpViews[view] || qstpViews.overview;

  return (
    <DashboardShell mode="qstp" onNavigate={onNavigate}>
      <div className="mx-auto max-w-7xl p-4 text-white md:p-8">
        <TopBar
          title="QSTP Portal"
          subtitle="KPI intelligence, startup triage, actions, and portfolio analytics."
          dark
          onNavigate={onNavigate}
          action={<button className="rounded-full bg-white/10 px-4 py-3 text-sm font-black">300-startup ready</button>}
        />

        <div className="mt-5 grid gap-5 md:grid-cols-[270px_1fr]">
          <BentoCard dark>
            <SectionLabel dark>Views</SectionLabel>

            <div className="mt-4 space-y-2">
              {Object.entries(qstpViews).map(([key, [label, Icon]]) => (
                <button
                  key={key}
                  onClick={() => setView(key)}
                  className={cx(
                    "flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-black transition",
                    view === key ? "bg-white text-slate-950" : "bg-white/8 text-white/65 hover:bg-white/12"
                  )}
                >
                  <Icon size={17} />
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-5 rounded-[1.5rem] bg-white/8 p-4">
              <p className="text-sm font-black">Decision layer</p>
              <p className="mt-1 text-xs leading-5 text-white/45">
                Pulse turns founder sessions into structured KPIs, support signals, and workflow actions.
              </p>
            </div>
          </BentoCard>

          <BentoCard dark className="min-h-[240px] bg-gradient-to-br from-white/[0.11] via-cyan-300/[0.06] to-violet-400/[0.08]">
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
                  Monitor the full incubated portfolio through weekly founder voice sessions,
                  structured KPI fields, impact mapping, wellbeing triage, and action agents.
                </p>
              </div>

              <PulseLogo size="lg" />
            </div>
          </BentoCard>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-12">
          <BentoCard dark className="md:col-span-12">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <PortfolioMetric label="Startups" value={portfolio?.total_startups || 300} />
              <PortfolioMetric label="Checked in" value={`${portfolio?.completion_rate || 73}%`} />
              <PortfolioMetric label="Need support" value={portfolio?.support_needed || 42} />
              <PortfolioMetric label="Jobs created" value={portfolio?.jobs_created || 184} />
              <PortfolioMetric label="QNV2030" value={`${portfolio?.qnv_alignment || 86}%`} />
            </div>
          </BentoCard>

          <BentoCard dark className="md:col-span-4">
            <div className="flex items-center justify-between">
              <div>
                <SectionLabel dark>Search</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">Companies</h3>
              </div>
              <Search className="text-white/45" />
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-full bg-white/10 px-4 py-3">
              <Search size={18} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search company, sector, stage"
                className="w-full bg-transparent text-sm outline-none placeholder:text-white/35"
              />
            </div>

            <div className="mt-4 space-y-2">
              {filtered.slice(0, 6).map((startup) => (
                <button
                  key={startup.id}
                  onClick={() => onSelectStartup(startup.id)}
                  className="w-full rounded-[1.4rem] bg-white/8 p-3 text-left transition hover:bg-white/12"
                >
                  <div className="flex items-center justify-between gap-3">
                    <b>{startup.name}</b>
                    <span className="rounded-full bg-white/10 px-2 py-1 text-[10px] font-black text-white/60">
                      {startup.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-white/45">
                    {startup.sector} • {startup.stage}
                  </p>
                </button>
              ))}
            </div>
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
              ].map(([sector, need, impact, alert]) => (
                <button
                  key={sector}
                  onClick={() => setModal({ type: "report", title: `${sector} Sector Brief` })}
                  className="rounded-[1.6rem] bg-white/8 p-4 text-left transition hover:bg-white/12"
                >
                  <p className="font-black">{sector}</p>
                  <p className="mt-2 text-sm text-white/55">Top need: {need}</p>
                  <p className="mt-1 text-xs text-white/35">{alert}</p>
                  <div className="mt-4">
                    <Pill label="Impact" value={impact} dark />
                  </div>
                </button>
              ))}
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
                <SectionLabel dark>Alerts</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">Priority signals</h3>
              </div>
              <Bell className="text-amber-300" />
            </div>

            <div className="mt-5 space-y-3">
              {(pulse?.insights || [
                { title: "Pilot conversion opportunity", summary: "AquaSense AI needs a BD intro while momentum is fresh." },
                { title: "Founder pressure signal", summary: "Founder shows progress but needs operational focus support." },
                { title: "Impact story ready", summary: "Water monitoring outcomes can be converted into QNV2030 impact proof." },
              ]).slice(0, 4).map((insight) => (
                <button
                  key={insight.title}
                  onClick={() => setModal({ type: "report", title: insight.title })}
                  className="w-full rounded-[1.5rem] bg-white/8 p-4 text-left transition hover:bg-white/12"
                >
                  <p className="font-black">{insight.title}</p>
                  <p className="mt-1 text-sm leading-6 text-white/55">{insight.summary}</p>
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
                  Backend-connected actions: email, booking, report generation, resource routing, and deck outline demo.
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
                  onClick={() => setModal({ type: action.type, title: action.title, action })}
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

function PortfolioMetric({ label, value }) {
  return (
    <div className="rounded-[1.5rem] bg-white/8 p-4">
      <p className="text-[11px] font-black uppercase tracking-[0.2em] text-white/35">{label}</p>
      <p className="mt-2 text-3xl font-black">{value}</p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Startup Detail                                                              */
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
              <h1 className="mt-2 text-4xl font-black tracking-tight md:text-6xl">{startup.name}</h1>
              <p className="mt-3 text-white/55">
                Founder: {startup.founder || demoStartup.founder || "Founder"} • Qatar
              </p>

              <div className="mt-6 flex flex-wrap gap-2">
                <Pill label="Health" value={startup.health || 82} dark />
                <Pill label="Momentum" value={startup.momentum || 78} dark />
                <Pill label="Risk" value={startup.risk || 34} dark />
                <Pill label="Impact" value={startup.impact || 88} dark />
                <Pill label="Urgency" value={pulse?.derived_scores?.support_urgency_score || 76} dark />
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
                { title: "Pilot momentum", summary: "Startup has enough traction to package a stronger POC conversion story." },
                { title: "Support need", summary: "BD and partner introductions are the most useful next handoff." },
                { title: "Impact angle", summary: "Water and climate proof points should be structured for QNV2030 impact reporting." },
              ]).slice(0, 4).map((insight) => (
                <div key={insight.title} className="rounded-[1.5rem] bg-white/8 p-4">
                  <p className="font-black">{insight.title}</p>
                  <p className="mt-1 text-sm leading-6 text-white/55">{insight.summary}</p>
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
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <SectionLabel dark>Actions</SectionLabel>
                <h3 className="mt-2 text-2xl font-black">Startup decision actions</h3>
                <p className="mt-2 text-sm text-white/45">
                  Create reviewable emails, calls, reports, resource packets, and deck outlines.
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
                  onClick={() => setModal({ type: action.type, title: action.title, action })}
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
/* Action Modal                                                                */
/* -------------------------------------------------------------------------- */

function buildDeckFallback(title = "Pulse Deck") {
  return {
    title,
    summary: "Deck agent demo prepared a clean investor/product deck outline from the latest Pulse data.",
    slides: [
      "Founder Story",
      "Problem",
      "Solution",
      "Market",
      "Product",
      "Traction",
      "Impact",
      "QSTP Support Needed",
      "Roadmap",
      "Ask",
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

      let response;

      if (modal.type === "email") {
        response = await generateEmailDraft({ title: modal.title });
      } else if (modal.type === "booking") {
        response = await generateBooking({ title: modal.title });
      } else if (modal.type === "resource") {
        response = await sendResource({ title: modal.title });
      } else if (modal.type === "deck") {
        response = buildDeckFallback(modal.title);
      } else if (modal.type === "badge") {
        response = modal.payload;
      } else {
        response = await generateReport({ title: modal.title });
      }

      setPayload(response);
      setLoading(false);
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
          "max-h-[86vh] w-full max-w-3xl overflow-auto rounded-[2rem] p-6",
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
            className={cx("grid h-10 w-10 place-items-center rounded-full", dark ? "bg-white/10" : "bg-white/70")}
          >
            <X size={18} />
          </button>
        </div>

        {loading ? (
          <div className={cx("mt-6 rounded-[1.5rem] p-5", dark ? "bg-white/8" : "bg-white/60")}>
            <p className="font-black">Preparing agent output...</p>
            <p className={cx("mt-1 text-sm", dark ? "text-white/45" : "text-slate-500")}>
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
              <pre className={cx("whitespace-pre-wrap rounded-[1.5rem] p-4 text-xs", dark ? "bg-white/8" : "bg-white/60")}>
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
      <p className="text-sm">
        <b>Subject:</b> {payload.subject}
      </p>

      <div className="mt-4 whitespace-pre-wrap rounded-2xl bg-black/10 p-4 text-sm leading-6">
        {payload.body}
      </div>

      <p className={cx("mt-3 text-xs", dark ? "text-white/45" : "text-slate-500")}>
        Attachments: {payload.attachments_needed?.join(", ") || "Pulse snapshot"}
      </p>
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

      <div className="mt-4 grid gap-2">
        {payload.agenda?.map((item) => (
          <div key={item} className="rounded-2xl bg-black/10 p-3 text-sm font-bold">
            {item}
          </div>
        ))}
      </div>
    </div>
  );
}

function DeckPreview({ payload, dark }) {
  return (
    <div className={cx("rounded-[1.5rem] p-4", dark ? "bg-white/8" : "bg-white/60")}>
      <SectionLabel dark={dark}>Deck agent</SectionLabel>
      <h4 className="mt-2 text-xl font-black">{payload.title}</h4>
      <p className={cx("mt-2 text-sm leading-6", dark ? "text-white/55" : "text-slate-500")}>{payload.summary}</p>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {payload.slides?.map((slide, index) => (
          <div key={slide} className="rounded-2xl bg-black/10 p-3">
            <p className={cx("text-xs font-black", dark ? "text-white/35" : "text-slate-400")}>Slide {index + 1}</p>
            <p className="mt-1 text-sm font-black">{slide}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function BadgePreview({ payload, dark }) {
  return (
    <div className={cx("rounded-[1.5rem] p-4", dark ? "bg-white/8" : "bg-white/60")}>
      <SectionLabel dark={dark}>Badge unlocked</SectionLabel>
      <h4 className="mt-2 text-xl font-black">{payload.title}</h4>
      <p className={cx("mt-2 text-sm leading-6", dark ? "text-white/55" : "text-slate-500")}>{payload.detail}</p>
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