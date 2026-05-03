import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  Check,
  ChevronRight,
  HeartPulse,
  Leaf,
  MapPin,
  Mic,
  Pause,
  ShieldCheck,
  Sparkles,
  Star,
  SunMedium,
  Volume2,
  Waves,
} from "lucide-react";

import {
  DEFAULT_FOUNDER_CONTEXT,
  DEFAULT_STARTUP_CONTEXT,
  startPulseSession,
  nextPulseSessionStep,
  finishPulseSession,
  generateSessionTTS,
} from "./api";

function getSpeechEngine() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function normalizeStepResponse(res) {
  if (!res) return { sessionId: null, step: null, result: null };

  return {
    sessionId: res.session_id || res.sessionId || res?.step?.session_id || null,
    step: res.step || res,
    result: res.result || res?.step?.result || null,
    status: res.status || res?.step?.status,
    microAck: res.micro_ack || res.microAck || null,
    partialMemory: res.partial_memory || {},
  };
}

function progressValue(step) {
  const raw = step?.progress ?? 0;
  return raw > 1 ? Math.min(raw, 100) : Math.round(raw * 100);
}

function visualClasses(mode = "light_calm") {
  const map = {
    light_calm:
      "from-slate-950 via-indigo-950 to-cyan-950 after:bg-cyan-300/10",
    light_focus:
      "from-slate-950 via-violet-950 to-slate-900 after:bg-violet-300/10",
    light_care:
      "from-slate-950 via-rose-950 to-indigo-950 after:bg-rose-300/10",
    light_impact:
      "from-slate-950 via-emerald-950 to-cyan-950 after:bg-emerald-300/10",
    light_restore:
      "from-slate-950 via-blue-950 to-violet-950 after:bg-sky-300/10",
    light_celebrate:
      "from-slate-950 via-fuchsia-950 to-amber-950 after:bg-amber-300/10",
  };

  return map[mode] || map.light_calm;
}

function phaseCopy({ isSpeaking, isListening, isProcessing, step }) {
  if (isProcessing) return "Organizing gently...";
  if (isSpeaking) return "Pulse is guiding you";
  if (isListening) return "Listening with you";
  if (step?.step_type === "breath") return "Follow the rhythm";
  return "Ready when you are";
}

function audioFromBase64(base64, mime = "audio/mp3") {
  if (!base64) return null;
  return `data:${mime};base64,${base64}`;
}

function browserSpeakFallback(text, tone = "warm", onEnd) {
  if (typeof window === "undefined" || !window.speechSynthesis) {
    onEnd?.();
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text || "");
  utterance.rate =
    tone === "calm" || tone === "restore" || tone === "care" ? 0.72 : 0.82;
  utterance.pitch = tone === "restore" || tone === "care" ? 0.92 : 0.98;
  utterance.volume = 0.92;
  utterance.onend = () => onEnd?.();

  window.speechSynthesis.speak(utterance);
}

function PulseOrb({ state = "idle", size = "large", intensity = 1 }) {
  const s =
    size === "large"
      ? "h-44 w-44 sm:h-56 sm:w-56 md:h-72 md:w-72"
      : "h-20 w-20 sm:h-24 sm:w-24";

  const pulseMap = {
    idle: [1, 1.025, 1],
    breathingIn: [1, 1.16, 1.16],
    holding: [1.16, 1.16, 1.16],
    breathingOut: [1.16, 0.96, 1],
    listening: [1, 1.045, 1],
    speaking: [1, 1.06, 1],
    processing: [1, 1.07, 0.99, 1],
    complete: [1, 1.12, 1],
  };

  return (
    <motion.div
      animate={{
        scale: pulseMap[state] || pulseMap.idle,
        rotate: [0, 1.5, -1.5, 0],
        opacity: [0.88, 1, 0.92],
      }}
      transition={{
        duration:
          state === "breathingIn"
            ? 4
            : state === "holding"
            ? 7
            : state === "breathingOut"
            ? 8
            : state === "speaking"
            ? 3.4
            : 5.4,
        repeat: Infinity,
        ease: "easeInOut",
      }}
      className={`${s} rounded-full bg-[radial-gradient(circle_at_30%_25%,#fff_0%,#fecdd3_21%,#fb7185_42%,#8b5cf6_68%,#38bdf8_100%)] opacity-95 shadow-[0_0_120px_rgba(125,211,252,.24)]`}
      style={{ filter: `saturate(${1 + intensity * 0.08})` }}
    />
  );
}

