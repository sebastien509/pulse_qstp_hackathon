import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FounderDashboard, QSTPDashboard, StartupDetail } from "./components.jsx";
import { SessionScreen } from "./SessionScreen.operator.jsx";
import { mockAIResult, startups } from "../1/mock.js";

export default function App() {
  const [screen, setScreen] = useState("session");
  const [pulse, setPulse] = useState(mockAIResult);
  const [selectedStartupId, setSelectedStartupId] = useState(1);

  const selectedStartup = useMemo(
    () => startups.find((s) => s.id === selectedStartupId) || startups[0],
    [selectedStartupId]
  );

  const navigate = (next) => setScreen(next);

  const selectStartup = (id) => {
    setSelectedStartupId(id);
    setScreen("startup");
  };

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={screen}
        initial={{ opacity: 0, filter: "blur(8px)" }}
        animate={{ opacity: 1, filter: "blur(0px)" }}
        exit={{ opacity: 0, filter: "blur(8px)" }}
        transition={{ duration: 0.25 }}
      >
        {screen === "session" && (
          <SessionScreen
            startupId={selectedStartupId}
            onComplete={setPulse}
            onNavigate={navigate}
          />
        )}

        {screen === "founder" && (
          <FounderDashboard pulse={pulse} onNavigate={navigate} />
        )}

        {screen === "qstp" && (
          <QSTPDashboard
            pulse={pulse}
            onNavigate={navigate}
            onSelectStartup={selectStartup}
          />
        )}

        {screen === "startup" && (
          <StartupDetail
            startup={selectedStartup}
            pulse={pulse}
            onNavigate={navigate}
          />
        )}
      </motion.div>
    </AnimatePresence>
  );
}
