"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useStore } from "@/lib/store";
import { api } from "@/lib/api";
import StarfieldBackground from "@/components/study/StarfieldBackground";
import WasteOverlay from "@/components/study/WasteOverlay";
import { SessionProvider } from "@/components/study/SessionProvider";
import FloatingTimer from "@/components/study/FloatingTimer";
import FloatingPomodoro from "@/components/study/FloatingPomodoro";
import HourglassCountdown from "@/components/study/HourglassCountdown";
import Onboarding from "@/components/study/Onboarding";
import SubjectSelect from "@/components/study/SubjectSelect";
import ChapterSelect from "@/components/study/ChapterSelect";
import Dashboard from "@/components/study/Dashboard";
import AnalyticsScreen from "@/components/study/AnalyticsScreen";
import PracticeScreen from "@/components/study/PracticeScreen";
import PracticeDetail from "@/components/study/PracticeDetail";
import PomodoroTimer from "@/components/study/PomodoroTimer";
import RevisionScheduler from "@/components/study/RevisionScheduler";
import StreakTracker from "@/components/study/StreakTracker";
import ToolsHub from "@/components/study/ToolsHub";
import Leaderboard from "@/components/study/Leaderboard";
import ExportPage from "@/components/study/ExportPage";
import StudyPlanGenerator from "@/components/study/StudyPlanGenerator";

export default function Home() {
  const screen = useStore((s) => s.screen);
  const setScreen = useStore((s) => s.setScreen);
  const setProfile = useStore((s) => s.setProfile);

  useEffect(() => {
    // register service worker for offline support
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    // check server availability first, then load profile
    import("@/lib/local-db").then(({ checkServerAvailability }) => {
      return checkServerAvailability();
    }).then(() => {
      return api.getProfile();
    }).then(({ profile }) => {
      setProfile(profile);
      setScreen(profile ? "subjects" : "onboarding");
    }).catch(() => setScreen("onboarding"));
  }, [setProfile, setScreen]);

  return (
    <SessionProvider>
      <StarfieldBackground />
      <WasteOverlay />
      <HourglassCountdown />
      <FloatingTimer />
      <FloatingPomodoro />

      <AnimatePresence mode="wait">
        {screen === "loading" && (
          <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex min-h-screen items-center justify-center"
          >
            <div className="flex flex-col items-center gap-3">
              <div className="h-10 w-10 animate-spin rounded-full border-2 border-emerald-500/30 border-t-emerald-400" />
              <span className="text-sm text-muted-foreground">Booting StudyForge…</span>
            </div>
          </motion.div>
        )}

        {screen === "onboarding" && (
          <motion.div key="onboarding" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Onboarding />
          </motion.div>
        )}

        {screen === "subjects" && (
          <motion.div key="subjects" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <SubjectSelect />
          </motion.div>
        )}

        {screen === "chapters" && (
          <motion.div key="chapters" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <ChapterSelect />
          </motion.div>
        )}

        {screen === "dashboard" && (
          <motion.div key="dashboard" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Dashboard />
          </motion.div>
        )}

        {screen === "analytics" && (
          <motion.div key="analytics" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <AnalyticsScreen />
          </motion.div>
        )}

        {screen === "practice" && (
          <motion.div key="practice" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <PracticeScreen />
          </motion.div>
        )}

        {screen === "practiceDetail" && (
          <motion.div key="practiceDetail" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <PracticeDetail />
          </motion.div>
        )}

        {screen === "streak" && (
          <motion.div key="streak" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <StreakTracker />
          </motion.div>
        )}

        {screen === "revision" && (
          <motion.div key="revision" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <RevisionScheduler />
          </motion.div>
        )}

        {screen === "pomodoro" && (
          <motion.div key="pomodoro" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <PomodoroTimer />
          </motion.div>
        )}

        {screen === "tools" && (
          <motion.div key="tools" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <ToolsHub />
          </motion.div>
        )}

        {screen === "leaderboard" && (
          <motion.div key="leaderboard" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Leaderboard />
          </motion.div>
        )}

        {screen === "export" && (
          <motion.div key="export" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <ExportPage />
          </motion.div>
        )}

        {screen === "plan" && (
          <motion.div key="plan" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <StudyPlanGenerator />
          </motion.div>
        )}
      </AnimatePresence>
    </SessionProvider>
  );
}
