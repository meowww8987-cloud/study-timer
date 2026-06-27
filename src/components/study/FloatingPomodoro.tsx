"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Coffee, Maximize2, Minimize2, Pause, Play, RotateCcw, SkipForward, Timer, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { api } from "@/lib/api";
import { soundBreakStart, soundComplete, soundFocusStart } from "@/lib/sound";
import { toast } from "sonner";

function fmtMMSS(s: number): string {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export default function FloatingPomodoro() {
  const pomo = useStore((s) => s.pomodoro);
  const pomoTick = useStore((s) => s.pomoTick);
  const pomoPause = useStore((s) => s.pomoPause);
  const pomoResume = useStore((s) => s.pomoResume);
  const pomoSkip = useStore((s) => s.pomoSkip);
  const pomoReset = useStore((s) => s.pomoReset);
  const pomoDismiss = useStore((s) => s.pomoDismiss);
  const pomoExpand = useStore((s) => s.pomoExpand);
  const bumpStats = useStore((s) => s.bumpStats);
  const profile = useStore((s) => s.profile);
  const selectedSubject = useStore((s) => s.selectedSubject);
  const selectedChapter = useStore((s) => s.selectedChapter);

  // track previous phase to detect transitions
  const prevPhaseRef = useRef(pomo.phase);
  const loggedRef = useRef(false);

  // global tick — runs at app root so it persists across all pages
  useEffect(() => {
    if (!pomo.active || !pomo.running) return;
    const id = setInterval(() => pomoTick(), 1000);
    return () => clearInterval(id);
  }, [pomo.active, pomo.running, pomo.phase, pomoTick]);

  // detect phase transitions → play sounds + log sessions
  useEffect(() => {
    if (prevPhaseRef.current !== pomo.phase) {
      if (pomo.phase === "break" || pomo.phase === "longBreak") {
        soundComplete();
        soundBreakStart();
        // log the focus session that just ended
        if (!loggedRef.current && profile) {
          loggedRef.current = true;
          void api.logSession({
            subjectId: selectedSubject?.id,
            subjectName: selectedSubject?.name,
            chapterId: selectedChapter?.id,
            chapterName: selectedChapter?.name,
            itemKind: "pomodoro",
            startTime: new Date(Date.now() - pomo.focusDuration * 1000).toISOString(),
            endTime: new Date().toISOString(),
            duration: pomo.focusDuration,
            wastedTime: 0,
          }).then(() => bumpStats()).catch(console.error);
        }
        toast.success("Focus session complete! Take a break.", { duration: 4000 });
      } else if (pomo.phase === "focus" && prevPhaseRef.current !== "idle") {
        soundFocusStart();
        loggedRef.current = false;
        toast("Break over — back to focus!", { duration: 3000 });
      }
      prevPhaseRef.current = pomo.phase;
    }
  }, [pomo.phase, pomo.focusDuration, profile, selectedSubject, selectedChapter, bumpStats]);

  if (!pomo.active) return null;

  const isFocus = pomo.phase === "focus";
  const color = isFocus ? "#34d399" : pomo.phase === "longBreak" ? "#f59e0b" : "#22d3ee";
  const label = isFocus ? "Focusing" : pomo.phase === "longBreak" ? "Long Break" : "Break";
  const totalDuration = isFocus ? pomo.focusDuration : pomo.phase === "longBreak" ? pomo.longBreakDuration : pomo.breakDuration;
  const pct = totalDuration > 0 ? (pomo.secondsLeft / totalDuration) * 100 : 100;

  // mini ring for collapsed view
  const r = 16;
  const c = 2 * Math.PI * r;
  const ringOffset = c * (1 - pct / 100);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ x: 120, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 120, opacity: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
        className="fixed bottom-4 right-4 z-[60]"
      >
        {pomo.expanded ? (
          // expanded panel
          <div className="w-72 overflow-hidden rounded-2xl border border-border bg-card/95 shadow-2xl backdrop-blur-2xl" style={{ borderColor: `${color}44` }}>
            <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
              <div className="flex items-center gap-2">
                <Timer className="h-4 w-4" style={{ color }} />
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color }}>{label}</span>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => pomoExpand(false)} className="text-muted-foreground hover:text-foreground"><Minimize2 className="h-3.5 w-3.5" /></button>
                <button onClick={pomoDismiss} className="text-muted-foreground hover:text-rose-500"><X className="h-3.5 w-3.5" /></button>
              </div>
            </div>

            {/* big timer */}
            <div className="px-4 py-4 text-center">
              <div className="font-mono text-5xl font-black tabular-nums" style={{ color }}>
                {fmtMMSS(pomo.secondsLeft)}
              </div>
              <div className="mt-1 text-[10px] text-muted-foreground">
                Pomodoro #{pomo.completedFocus + (isFocus ? 1 : 0)}
              </div>
              {/* progress bar */}
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-border">
                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, backgroundColor: color }} />
              </div>
              {/* cycle dots */}
              <div className="mt-2 flex justify-center gap-1">
                {Array.from({ length: pomo.longBreakEvery }).map((_, i) => (
                  <div key={i} className={`h-1.5 w-1.5 rounded-full ${i < pomo.completedFocus % pomo.longBreakEvery ? "" : ""}`} style={{ backgroundColor: i < (pomo.completedFocus % pomo.longBreakEvery || (pomo.completedFocus > 0 && pomo.completedFocus % pomo.longBreakEvery === 0 ? pomo.longBreakEvery : 0)) ? color : "rgba(255,255,255,0.15)" }} />
                ))}
              </div>
            </div>

            {/* controls */}
            <div className="flex gap-1.5 px-4 pb-4">
              {pomo.running ? (
                <button onClick={pomoPause} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border py-2 text-xs font-bold text-foreground transition-colors hover:bg-accent">
                  <Pause className="h-3.5 w-3.5" /> Pause
                </button>
              ) : (
                <button onClick={pomoResume} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold text-black transition-transform hover:scale-[1.02]" style={{ background: color }}>
                  <Play className="h-3.5 w-3.5 fill-current" /> Resume
                </button>
              )}
              <button onClick={pomoSkip} className="flex items-center justify-center rounded-lg border border-border px-3 py-2 text-xs font-bold text-foreground transition-colors hover:bg-accent" title="Skip phase">
                <SkipForward className="h-3.5 w-3.5" />
              </button>
              <button onClick={pomoReset} className="flex items-center justify-center rounded-lg border border-border px-3 py-2 text-xs font-bold text-foreground transition-colors hover:bg-accent" title="Reset">
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          // collapsed mini badge
          <button
            onClick={() => pomoExpand(true)}
            className="relative flex items-center gap-2 rounded-full border bg-card/95 py-2 pl-2 pr-3 shadow-2xl backdrop-blur-xl transition-transform hover:scale-105"
            style={{ borderColor: `${color}66` }}
          >
            <div className="relative flex h-10 w-10 items-center justify-center">
              <svg className="h-10 w-10 -rotate-90" viewBox="0 0 40 40">
                <circle cx="20" cy="20" r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="3" />
                <circle cx="20" cy="20" r={r} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={ringOffset} style={{ transition: "stroke-dashoffset 0.5s linear" }} />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                {isFocus ? <Timer className="h-4 w-4" style={{ color }} /> : <Coffee className="h-4 w-4" style={{ color }} />}
              </div>
            </div>
            <div className="text-left">
              <div className="font-mono text-sm font-black tabular-nums" style={{ color }}>{fmtMMSS(pomo.secondsLeft)}</div>
              <div className="text-[8px] font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
            </div>
            <Maximize2 className="h-3 w-3 text-muted-foreground" />
          </button>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