function VoiceWave({ active = true, soft = false }) {
  return (
    <div className="flex h-10 items-center justify-center gap-1.5">
      {Array.from({ length: 22 }).map((_, i) => (
        <motion.span
          key={i}
          animate={{
            height: active ? [7, 14 + (i % 7) * 4, 9] : 7,
            opacity: active ? [0.18, 0.7, 0.3] : 0.2,
          }}
          transition={{
            duration: soft ? 1.8 + i * 0.02 : 1.15 + i * 0.02,
            repeat: Infinity,
            delay: i * 0.035,
            ease: "easeInOut",
          }}
          className="w-1.5 rounded-full bg-white/70"
        />
      ))}
    </div>
  );
}

function getBadgeForStep(step, response, turnIndex) {
  const label = (step?.label || "").toLowerCase();
  const type = step?.step_type;

  if (type === "breath") {
    return {
      id: `breath-${turnIndex}`,
      title: "Reset Started",
      subtitle: "You made space",
      icon: Leaf,
    };
  }

  if (label.includes("arrival")) {
    return {
      id: `arrival-${turnIndex}`,
      title: "Checked In",
      subtitle: "You showed up",
      icon: HeartPulse,
    };
  }

  if (label.includes("impact")) {
    return {
      id: `impact-${turnIndex}`,
      title: "Impact Builder",
      subtitle: "Purpose captured",
      icon: SunMedium,
    };
  }

  if (label.includes("support")) {
    return {
      id: `support-${turnIndex}`,
      title: "Support Ready",
      subtitle: "Help path forming",
      icon: ShieldCheck,
    };
  }

  if (response?.microAck) {
    return {
      id: `clarity-${turnIndex}`,
      title: "Clarity Point",
      subtitle: response.microAck,
      icon: Sparkles,
    };
  }

  return {
    id: `progress-${turnIndex}`,
    title: "Progress Logged",
    subtitle: "One step clearer",
    icon: Star,
  };
}

