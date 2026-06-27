"use client";

import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, Pause, Play, Square, Skull } from "lucide-react";
import { useStore } from "@/lib/store";
import { api, fmtClock } from "@/lib/api";
import { toast } from "sonner";

export default function StudyTimer({ chapterColor }: { chapterColor: string }) {
  const study = useStore((s) => s.study);
  const startSession = useStore((s) => s.startSession);
  const stopSession = useStore((s) => s.stopSession);
  const tick = useStore((s) => s.tick);
  const setMode = useStore((s) => s.setMode);
  const toggleMode = useStore((s) => s.toggleMode);
  const selectedChapter = useStore((s) => s.selectedChapter);
  const selectedSubject = useStore((s) => s.selectedSubject);
  const bumpStats = useStore((s) => s.bumpStats);
  const bumpChapters = useStore((s) => s.bumpChapters);

  // tick every second while running
  useEffect(() => {
    if (!study.running) return;
    const id = setInterval(() => tick(), 1000);
    return () => clearInterval(id);
  }, [study.running, tick]);

  // also tick when mode changes (so the interval restarts cleanly)
  useEffect(() => {
    if (!study.running) return;
    tick();
  }, [study.mode, tick]);

  function handleStart() {
    if (!selectedChapter || !selectedSubject) return;
    startSession({
      chapterId: selectedChapter.id,
      chapterName: selectedChapter.name,
      subjectId: selectedSubject.id,
      subjectName: selectedSubject.name,
    });
    toast.success("Study session started — stay focused!");
  }

  async function handleStop() {
    const snap = stopSession();
    if (!snap.sessionStartISO) return;
    if (snap.studySeconds === 0 && snap.wasteSeconds === 0) {
      toast("Empty session — nothing logged.");
      return;
    }
    try {
      await api.logSession({
        subjectId: snap.sessionSubjectId || undefined,
        subjectName: snap.sessionSubjectName || undefined,
        chapterId: snap.sessionChapterId || undefined,
        chapterName: snap.sessionChapterName || undefined,
        startTime: snap.sessionStartISO,
        endTime: new Date().toISOString(),
        duration: snap.studySeconds,
        wastedTime: snap.wasteSeconds,
      });
      const productive = fmtClock(snap.studySeconds);
      const wasted = fmtClock(snap.wasteSeconds);
      toast.success(`Session saved · Studied ${productive} · Wasted ${wasted}`, {
        description: snap.sessionChapterName || undefined,
      });
      bumpStats();
      bumpChapters();
    } catch (e) {
      console.error(e);
      toast.error("Failed to save session");
    }
  }

  const wasting = study.running && study.mode === "waste";

  return (
    <div
      className={`glass-strong relative overflow-hidden rounded-2xl p-6 transition-colors ${
        wasting ? "border-rose-500/60" : "border-emerald-500/30"
      }`}
    >
      <div
        className={`absolute -right-10 -top-10 h-40 w-40 rounded-full blur-3xl transition-colors ${
          wasting ? "bg-rose-500/40 anim-pulse-danger" : "bg-emerald-500/20"
        }`}
      />
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className={`flex h-2.5 w-2.5 rounded-full ${
              wasting ? "bg-rose-400 animate-pulse" : study.running ? "bg-emerald-400 animate-pulse" : "bg-muted-foreground/40"
            }`}
          />
          <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
            {wasting ? "Wasting time" : study.running ? "Studying" : "Study Timer"}
          </span>
        </div>
        {study.running && (
          <span className="rounded-full bg-white/5 px-3 py-1 text-[11px] font-medium text-muted-foreground">
            {study.sessionChapterName}
          </span>
        )}
      </div>

      {/* dual counters */}
      <div className="grid grid-cols-2 gap-3">
        <CounterCell
          label="Productive"
          value={fmtClock(study.studySeconds)}
          active={study.running && study.mode === "study"}
          color="#34d399"
        />
        <CounterCell
          label="Wasted"
          value={fmtClock(study.wasteSeconds)}
          active={study.running && study.mode === "waste"}
          color="#fb7185"
          danger
        />
      </div>

      {/* controls */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {!study.running ? (
          <button
            onClick={handleStart}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-3 text-sm font-bold text-emerald-950 shadow-lg shadow-emerald-500/20 transition-transform hover:scale-[1.02]"
          >
            <Play className="h-4 w-4 fill-current" /> Start Studying
          </button>
        ) : (
          <>
            <button
              onClick={toggleMode}
              className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition-transform hover:scale-[1.02] ${
                wasting
                  ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-emerald-950"
                  : "bg-gradient-to-r from-rose-500 to-red-600 text-white"
              }`}
            >
              {wasting ? (
                <>
                  <Play className="h-4 w-4 fill-current" /> Back to Study
                </>
              ) : (
                <>
                  <Skull className="h-4 w-4" /> I&apos;m Wasting Time
                </>
              )}
            </button>
            <button
              onClick={handleStop}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-white/5"
            >
              <Square className="h-4 w-4 fill-current" /> Stop &amp; Save
            </button>
          </>
        )}
      </div>

      <AnimatePresence>
        {wasting && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-300"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 anim-float-sm" />
            Every second here is a mark lost. Switch back now.
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-4 text-center text-[11px] text-muted-foreground">
        The screen turns <span className="font-bold text-rose-400">red</span> while you waste time. Hit
        <span className="font-bold text-emerald-400"> Back to Study</span> to escape the danger zone.
      </div>
    </div>
  );
}

function CounterCell({
  label,
  value,
  active,
  color,
  danger,
}: {
  label: string;
  value: string;
  active: boolean;
  color: string;
  danger?: boolean;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-xl border p-4 transition-all ${
        active
          ? danger
            ? "border-rose-500/50 bg-rose-500/10"
            : "border-emerald-500/50 bg-emerald-500/10"
          : "border-white/8 bg-white/3"
      }`}
    >
      <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </div>
      <motion.div
        key={value}
        initial={{ scale: 0.96, opacity: 0.6 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.2 }}
        className="mt-1 font-mono text-3xl font-black tabular-nums sm:text-4xl"
        style={{ color: active ? color : undefined }}
      >
        {value}
      </motion.div>
      {active && (
        <span
          className="absolute right-3 top-3 h-2 w-2 rounded-full"
          style={{ backgroundColor: color, boxShadow: `0 0 12px ${color}` }}
        />
      )}
    </div>
  );
}
