"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Coffee,
  Flame,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Timer,
  Zap,
} from "lucide-react";
import { api, fmtDurationShort } from "@/lib/api";
import { useStore } from "@/lib/store";
import { toast } from "sonner";
import TopBar from "./TopBar";
import {
  soundBreakStart,
  soundComplete,
  soundFocusStart,
  unlockAudio,
} from "@/lib/sound";

type Mode = "focus" | "break";

const FOCUS_COLOR = "#10b981"; // emerald-500
const BREAK_COLOR = "#22d3ee"; // cyan-400
const LONG_BREAK_COLOR = "#f59e0b"; // amber-400

interface Settings {
  focus: number; // minutes
  break: number; // minutes
  longBreak: number; // minutes
  longBreakEvery: number; // # of pomodoros before a long break
}

const DEFAULT_SETTINGS: Settings = {
  focus: 25,
  break: 5,
  longBreak: 15,
  longBreakEvery: 4,
};

function fmtMMSS(total: number): string {
  const s = Math.max(0, Math.floor(total));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export default function PomodoroTimer() {
  const setScreen = useStore((s) => s.setScreen);
  const selectedSubject = useStore((s) => s.selectedSubject);
  const selectedChapter = useStore((s) => s.selectedChapter);
  const bumpStats = useStore((s) => s.bumpStats);
  const statsRev = useStore((s) => s.statsRev);

  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [mode, setMode] = useState<Mode>("focus");
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_SETTINGS.focus * 60);
  const [running, setRunning] = useState(false);
  const [cycle, setCycle] = useState(1); // current pomodoro number, starts at #1
  const [completedInSet, setCompletedInSet] = useState(0); // 0..longBreakEvery, resets after long break
  const [longBreakActive, setLongBreakActive] = useState(false);
  const [todayCount, setTodayCount] = useState(0);
  const [todayFocusSeconds, setTodayFocusSeconds] = useState(0);

  // refs to avoid stale closures in the interval callback
  const modeRef = useRef(mode);
  const cycleRef = useRef(cycle);
  const completedRef = useRef(completedInSet);
  const settingsRef = useRef(settings);
  const runningRef = useRef(running);
  const longBreakRef = useRef(longBreakActive);
  const sessionStartRef = useRef<string | null>(null);

  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { cycleRef.current = cycle; }, [cycle]);
  useEffect(() => { completedRef.current = completedInSet; }, [completedInSet]);
  useEffect(() => { settingsRef.current = settings; }, [settings]);
  useEffect(() => { runningRef.current = running; }, [running]);
  useEffect(() => { longBreakRef.current = longBreakActive; }, [longBreakActive]);

  // ===== fetch today's pomodoro stats =====
  const fetchStats = useCallback(async () => {
    try {
      const { sessions } = await api.getSessions(1);
      const today = new Date().toISOString().slice(0, 10);
      const pomo = sessions.filter(
        (s) => s.itemKind === "pomodoro" && s.date === today
      );
      setTodayCount(pomo.length);
      setTodayFocusSeconds(pomo.reduce((a, s) => a + s.duration, 0));
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    // defer to avoid synchronous setState-in-effect lint (setState happens after await)
    queueMicrotask(() => void fetchStats());
  }, [fetchStats, statsRev]);

  // total duration for the currently active mode
  const totalSeconds = (
    mode === "focus"
      ? settings.focus
      : longBreakActive
      ? settings.longBreak
      : settings.break
  ) * 60;

  // ===== completion handler (also used by Skip) =====
  const handleComplete = useCallback(
    async (skipped = false) => {
      const curMode = modeRef.current;
      const curSettings = settingsRef.current;
      const curCycle = cycleRef.current;
      const curCompleted = completedRef.current;
      const startTime = sessionStartRef.current;

      if (curMode === "focus") {
        const newCompleted = curCompleted + 1;
        const isLongBreak = newCompleted % curSettings.longBreakEvery === 0;
        const breakDuration = isLongBreak ? curSettings.longBreak : curSettings.break;

        // IMMEDIATE state updates so the next tick doesn't re-trigger us
        setCompletedInSet(newCompleted);
        setLongBreakActive(isLongBreak);
        setMode("break");
        setSecondsLeft(breakDuration * 60);
        sessionStartRef.current = null;

        soundComplete();
        soundBreakStart();

        if (skipped) {
          toast(`Skipped Pomodoro #${curCycle}`, {
            description: `Moving into a ${breakDuration}-min break.`,
          });
        } else {
          toast.success(`Pomodoro #${curCycle} complete! 🍅`, {
            description: isLongBreak
              ? `Awesome! Take a long ${curSettings.longBreak}-min break.`
              : `Break time — ${curSettings.break} min. Relax!`,
          });
        }

        // log session ONLY when focus actually completed (not skipped)
        if (!skipped) {
          const startISO =
            startTime ||
            new Date(Date.now() - curSettings.focus * 60 * 1000).toISOString();
          const duration = Math.max(
            1,
            Math.round((Date.now() - new Date(startISO).getTime()) / 1000)
          );
          try {
            await api.logSession({
              subjectId: selectedSubject?.id,
              subjectName: selectedSubject?.name,
              chapterId: selectedChapter?.id,
              chapterName: selectedChapter?.name,
              itemKind: "pomodoro",
              startTime: startISO,
              endTime: new Date().toISOString(),
              duration,
              wastedTime: 0,
            });
            bumpStats();
            void fetchStats();
          } catch (e) {
            console.error("pomodoro log failed", e);
            toast.error("Could not log pomodoro session");
          }
        }
      } else {
        // break ended → switch back to focus
        soundFocusStart();
        setLongBreakActive(false);
        setMode("focus");
        setCycle((c) => c + 1);
        setSecondsLeft(curSettings.focus * 60);
        sessionStartRef.current = null;

        if (skipped) {
          toast(`Skipped break`, {
            description: `Starting Pomodoro #${curCycle + 1}.`,
          });
        } else {
          toast(`Break over — back to focus!`, {
            description: `Starting Pomodoro #${curCycle + 1}.`,
          });
        }
      }
    },
    [bumpStats, fetchStats, selectedSubject, selectedChapter]
  );

  const handleCompleteRef = useRef(handleComplete);
  useEffect(() => {
    handleCompleteRef.current = handleComplete;
  }, [handleComplete]);

  // ===== tick interval =====
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          queueMicrotask(() => void handleCompleteRef.current(false));
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  // ===== actions =====
  function toggleRunning() {
    unlockAudio();
    if (!running && mode === "focus" && !sessionStartRef.current) {
      sessionStartRef.current = new Date().toISOString();
    }
    setRunning((r) => !r);
  }

  function skip() {
    if (running) {
      queueMicrotask(() => void handleCompleteRef.current(true));
    } else {
      void handleCompleteRef.current(true);
    }
  }

  function reset() {
    setRunning(false);
    sessionStartRef.current = null;
    const t =
      (mode === "focus"
        ? settings.focus
        : longBreakActive
        ? settings.longBreak
        : settings.break) * 60;
    setSecondsLeft(t);
  }

  function resetAll() {
    setRunning(false);
    sessionStartRef.current = null;
    setMode("focus");
    setCycle(1);
    setCompletedInSet(0);
    setLongBreakActive(false);
    setSecondsLeft(settings.focus * 60);
    toast("Reset to Pomodoro #1");
  }

  function switchMode(newMode: Mode) {
    if (running) {
      if (!confirm("Switch mode? The current timer will be discarded.")) return;
    }
    setRunning(false);
    sessionStartRef.current = null;
    setMode(newMode);
    if (newMode === "focus") {
      setSecondsLeft(settings.focus * 60);
    } else {
      // manual switch → regular break, not long
      setLongBreakActive(false);
      setSecondsLeft(settings.break * 60);
    }
  }

  function updateSetting<K extends keyof Settings>(key: K, value: number) {
    setSettings((prev) => {
      const next = { ...prev, [key]: value };
      // if idle, reflect the new duration in the current timer
      if (!runningRef.current) {
        if (mode === "focus" && key === "focus") {
          setSecondsLeft(value * 60);
        } else if (mode === "break" && !longBreakActive && key === "break") {
          setSecondsLeft(value * 60);
        } else if (mode === "break" && longBreakActive && key === "longBreak") {
          setSecondsLeft(value * 60);
        }
      }
      return next;
    });
  }

  const accent =
    mode === "focus"
      ? FOCUS_COLOR
      : longBreakActive
      ? LONG_BREAK_COLOR
      : BREAK_COLOR;
  const modeLabel =
    mode === "focus" ? "Focusing" : longBreakActive ? "Long Break" : "Break time";
  const dotsTotal = settings.longBreakEvery;
  const dotsFilled = completedInSet % dotsTotal;

  return (
    <div className="relative flex min-h-screen flex-col">
      {/* mode-tinted ambient background */}
      <motion.div
        className="pointer-events-none fixed inset-0 -z-10"
        animate={{
          background:
            mode === "focus"
              ? "radial-gradient(60rem 60rem at 50% -10%, rgba(16,185,129,0.12), transparent 60%)"
              : longBreakActive
              ? "radial-gradient(60rem 60rem at 50% -10%, rgba(245,158,11,0.10), transparent 60%)"
              : "radial-gradient(60rem 60rem at 50% -10%, rgba(34,211,238,0.10), transparent 60%)",
        }}
        transition={{ duration: 0.8 }}
      />

      <TopBar
        onBack={() => setScreen("tools")}
        crumbs={[
          { label: "Tools", onClick: () => setScreen("tools") },
          { label: "Pomodoro" },
        ]}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 text-center sm:mb-8"
        >
          <div
            className="flex items-center justify-center gap-2 text-xs font-semibold uppercase tracking-widest"
            style={{ color: accent }}
          >
            <Timer className="h-4 w-4" /> Pomodoro Timer
          </div>
          <h1 className="mt-2 text-3xl font-black sm:text-4xl">
            Focus. Breathe. <span style={{ color: accent }}>Repeat.</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {settings.focus}-minute focus sprints with {settings.break}-min breaks. After{" "}
            {settings.longBreakEvery} pomodoros, take a longer {settings.longBreak}-min rest.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.5fr_1fr]">
          {/* ===== main timer card ===== */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-strong relative overflow-hidden rounded-3xl p-6 sm:p-8"
          >
            <div
              className="pointer-events-none absolute -top-20 left-1/2 h-48 w-96 -translate-x-1/2 rounded-full blur-3xl"
              style={{ backgroundColor: accent, opacity: 0.18 }}
            />

            {/* mode tabs */}
            <div className="relative mb-6 flex justify-center">
              <div className="inline-flex rounded-2xl border border-border bg-card/40 p-1">
                <ModeTab
                  active={mode === "focus"}
                  onClick={() => switchMode("focus")}
                  color={FOCUS_COLOR}
                  icon={<Zap className="h-3.5 w-3.5" />}
                  label="Focus"
                />
                <ModeTab
                  active={mode === "break"}
                  onClick={() => switchMode("break")}
                  color={BREAK_COLOR}
                  icon={<Coffee className="h-3.5 w-3.5" />}
                  label="Break"
                />
              </div>
            </div>

            {/* cycle dots + mode label */}
            <div className="relative mb-6 flex flex-col items-center gap-2">
              <div className="flex items-center gap-1.5">
                {Array.from({ length: dotsTotal }).map((_, i) => (
                  <motion.div
                    key={i}
                    initial={false}
                    animate={{
                      scale: i < dotsFilled ? 1.15 : 1,
                    }}
                    transition={{ duration: 0.3 }}
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor:
                        i < dotsFilled ? accent : "rgba(255,255,255,0.12)",
                      boxShadow: i < dotsFilled ? `0 0 8px ${accent}` : "none",
                    }}
                  />
                ))}
              </div>
              <AnimatePresence mode="wait">
                <motion.div
                  key={mode + (longBreakActive ? "-long" : "")}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                  className="text-center"
                >
                  <div
                    className="text-xs font-bold uppercase tracking-widest"
                    style={{ color: accent }}
                  >
                    {modeLabel}
                  </div>
                  <div className="mt-0.5 text-sm text-muted-foreground">
                    Pomodoro #{cycle}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* big timer ring */}
            <div className="relative flex justify-center">
              <TimerRing
                seconds={secondsLeft}
                total={totalSeconds}
                color={accent}
                running={running}
              />
            </div>

            {/* long break banner */}
            <AnimatePresence>
              {longBreakActive && mode === "break" && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, height: 0 }}
                  animate={{ opacity: 1, scale: 1, height: "auto" }}
                  exit={{ opacity: 0, scale: 0.95, height: 0 }}
                  className="mt-5 overflow-hidden"
                >
                  <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm font-bold text-amber-300">
                    <Flame className="h-4 w-4" />
                    Long break! You've completed {settings.longBreakEvery} pomodoros —
                    rest up.
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* controls */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={toggleRunning}
                className="flex items-center gap-2 rounded-2xl px-7 py-3 text-sm font-bold text-emerald-950 shadow-lg transition-transform"
                style={{
                  background: `linear-gradient(135deg, ${accent}, ${accent}cc)`,
                  boxShadow: `0 8px 24px ${accent}40`,
                }}
              >
                {running ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                {running ? "Pause" : "Start"}
              </motion.button>
              <button
                onClick={skip}
                className="flex items-center gap-1.5 rounded-2xl border border-border bg-card/40 px-4 py-3 text-sm font-bold text-muted-foreground transition-colors hover:bg-card/70 hover:text-foreground"
              >
                <SkipForward className="h-4 w-4" /> Skip
              </button>
              <button
                onClick={reset}
                className="flex items-center gap-1.5 rounded-2xl border border-border bg-card/40 px-4 py-3 text-sm font-bold text-muted-foreground transition-colors hover:bg-card/70 hover:text-foreground"
              >
                <RotateCcw className="h-4 w-4" /> Reset
              </button>
            </div>

            {/* keyboard hint */}
            <div className="mt-4 text-center text-[10px] text-muted-foreground">
              <kbd className="rounded bg-card/60 px-1.5 py-0.5 font-mono">Space</kbd> start
              / pause
              <span className="mx-2 text-muted-foreground/30">·</span>
              <kbd className="rounded bg-card/60 px-1.5 py-0.5 font-mono">S</kbd> skip
              <span className="mx-2 text-muted-foreground/30">·</span>
              <kbd className="rounded bg-card/60 px-1.5 py-0.5 font-mono">R</kbd> reset
            </div>
          </motion.div>

          {/* ===== right column ===== */}
          <div className="space-y-5">
            {/* stats */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              className="glass-strong rounded-3xl p-6"
            >
              <div className="mb-4 flex items-center gap-2">
                <Flame className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-bold uppercase tracking-wider">
                  Today's Progress
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <StatTile
                  icon={<Flame className="h-4 w-4" />}
                  label="Pomodoros"
                  value={todayCount}
                  color={FOCUS_COLOR}
                />
                <StatTile
                  icon={<Timer className="h-4 w-4" />}
                  label="Focus Time"
                  value={fmtDurationShort(todayFocusSeconds)}
                  color={BREAK_COLOR}
                />
              </div>
              {/* set progress bar */}
              <div className="mt-4 rounded-2xl border border-border bg-card/30 p-3">
                <div className="mb-2 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <span>Set Progress</span>
                  <span>
                    {dotsFilled}/{dotsTotal}
                  </span>
                </div>
                <div className="flex gap-1.5">
                  {Array.from({ length: dotsTotal }).map((_, i) => (
                    <div
                      key={i}
                      className="h-1.5 flex-1 rounded-full transition-colors"
                      style={{
                        backgroundColor:
                          i < dotsFilled
                            ? FOCUS_COLOR
                            : "rgba(255,255,255,0.1)",
                      }}
                    />
                  ))}
                </div>
              </div>
            </motion.div>

            {/* settings */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="glass-strong rounded-3xl p-6"
            >
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Timer className="h-4 w-4 text-cyan-400" />
                  <h3 className="text-sm font-bold uppercase tracking-wider">
                    Durations
                  </h3>
                </div>
                <button
                  onClick={resetAll}
                  className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground transition-colors hover:text-rose-400"
                >
                  Reset All
                </button>
              </div>
              <div className="space-y-4">
                <SettingSlider
                  label="Focus"
                  value={settings.focus}
                  min={5}
                  max={60}
                  step={5}
                  onChange={(v) => updateSetting("focus", v)}
                  color={FOCUS_COLOR}
                />
                <SettingSlider
                  label="Short Break"
                  value={settings.break}
                  min={1}
                  max={20}
                  step={1}
                  onChange={(v) => updateSetting("break", v)}
                  color={BREAK_COLOR}
                />
                <SettingSlider
                  label="Long Break"
                  value={settings.longBreak}
                  min={5}
                  max={45}
                  step={5}
                  onChange={(v) => updateSetting("longBreak", v)}
                  color={LONG_BREAK_COLOR}
                />
                <SettingSlider
                  label="Long Break Every"
                  value={settings.longBreakEvery}
                  min={2}
                  max={8}
                  step={1}
                  onChange={(v) => updateSetting("longBreakEvery", v)}
                  color="#a78bfa"
                />
              </div>
              <p className="mt-4 text-[11px] text-muted-foreground">
                Tip: classic Pomodoro is 25/5/15 with a long break every 4 sessions.
              </p>
            </motion.div>

            {/* current selection */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="glass rounded-2xl p-5"
            >
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                Logging To
              </div>
              <div className="mt-1 flex items-center gap-2">
                {selectedSubject ? (
                  <>
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: selectedSubject.color }}
                    />
                    <span className="text-sm font-bold">
                      {selectedSubject.name}
                    </span>
                    {selectedChapter && (
                      <span className="truncate text-xs text-muted-foreground">
                        · {selectedChapter.name}
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-sm text-muted-foreground">
                    No subject selected
                  </span>
                )}
              </div>
              <button
                onClick={() => setScreen("subjects")}
                className="mt-2 text-xs font-bold text-emerald-400 transition-colors hover:text-emerald-300"
              >
                {selectedSubject ? "Change" : "Select a subject →"}
              </button>
            </motion.div>
          </div>
        </div>
      </main>

      {/* sticky footer */}
      <footer className="sticky bottom-0 z-20 mt-auto border-t border-border bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Timer className="h-3.5 w-3.5 text-emerald-400" />
            <span className="hidden sm:inline">StudyForge Pomodoro</span>
            <span className="sm:hidden">Pomodoro</span>
          </div>
          <button
            onClick={() => setScreen("dashboard")}
            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-500 transition-colors hover:bg-emerald-500/20"
          >
            Back to Dashboard
          </button>
        </div>
      </footer>

      <KeyboardShortcuts onToggle={toggleRunning} onSkip={skip} onReset={reset} />
    </div>
  );
}

// ===== TimerRing =====
function TimerRing({
  seconds,
  total,
  color,
  running,
}: {
  seconds: number;
  total: number;
  color: string;
  running: boolean;
}) {
  const r = 110;
  const c = 2 * Math.PI * r;
  const pct = total > 0 ? seconds / total : 0;
  const offset = c * (1 - pct);

  return (
    <div className="relative h-64 w-64 sm:h-72 sm:w-72">
      <svg className="h-full w-full -rotate-90" viewBox="0 0 240 240">
        {/* background track */}
        <circle
          cx="120"
          cy="120"
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="12"
        />
        {/* pulsing halo when running */}
        <AnimatePresence>
          {running && (
            <motion.circle
              cx="120"
              cy="120"
              r={r}
              fill="none"
              stroke={color}
              strokeLinecap="round"
              initial={{ opacity: 0.15, strokeWidth: 14 }}
              animate={{
                opacity: [0.15, 0.45, 0.15],
                strokeWidth: [14, 22, 14],
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
              style={{ filter: "blur(6px)" }}
            />
          )}
        </AnimatePresence>
        {/* main progress ring */}
        <motion.circle
          cx="120"
          cy="120"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={c}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.4, ease: "linear" }}
          style={{ filter: `drop-shadow(0 0 12px ${color})` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={color}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.1 }}
            transition={{ duration: 0.3 }}
          >
            <div
              className="font-mono text-5xl font-black tabular-nums sm:text-6xl"
              style={{ color }}
            >
              {fmtMMSS(seconds)}
            </div>
          </motion.div>
        </AnimatePresence>
        <div className="mt-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
          {running ? "in progress" : "paused"}
        </div>
      </div>
    </div>
  );
}

// ===== ModeTab =====
function ModeTab({
  active,
  onClick,
  color,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  color: string;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className="relative flex items-center gap-1.5 rounded-xl px-5 py-2 text-sm font-bold transition-colors"
      style={{ color: active ? "#0a0e14" : "rgba(255,255,255,0.6)" }}
    >
      {active && (
        <motion.div
          layoutId="pomodoroModeTab"
          className="absolute inset-0 rounded-xl"
          style={{ background: `linear-gradient(135deg, ${color}, ${color}cc)` }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
        />
      )}
      <span className="relative z-10 flex items-center gap-1.5">
        {icon}
        {label}
      </span>
    </button>
  );
}

// ===== StatTile =====
function StatTile({
  icon,
  label,
  value,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  color: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-border bg-card/30 p-4">
      <div
        className="absolute -right-4 -top-4 h-16 w-16 rounded-full blur-2xl"
        style={{ backgroundColor: color, opacity: 0.2 }}
      />
      <div className="relative flex items-center gap-1.5" style={{ color }}>
        {icon}
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
      </div>
      <div className="relative mt-1 font-mono text-2xl font-black" style={{ color }}>
        {value}
      </div>
    </div>
  );
}

// ===== SettingSlider =====
function SettingSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  color,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  color: string;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="font-semibold text-muted-foreground">{label}</span>
        <span className="font-mono font-bold" style={{ color }}>
          {value} min
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-full outline-none"
        style={{
          background: `linear-gradient(to right, ${color} 0%, ${color} ${pct}%, rgba(255,255,255,0.1) ${pct}%, rgba(255,255,255,0.1) 100%)`,
          accentColor: color,
        }}
      />
    </div>
  );
}

// ===== KeyboardShortcuts =====
function KeyboardShortcuts({
  onToggle,
  onSkip,
  onReset,
}: {
  onToggle: () => void;
  onSkip: () => void;
  onReset: () => void;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName.toLowerCase() || "";
      // never fire while typing in inputs / editable areas
      if (
        tag === "input" ||
        tag === "textarea" ||
        tag === "select" ||
        target?.isContentEditable
      ) {
        return;
      }
      if (e.code === "Space") {
        // if a button is focused, let it handle Space (click)
        if (tag === "button") return;
        e.preventDefault();
        onToggle();
      } else if (
        (e.key === "s" || e.key === "S") &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        onSkip();
      } else if (
        (e.key === "r" || e.key === "R") &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        onReset();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onToggle, onSkip, onReset]);
  return null;
}