function BadgeShelf({ badges = [], latestBadge }) {
  return (
    <div className="absolute left-4 top-20 z-20 w-[calc(100%-2rem)] max-w-[19rem] sm:left-6 sm:top-24 md:left-8 md:top-28">
      <div className="rounded-[1.6rem] border border-white/10 bg-white/[0.07] p-3 shadow-2xl shadow-black/10 backdrop-blur-2xl">
        <div className="mb-2 flex items-center gap-2 px-1">
          <Award size={15} className="text-white/65" />
          <p className="text-[10px] font-black uppercase tracking-[0.24em] text-white/45">
            Founder wins
          </p>
        </div>

        <div className="space-y-2">
          <AnimatePresence initial={false}>
            {(badges.length ? badges.slice(-3).reverse() : []).map((badge) => {
              const Icon = badge.icon || Sparkles;
              const isLatest = latestBadge?.id === badge.id;

              return (
                <motion.div
                  key={badge.id}
                  initial={{ opacity: 0, x: -16, scale: 0.96 }}
                  animate={{ opacity: 1, x: 0, scale: isLatest ? [1, 1.03, 1] : 1 }}
                  exit={{ opacity: 0, x: -16 }}
                  transition={{ duration: 0.35 }}
                  className={`flex items-center gap-3 rounded-2xl border px-3 py-2 ${
                    isLatest
                      ? "border-white/25 bg-white/[0.14]"
                      : "border-white/10 bg-white/[0.055]"
                  }`}
                >
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/12">
                    <Icon size={15} className="text-white/80" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-black text-white/82">
                      {badge.title}
                    </p>
                    <p className="truncate text-[10px] text-white/42">
                      {badge.subtitle}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>

          {!badges.length && (
            <div className="rounded-2xl border border-white/10 bg-white/[0.045] px-3 py-2">
              <p className="text-xs font-bold text-white/64">First win loading</p>
              <p className="mt-0.5 text-[10px] text-white/38">
                Your session will unlock calm progress.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FounderIdentity({ founder, startup }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] uppercase tracking-[0.32em] text-white/38">
        Pulse Session
      </p>
      <h1 className="mt-1 truncate text-lg font-black md:text-2xl">
        {founder.name || founder.founder_name}
      </h1>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-white/42">
        <span>{startup.name || startup.startup_name}</span>
        <span className="h-1 w-1 rounded-full bg-white/30" />
        <span className="inline-flex items-center gap-1">
          <MapPin size={11} />
          Qatar
        </span>
      </div>
    </div>
  );
}

function FloatingSessionLayer({ listening }) {
  const cards = [
    { Icon: HeartPulse, label: "Breathe", x: "6%", y: "24%", delay: 0 },
    { Icon: Sparkles, label: "Clarity", x: "80%", y: "22%", delay: 0.4 },
    { Icon: Leaf, label: "Ease", x: "7%", y: "72%", delay: 0.8 },
    { Icon: Star, label: "Progress", x: "78%", y: "72%", delay: 1.2 },
  ];

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {cards.map(({ Icon, label, x, y, delay }) => (
        <motion.div
          key={label}
          initial={{ opacity: 0, y: 14, scale: 0.96 }}
          animate={{
            opacity: [0.08, listening ? 0.38 : 0.24, 0.12],
            y: [0, -18, 0],
            x: listening ? [0, 7, -5, 0] : [0, 3, -3, 0],
            scale: [0.98, 1.02, 0.98],
          }}
          transition={{
            duration: 8 + delay,
            repeat: Infinity,
            delay,
            ease: "easeInOut",
          }}
          className="absolute hidden rounded-[1.65rem] border border-white/10 bg-white/[0.055] px-4 py-3 text-white/70 shadow-2xl shadow-black/10 backdrop-blur-xl lg:flex"
          style={{ left: x, top: y }}
        >
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-2xl bg-white/10">
              <Icon size={17} />
            </div>
            <p className="text-xs font-black tracking-wide">{label}</p>
          </div>
        </motion.div>
      ))}

      <motion.div
        animate={{ opacity: [0.12, 0.24, 0.12], scale: [1, 1.04, 1] }}
        transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }}
        className="absolute left-1/2 top-[15%] h-[42rem] w-[42rem] -translate-x-1/2 rounded-full bg-white/[0.035] blur-3xl"
      />
    </div>
  );
}

function BreathTimer({ step, onDone, setOrbState }) {
  const phases = step?.exercise?.phases || [];
  const [phaseIndex, setPhaseIndex] = useState(0);
  const [count, setCount] = useState(phases[0]?.seconds || 4);
  const phase = phases[phaseIndex];

  useEffect(() => {
    setPhaseIndex(0);
    setCount(phases[0]?.seconds || 4);
  }, [step?.step_id]);

  useEffect(() => {
    if (!phase) {
      onDone?.();
      return undefined;
    }

    setCount(phase.seconds || 4);
    setOrbState?.(phase.orb_state || "breathingIn");

    const interval = setInterval(() => {
      setCount((current) => {
        if (current <= 1) {
          clearInterval(interval);

          setTimeout(() => {
            if (phaseIndex < phases.length - 1) {
              setPhaseIndex((v) => v + 1);
            } else {
              onDone?.();
            }
          }, 350);

          return 0;
        }

        return current - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [phaseIndex, step?.step_id]);

  if (!phase) return null;

  return (
    <div className="mt-6">
      <p className="text-sm uppercase tracking-[0.35em] text-white/40">
        {phase.label}
      </p>

      <motion.p
        key={`${phase.label}-${count}`}
        initial={{ opacity: 0, scale: 0.84 }}
        animate={{ opacity: 1, scale: 1 }}
        className="mt-2 text-6xl font-black text-white md:text-7xl"
      >
        {count}
      </motion.p>

      <p className="mt-3 text-sm text-white/45">
        Let the orb carry the rhythm.
      </p>
    </div>
  );
}

function AmbientSound({ tone, enabled }) {
  useEffect(() => {
    if (!enabled || typeof window === "undefined") return undefined;

    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return undefined;

    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const freqMap = {
      calm: 174,
      warm: 220,
      focused: 196,
      care: 174,
      impact: 136,
      restore: 174,
      encouraging: 220,
      celebrate: 261,
    };

    osc.type = "sine";
    osc.frequency.value = freqMap[tone] || 174;
    gain.gain.value = 0.011;

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();

    return () => {
      try {
        gain.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
        osc.stop(ctx.currentTime + 0.2);
        ctx.close();
      } catch (_) {
        // no-op
      }
    };
  }, [tone, enabled]);

  return null;
}

function ProcessingWhisper({ message }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.div
          initial={{ opacity: 0, y: 10, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.97 }}
          className="mx-auto mt-5 w-fit rounded-full border border-white/10 bg-white/[0.075] px-4 py-2 text-xs font-bold text-white/58 backdrop-blur-xl"
        >
          {message}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function SessionScreen({
  startupId = 1,
  founderContext = DEFAULT_FOUNDER_CONTEXT,
  startupContext = DEFAULT_STARTUP_CONTEXT,
  onComplete,
  onNavigate,
}) {
  const [phase, setPhase] = useState("ready");
  const [sessionId, setSessionId] = useState(null);
  const [step, setStep] = useState(null);
  const [turnIndex, setTurnIndex] = useState(0);
  const [orbState, setOrbState] = useState("idle");
  const [answers, setAnswers] = useState([]);
  const [liveTranscript, setLiveTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingMessage, setProcessingMessage] = useState("");
  const [result, setResult] = useState(null);
  const [ambientEnabled, setAmbientEnabled] = useState(false);
  const [breathReady, setBreathReady] = useState(false);
  const [badges, setBadges] = useState([]);
  const [latestBadge, setLatestBadge] = useState(null);

  const recognitionRef = useRef(null);
  const audioRef = useRef(null);
  const isAdvancingRef = useRef(false);
  const SpeechRecognition = useMemo(() => getSpeechEngine(), []);

  const founder = { ...DEFAULT_FOUNDER_CONTEXT, ...(founderContext || {}) };
  const startup = { ...DEFAULT_STARTUP_CONTEXT, ...(startupContext || {}) };

  function addBadge(badge) {
    if (!badge?.id) return;

    setBadges((prev) => {
      if (prev.some((item) => item.id === badge.id)) return prev;
      return [...prev, badge].slice(-8);
    });

    setLatestBadge(badge);
    setTimeout(() => setLatestBadge(null), 2400);
  }

  function stopAllAudio() {
    try {
      audioRef.current?.pause?.();
      audioRef.current = null;
      window?.speechSynthesis?.cancel?.();
    } catch (_) {
      // no-op
    }

    setIsSpeaking(false);
  }

  async function playBackendVoice(currentStep, onEnd) {
    const text = currentStep?.spoken || currentStep?.title || "";

    if (!text) {
      onEnd?.();
      return;
    }

    stopAllAudio();
    setIsSpeaking(true);
    setOrbState("speaking");

    try {
      const voice = await generateSessionTTS({
        text,
        tone: currentStep?.tone || "warm",
        voice_style:
          currentStep?.voice_style ||
          (currentStep?.step_type === "breath"
            ? "breath_counter"
            : "warm_partner"),
        step_type: currentStep?.step_type,
        visual_mode: currentStep?.visual_mode,
      });

      const src = audioFromBase64(voice?.audio_base64, voice?.mime_type);

      if (!src) {
        browserSpeakFallback(text, currentStep?.tone, () => {
          setIsSpeaking(false);
          onEnd?.();
        });
        return;
      }

      const audio = new Audio(src);
      audioRef.current = audio;

      audio.onended = () => {
        setIsSpeaking(false);
        onEnd?.();
      };

      audio.onerror = () => {
        setIsSpeaking(false);
        browserSpeakFallback(text, currentStep?.tone, onEnd);
      };

      await audio.play();
    } catch (err) {
      console.warn("Voice fallback:", err?.message);

      browserSpeakFallback(text, currentStep?.tone, () => {
        setIsSpeaking(false);
        onEnd?.();
      });
    }
  }

  async function beginSession() {
    setPhase("dark");
    setOrbState("idle");
    setResult(null);
    setAnswers([]);
    setLiveTranscript("");
    setBadges([]);
    setLatestBadge(null);

    setTimeout(async () => {
      try {
        const res = await startPulseSession({
          startup_id: startupId,
          founder_id: founder.founder_id || 1,
          privacy_mode: "structured_only",
          client: "web",
          founder_context: {
            ...founder,
            location: "Qatar",
            country: "Qatar",
          },
          startup_context: {
            ...startup,
            startup_id: startupId,
            location: "Qatar",
            country: "Qatar",
          },
        });

        const normalized = normalizeStepResponse(res);

        setSessionId(normalized.sessionId);
        setStep(normalized.step);
        setTurnIndex(0);
        setPhase("active");

        addBadge({
          id: "session-started",
          title: "Session Started",
          subtitle: "You made space",
          icon: Sparkles,
        });
      } catch (err) {
        console.error("Session start failed:", err);
        setPhase("ready");
      }
    }, 1200);
  }

  useEffect(() => {
    if (phase !== "active" || !step) return;

    setLiveTranscript("");
    setBreathReady(false);
    setOrbState(step.orb_state || "speaking");

    if (step.step_type === "complete" || step.status === "complete") {
      finishSession();
      return;
    }

    if (step.step_type === "breath") {
      playBackendVoice(step, () => {
        setBreathReady(true);
      });
      return;
    }

    playBackendVoice(step, () => {
      if (step.expects_input) {
        setOrbState("listening");
        startListening();
      } else {
        setOrbState("idle");
      }
    });
  }, [step?.step_id, phase]);

  async function requestNextStep(transcript = "") {
    if (isAdvancingRef.current) return;

    isAdvancingRef.current = true;
    setIsProcessing(true);
    setProcessingMessage(transcript ? "Holding that gently..." : "Moving softly...");
    setOrbState("processing");

    const currentAnswer = step?.expects_input
      ? {
          step_id: step.step_id,
          step_type: step.step_type,
          label: step.label,
          question: step.title,
          transcript,
          captures: step.captures || [],
          tone: step.tone,
        }
      : null;

    const updatedAnswers =
      currentAnswer?.transcript?.trim() ? [...answers, currentAnswer] : answers;

    if (currentAnswer?.transcript?.trim()) {
      setAnswers(updatedAnswers);
    }

    try {
      const res = await nextPulseSessionStep({
        session_id: sessionId,
        startup_id: startupId,
        previous_step_id: step?.step_id,
        step_id: step?.step_id,
        transcript,
        event: step?.expects_input ? "user_response" : "step_completed",
        answers: updatedAnswers,
        turn_index: turnIndex,
        founder_context: {
          ...founder,
          location: "Qatar",
          country: "Qatar",
        },
        startup_context: {
          ...startup,
          location: "Qatar",
          country: "Qatar",
        },
        client_state: {
          visual_mode: step?.visual_mode,
          input_mode: step?.input_mode,
          session_feel: "founder_calm_progress",
        },
      });

      const normalized = normalizeStepResponse(res);

      addBadge(getBadgeForStep(step, res, turnIndex));

      if (res?.micro_ack) {
        setProcessingMessage(res.micro_ack);
      }

      if (
        normalized.status === "complete" ||
        normalized.step?.step_type === "complete"
      ) {
        setStep(normalized.step);
        if (normalized.result) {
          setResult(normalized.result);
          onComplete?.(normalized.result);
        }
      } else {
        setStep(normalized.step);
      }

      setTurnIndex((v) => v + 1);
    } catch (err) {
      console.error("Next session step failed:", err);
      setOrbState("idle");
      setProcessingMessage("Still here with you.");
    } finally {
      setTimeout(() => {
        setIsProcessing(false);
        setProcessingMessage("");
        isAdvancingRef.current = false;
      }, 450);
    }
  }

  function startListening() {
    if (!SpeechRecognition) {
      setIsListening(false);
      setOrbState("idle");
      return;
    }

    try {
      recognitionRef.current?.stop?.();
    } catch (_) {
      // no-op
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognitionRef.current = recognition;

    setIsListening(true);
    setOrbState("listening");

    let finalText = "";
    let fullText = "";
    let silenceTimer = null;
    let hardStopTimer = null;
    let hasSpeech = false;
    let submitted = false;
    let startedAt = Date.now();

    const SILENCE_WAIT_MS = 3800;
    const HARD_LIMIT_MS = 52000;
    const MIN_LISTEN_MS = 4500;
    const MIN_WORDS = 2;

    const wordCount = (value) => value.trim().split(/\s+/).filter(Boolean).length;

    const clearTimers = () => {
      if (silenceTimer) clearTimeout(silenceTimer);
      if (hardStopTimer) clearTimeout(hardStopTimer);
    };

    const submitOnce = () => {
      if (submitted) return;

      const clean = fullText.trim();
      const listenedLongEnough = Date.now() - startedAt >= MIN_LISTEN_MS;

      if (!clean || wordCount(clean) < MIN_WORDS || !listenedLongEnough) {
        if (hasSpeech && !listenedLongEnough) {
          silenceTimer = setTimeout(submitOnce, MIN_LISTEN_MS);
          return;
        }

        setIsListening(false);
        setOrbState("idle");
        return;
      }

      submitted = true;
      clearTimers();

      try {
        recognition.stop();
      } catch (_) {
        // no-op
      }

      setIsListening(false);
      requestNextStep(clean);
    };

    const resetSilenceTimer = () => {
      if (silenceTimer) clearTimeout(silenceTimer);

      silenceTimer = setTimeout(() => {
        if (hasSpeech) submitOnce();
      }, SILENCE_WAIT_MS);
    };

    recognition.onstart = () => {
      startedAt = Date.now();
      hardStopTimer = setTimeout(() => {
        submitOnce();
      }, HARD_LIMIT_MS);
    };

    recognition.onresult = (event) => {
      let interim = "";

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const text = event.results[i][0].transcript;

        if (event.results[i].isFinal) {
          finalText = `${finalText} ${text}`.trim();
        } else {
          interim = `${interim} ${text}`.trim();
        }
      }

      fullText = `${finalText} ${interim}`.trim();

      if (fullText) {
        hasSpeech = true;
        setLiveTranscript(fullText);
        resetSilenceTimer();
      }
    };

    recognition.onerror = (event) => {
      console.warn("Speech recognition error:", event?.error);
      clearTimers();

      if (fullText.trim()) {
        submitOnce();
      } else {
        setIsListening(false);
        setOrbState("idle");
      }
    };

    recognition.onend = () => {
      clearTimers();

      if (!submitted && fullText.trim() && wordCount(fullText) >= MIN_WORDS) {
        submitted = true;
        setIsListening(false);
        requestNextStep(fullText.trim());
      } else if (!submitted) {
        setIsListening(false);
        setOrbState("idle");
      }
    };

    recognition.start();
  }

  function stopListening() {
    const clean = liveTranscript.trim();

    try {
      recognitionRef.current?.stop?.();
    } catch (_) {
      // no-op
    }

    setIsListening(false);

    if (clean) {
      requestNextStep(clean);
    } else {
      setOrbState("idle");
    }
  }

  async function finishSession() {
    if (isProcessing || result) return;

    setIsProcessing(true);
    setProcessingMessage("Preparing your Pulse...");
    setOrbState("processing");

    try {
      const res = await finishPulseSession({
        session_id: sessionId,
        startup_id: startupId,
        answers,
        privacy_mode: "structured_only",
        founder_context: {
          ...founder,
          location: "Qatar",
          country: "Qatar",
        },
        startup_context: {
          ...startup,
          location: "Qatar",
          country: "Qatar",
        },
      });

      const finalResult = res?.result || res;

      addBadge({
        id: "pulse-ready",
        title: "Pulse Ready",
        subtitle: "Clarity unlocked",
        icon: Award,
      });

      setResult(finalResult);
      setOrbState("complete");
      onComplete?.(finalResult);
    } catch (err) {
      console.error("Finish session failed:", err);
      setOrbState("idle");
      setProcessingMessage("Still here with you.");
    } finally {
      setTimeout(() => {
        setIsProcessing(false);
        setProcessingMessage("");
      }, 450);
    }
  }

  const backgroundClass = visualClasses(step?.visual_mode);
  const currentProgress = progressValue(step);
  const statusText = phaseCopy({ isSpeaking, isListening, isProcessing, step });

  if (phase === "ready") {
    return (
      <section className="relative grid min-h-screen place-items-center overflow-hidden bg-slate-950 px-5 text-white">
        <motion.div
          animate={{ opacity: [0.35, 0.55, 0.35], scale: [1, 1.05, 1] }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,.16),transparent_34%),linear-gradient(130deg,#111827,#1e1b4b,#312e81,#0f172a)]"
        />

        <div className="relative z-10 w-full max-w-3xl text-center">
          <div className="mx-auto mb-7 grid place-items-center">
            <PulseOrb state="idle" />
          </div>

          <p className="text-sm uppercase tracking-[0.35em] text-white/45">
            Pulse Session
          </p>

          <h1 className="mt-4 text-4xl font-black tracking-tight md:text-7xl">
            Start with calm. Leave with clarity.
          </h1>

          <p className="mx-auto mt-4 max-w-xl text-sm leading-6 text-white/50 md:text-base">
            A short voice-led founder check-in for {founder.name || founder.founder_name} at{" "}
            {startup.name || startup.startup_name}, guided from Qatar.
          </p>

          <div className="mx-auto mt-6 grid max-w-xl grid-cols-3 gap-2 text-left text-xs text-white/52">
            <div className="rounded-2xl border border-white/10 bg-white/[0.055] p-3">
              <HeartPulse size={16} />
              <p className="mt-2 font-bold">Calm</p>
              <p className="mt-1 text-white/35">Reset first</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.055] p-3">
              <Sparkles size={16} />
              <p className="mt-2 font-bold">Clarity</p>
              <p className="mt-1 text-white/35">Gentle flow</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.055] p-3">
              <Award size={16} />
              <p className="mt-2 font-bold">Wins</p>
              <p className="mt-1 text-white/35">Badges unlock</p>
            </div>
          </div>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button
              onClick={beginSession}
              className="rounded-full bg-white px-7 py-4 text-sm font-black text-slate-950 shadow-2xl shadow-white/10 transition hover:scale-[1.02]"
            >
              I’m ready — start session
            </button>

            <button
              onClick={() => onNavigate("founder")}
              className="rounded-full border border-white/10 bg-white/[0.08] px-7 py-4 text-sm font-bold text-white/70 backdrop-blur-xl"
            >
              Founder dashboard
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (phase === "dark") {
    return (
      <section className="grid min-h-screen place-items-center bg-black text-white">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 0.2] }}
          transition={{ duration: 1.2 }}
          className="text-center"
        >
          <PulseOrb state="idle" size="small" />
          <p className="mt-6 text-sm uppercase tracking-[0.45em] text-white/35">
            opening a quiet space
          </p>
        </motion.div>
      </section>
    );
  }

  return (
    <section className="relative min-h-screen overflow-hidden bg-slate-950 text-white">
      <AmbientSound tone={step?.tone} enabled={ambientEnabled} />

      <motion.div
        key={step?.visual_mode || "light_calm"}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.2 }}
        className={`absolute inset-0 bg-gradient-to-br ${backgroundClass} after:absolute after:inset-0 after:blur-3xl`}
      />

      <motion.div
        animate={{
          opacity: [0.56, 0.7, 0.58],
          backgroundPosition: ["0% 50%", "100% 50%", "0% 50%"],
        }}
        transition={{ duration: 32, repeat: Infinity, ease: "easeInOut" }}
        className="absolute inset-0 bg-[linear-gradient(130deg,rgba(15,23,42,.88),rgba(49,46,129,.55),rgba(21,94,117,.48),rgba(15,23,42,.9))] bg-[length:260%_260%]"
      />

      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_34%,rgba(255,255,255,.12),transparent_34%),radial-gradient(circle_at_20%_82%,rgba(125,211,252,.10),transparent_28%),radial-gradient(circle_at_86%_74%,rgba(216,180,254,.10),transparent_28%)]" />

      <FloatingSessionLayer listening={isListening} />
      <BadgeShelf badges={badges} latestBadge={latestBadge} />

      <div className="relative z-10 flex min-h-screen flex-col px-4 py-5 sm:px-6 md:px-10 md:py-8">
        <header className="flex items-center justify-between gap-3">
          <FounderIdentity founder={founder} startup={startup} />

          <div className="flex items-center gap-2">
            <button
              onClick={() => setAmbientEnabled((v) => !v)}
              className={`rounded-full border border-white/10 px-3 py-2 text-xs font-bold backdrop-blur-xl ${
                ambientEnabled
                  ? "bg-white text-slate-950"
                  : "bg-white/[0.06] text-white/60"
              }`}
            >
              <span className="hidden sm:inline">Calm sound</span>
              <Waves className="sm:hidden" size={16} />
            </button>

            <button
              onClick={() => onNavigate("founder")}
              className="rounded-full border border-white/10 bg-white/[0.06] px-4 py-2 text-xs font-bold text-white/60 backdrop-blur-xl"
            >
              Exit
            </button>
          </div>
        </header>

        <main className="grid flex-1 place-items-center py-6 md:py-8">
          <div className="w-full max-w-5xl text-center">
            <div className="mx-auto mb-6 grid place-items-center md:mb-8">
              <PulseOrb state={orbState} intensity={isListening ? 1.5 : 1} />
            </div>

            <AnimatePresence mode="wait">
              {step && (
                <motion.div
                  key={step.step_id}
                  initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -20, filter: "blur(10px)" }}
                  transition={{ duration: 0.45, ease: "easeOut" }}
                  className="mx-auto max-w-3xl rounded-[1.75rem] border border-white/10 bg-white/[0.078] p-5 shadow-2xl shadow-black/10 backdrop-blur-2xl sm:rounded-[2rem] sm:p-6 md:p-8"
                >
                  <div className="mx-auto mb-4 flex w-fit items-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1.5">
                    <HeartPulse size={13} className="text-white/55" />
                    <p className="text-[10px] uppercase tracking-[0.25em] text-white/45">
                      {step.label || "Pulse"}
                    </p>
                  </div>

                  <h2 className="text-2xl font-black leading-tight sm:text-3xl md:text-5xl">
                    {step.title}
                  </h2>

                  {step.step_type === "breath" ? (
                    breathReady ? (
                      <BreathTimer
                        step={step}
                        setOrbState={setOrbState}
                        onDone={() => requestNextStep("")}
                      />
                    ) : (
                      <div className="mt-6">
                        <VoiceWave active={isSpeaking} soft />
                        <p className="mt-3 text-sm text-white/50">
                          Pulse is guiding the reset.
                        </p>
                      </div>
                    )
                  ) : step.expects_input ? (
                    <div className="mt-6">
                      <VoiceWave active={isListening || isSpeaking || isProcessing} soft />

                      <p className="mt-3 text-sm text-white/52">
                        {isSpeaking
                          ? "Listen first. Your turn comes right after."
                          : isListening
                          ? "Speak naturally. Pause when you feel complete."
                          : isProcessing
                          ? processingMessage || "Holding that gently..."
                          : SpeechRecognition
                          ? "Pulse will listen after the voice prompt."
                          : "Voice recognition is not available in this browser."}
                      </p>

                      <ProcessingWhisper message={isProcessing ? processingMessage : ""} />

                      {liveTranscript && (
                        <motion.div
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="mx-auto mt-5 max-w-2xl rounded-[1.5rem] border border-white/10 bg-black/15 p-4 text-left text-sm leading-6 text-white/75"
                        >
                          {liveTranscript}
                        </motion.div>
                      )}

                      <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
                        {!isListening ? (
                          <button
                            onClick={startListening}
                            disabled={isSpeaking || isProcessing}
                            className="inline-flex items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-black text-slate-950 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Mic size={16} />
                            Speak
                          </button>
                        ) : (
                          <button
                            onClick={stopListening}
                            className="inline-flex items-center justify-center gap-2 rounded-full bg-white/15 px-5 py-3 text-sm font-black text-white"
                          >
                            <Check size={16} />
                            I’m complete
                          </button>
                        )}

                        <button
                          onClick={() => requestNextStep("")}
                          disabled={isSpeaking || isListening || isProcessing}
                          className="inline-flex items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.06] px-5 py-3 text-sm font-bold text-white/60 disabled:opacity-40"
                        >
                          Continue
                          <ChevronRight size={15} />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-6">
                      <p className="mx-auto max-w-2xl text-sm leading-6 text-white/56">
                        {step.helper}
                      </p>

                      <ProcessingWhisper message={isProcessing ? processingMessage : ""} />

                      <button
                        onClick={() => requestNextStep("")}
                        disabled={isSpeaking || isProcessing}
                        className="mt-6 rounded-full bg-white px-5 py-3 text-sm font-black text-slate-950 disabled:opacity-40"
                      >
                        {step?.controls?.primary_label || "Continue"}
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="mx-auto mt-7 max-w-3xl md:mt-8">
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  animate={{ width: `${currentProgress}%` }}
                  transition={{ duration: 0.5 }}
                  className="h-full rounded-full bg-white/70"
                />
              </div>

              <div className="mt-4 flex items-center justify-between text-xs text-white/35">
                <span>{statusText}</span>
                <span>{currentProgress}% complete</span>
              </div>
            </div>
          </div>
        </main>

        <footer className="flex items-center justify-center gap-3 text-white/50">
          <button
            onClick={stopAllAudio}
            className="rounded-full border border-white/10 bg-white/[0.055] p-3 backdrop-blur-xl"
          >
            <Pause size={18} />
          </button>

          <button
            onClick={() =>
              step &&
              playBackendVoice(step, () => {
                if (step.expects_input) {
                  setOrbState("listening");
                  startListening();
                }
              })
            }
            className="rounded-full border border-white/10 bg-white/[0.055] p-3 backdrop-blur-xl"
          >
            <Volume2 size={18} />
          </button>
        </footer>
      </div>

      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, y: 30, x: "-50%" }}
            animate={{ opacity: 1, y: 0, x: "-50%" }}
            className="absolute bottom-5 left-1/2 z-30 w-[92%] max-w-xl rounded-[2rem] bg-white p-5 text-slate-900 shadow-2xl"
          >
            <h3 className="text-xl font-black">Your Pulse is ready.</h3>

            <p className="mt-1 text-sm text-slate-600">
              You created clarity, support direction, and a calmer next step.
            </p>

            <div className="mt-4 flex gap-3">
              <button
                onClick={() => onNavigate("founder")}
                className="flex-1 rounded-full bg-slate-900 px-4 py-3 text-sm font-bold text-white"
              >
                Founder View
              </button>

              <button
                onClick={() => onNavigate("qstp")}
                className="flex-1 rounded-full bg-slate-100 px-4 py-3 text-sm font-bold"
              >
                QSTP View
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export { PulseOrb, VoiceWave };
export const RitualScreen = SessionScreen;