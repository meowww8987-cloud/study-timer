"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Maximize2,
  Minimize2,
  Plus,
  SkipForward,
  Trophy,
  X,
} from "lucide-react";
import { api, fmtClock, type PracticeSession } from "@/lib/api";
import { useStore } from "@/lib/store";
import {
  soundComplete,
  soundDone,
  soundExtraTime,
  soundPracticeWarning,
  soundQuestionTimeout,
  soundQuestionWarning,
  soundSkip,
  unlockAudio,
} from "@/lib/sound";
import { toast } from "sonner";

export default function PracticeScreen() {
  const setScreen = useStore((s) => s.setScreen);
  const setActivePracticeId = useStore((s) => s.setActivePracticeId);
  const practiceRev = useStore((s) => s.practiceRev);
  const bumpPractice = useStore((s) => s.bumpPractice);
  const bumpStats = useStore((s) => s.bumpStats);

  const [practice, setPractice] = useState<PracticeSession | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [qTimeLeft, setQTimeLeft] = useState(0);
  const [totalTimeLeft, setTotalTimeLeft] = useState(0);
  const [extraAdded, setExtraAdded] = useState(0);
  const [qElapsed, setQElapsed] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [finished, setFinished] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [result, setResult] = useState<{ done: number; skipped: number; marked: number; totalTime: number } | null>(null);
  const warnedQuestionRef = useRef(false);
  const warnedPracticeRef = useRef(false);

  const practiceRef = useRef<PracticeSession | null>(null);
  const idxRef = useRef(0);
  const qElapsedRef = useRef(0);
  const extraRef = useRef(0);
  const finishedRef = useRef(false);

  useEffect(() => { practiceRef.current = practice; }, [practice]);
  useEffect(() => { idxRef.current = currentIdx; }, [currentIdx]);
  useEffect(() => { qElapsedRef.current = qElapsed; }, [qElapsed]);
  useEffect(() => { extraRef.current = extraAdded; }, [extraAdded]);
  useEffect(() => { finishedRef.current = finished; }, [finished]);

  // load active practice — only on first mount, NOT when practiceRev changes
  // (practiceRev bumps after completion; re-fetching would navigate away)
  useEffect(() => {
    let active = true;
    api
      .getActivePractice()
      .then(({ practice }) => {
        if (!active) return;
        if (finishedRef.current) return; // don't navigate away if we just finished
        if (!practice) {
          setScreen("dashboard");
          return;
        }
        setPractice(practice);
        const firstPending = practice.questions.findIndex((q) => q.status === "pending");
        const startIdx = firstPending >= 0 ? firstPending : 0;
        setCurrentIdx(startIdx);
        setQTimeLeft(practice.perQuestionTime);
        setTotalTimeLeft(practice.totalDuration);
        setExtraAdded(0);
        setQElapsed(0);
        unlockAudio();
      })
      .catch(console.error);
    return () => { active = false; };
  }, []); // run once on mount only

  const persistQuestion = useCallback(
    async (idx: number, status: "done" | "skipped" | "marked", elapsed: number, extra: number) => {
      const p = practiceRef.current;
      if (!p) return;
      const q = p.questions[idx];
      if (!q) return;
      try {
        await api.markPracticeQuestion(p.id, {
          questionId: q.id,
          status,
          timeTaken: elapsed,
          extraAdded: extra,
        });
      } catch (e) { console.error(e); }
    },
    []
  );

  const finishPractice = useCallback(
    async (wasTimeout = false) => {
      const p = practiceRef.current;
      if (!p || finishedRef.current) return;
      finishedRef.current = true; // set immediately to prevent re-entry
      setFinished(true);
      setTimedOut(wasTimeout);
      try {
        await api.completePractice(p.id);
        soundComplete();
        const done = p.questions.filter((q) => q.status === "done").length;
        const skipped = p.questions.filter((q) => q.status === "skipped").length;
        const marked = p.questions.filter((q) => q.status === "marked").length;
        const totalTime = p.questions.reduce((a, q) => a + (q.timeTaken || 0), 0);
        setResult({ done, skipped, marked, totalTime });
        // also log the practice time as a study session so it counts in study time + analytics
        try {
          await api.logSession({
            subjectId: p.subjectId || undefined,
            subjectName: p.subjectName || undefined,
            itemKind: "practice",
            itemId: p.id,
            startTime: p.startedAt,
            endTime: new Date().toISOString(),
            duration: totalTime,
            wastedTime: 0,
          });
        } catch (e) { console.error("practice session log failed", e); }
        bumpStats();
        // NOTE: do NOT bumpPractice here — it would trigger effects that navigate away.
        // bumpPractice is called only when the user clicks a button to leave the screen.
      } catch (e) { console.error(e); }
    },
    [bumpStats]
  );

  const handleAction = useCallback(
    (status: "done" | "skip" | "marked") => {
      const p = practiceRef.current;
      if (!p || finishedRef.current) return;
      const idx = idxRef.current;
      const elapsed = qElapsedRef.current;
      const extra = extraRef.current;
      const dbStatus = status === "skip" ? "skipped" : status === "marked" ? "marked" : "done";
      if (status === "done") soundDone();
      else if (status === "skip") soundSkip();
      void persistQuestion(idx, dbStatus, elapsed, extra);
      setPractice((prev) => {
        if (!prev) return prev;
        const questions = prev.questions.map((q, i) =>
          i === idx ? { ...q, status: dbStatus, timeTaken: elapsed, extraAdded: extra } : q
        );
        return { ...prev, questions };
      });
      const nextIdx = idx + 1;
      if (nextIdx >= p.totalQuestions) {
        void finishPractice();
        return;
      }
      setCurrentIdx(nextIdx);
      setQTimeLeft(p.perQuestionTime);
      setExtraAdded(0);
      setQElapsed(0);
      warnedQuestionRef.current = false;
    },
    [persistQuestion, finishPractice]
  );

  const goPrev = useCallback(() => {
    setCurrentIdx((idx) => {
      if (idx === 0) return idx;
      const p = practiceRef.current;
      setQTimeLeft(p?.perQuestionTime ?? 60);
      setExtraAdded(0);
      setQElapsed(0);
      warnedQuestionRef.current = false;
      return idx - 1;
    });
  }, []);

  const addExtraTime = useCallback(() => {
    const p = practiceRef.current;
    if (!p) return;
    setQTimeLeft((t) => t + p.extraTime);
    setExtraAdded((e) => e + p.extraTime);
    soundExtraTime();
  }, []);

  // countdown tick
  useEffect(() => {
    if (!practice || finished) return;
    const id = setInterval(() => {
      setQTimeLeft((t) => Math.max(0, t - 1));
      setTotalTimeLeft((t) => Math.max(0, t - 1));
      setQElapsed((e) => e + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [practice, finished]);

  // sound warnings + auto-advance
  useEffect(() => {
    if (!practice || finished) return;
    if (qTimeLeft === 5 && !warnedQuestionRef.current) {
      soundQuestionWarning();
      warnedQuestionRef.current = true;
    }
    if (qTimeLeft > 5) warnedQuestionRef.current = false;
    if (totalTimeLeft === 30 && !warnedPracticeRef.current) {
      soundPracticeWarning();
      warnedPracticeRef.current = true;
    }
    if (totalTimeLeft > 30) warnedPracticeRef.current = false;
    // practice timeout takes priority over question timeout
    if (totalTimeLeft === 0) {
      queueMicrotask(() => void finishPractice(true));
    } else if (qTimeLeft === 0) {
      soundQuestionTimeout();
      queueMicrotask(() => handleAction("skip"));
    }
  }, [qTimeLeft, totalTimeLeft, practice, finished, handleAction, finishPractice]);

  // keyboard shortcuts
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (finishedRef.current) return;
      if (e.code === "Space") { e.preventDefault(); handleAction("done"); }
      else if (e.code === "ArrowRight") { e.preventDefault(); handleAction("skip"); }
      else if (e.code === "ArrowLeft") { e.preventDefault(); goPrev(); }
      else if (e.code === "KeyM") { e.preventDefault(); handleAction("marked"); }
      else if (e.code === "ArrowUp") { e.preventDefault(); addExtraTime(); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleAction, goPrev, addExtraTime]);

  useEffect(() => {
    function onFsChange() { setFullscreen(!!document.fullscreenElement); }
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  function toggleFullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen?.();
  }

  async function abandon() {
    const p = practiceRef.current;
    if (!p) return;
    if (!confirm("Abandon this practice session?")) return;
    try {
      await api.abandonPractice(p.id);
      bumpPractice();
      setActivePracticeId(null);
      setScreen("dashboard");
    } catch (e) { console.error(e); }
  }

  if (!practice) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-violet-500/30 border-t-violet-400" />
      </div>
    );
  }

  const done = practice.questions.filter((q) => q.status === "done").length;
  const skipped = practice.questions.filter((q) => q.status === "skipped").length;
  const marked = practice.questions.filter((q) => q.status === "marked").length;
  const accuracy = practice.totalQuestions ? Math.round((done / practice.totalQuestions) * 100) : 0;
  const questionLow = qTimeLeft <= 5;
  const practiceLow = totalTimeLeft <= 30;
  const currentQ = practice.questions[currentIdx];
  const subjColor = currentQ?.subjectColor || "#a78bfa";

  return (
    <div
      className={`relative min-h-screen overflow-hidden ${
        questionLow || practiceLow ? "bg-gradient-to-br from-rose-950/60 via-red-950/40 to-rose-950/60" : "bg-gradient-to-br from-violet-950/40 via-fuchsia-950/30 to-violet-950/40"
      }`}
    >
      <div className="pointer-events-none fixed inset-0 grid-bg anim-grid-pan opacity-20" />
      {(questionLow || practiceLow) && !finished && (
        <div className="pointer-events-none fixed inset-0 anim-danger-vignette" />
      )}

      {/* top bar */}
      <header className="sticky top-0 z-30 border-b border-white/8 bg-background/60 backdrop-blur-xl">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4">
          <button onClick={() => setScreen("dashboard")} className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-muted-foreground transition-colors hover:bg-white/5 hover:text-white">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500">
              <Trophy className="h-4 w-4 text-white" />
            </div>
            <span className="hidden text-sm font-black sm:block">Practice Mode</span>
          </div>
          <div className="ml-2 hidden min-w-0 flex-1 items-center gap-2 text-xs text-muted-foreground sm:flex">
            <span className="truncate">{practice.subjectName || "Multi-subject"}</span>
          </div>
          <button onClick={toggleFullscreen} className="flex h-9 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-white/5 hover:text-white">
            {fullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{fullscreen ? "Exit" : "Fullscreen"}</span>
          </button>
          <button onClick={abandon} className="flex h-9 items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/20">
            <X className="h-3.5 w-3.5" /><span className="hidden sm:inline">Quit</span>
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-4xl flex-col items-center px-4 py-8">
        {/* progress strip */}
        <div className="mb-6 w-full">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-muted-foreground">Question {currentIdx + 1} of {practice.totalQuestions}</span>
            <span className="font-mono text-muted-foreground">✓ {done} · ⊘ {skipped} · ★ {marked}</span>
          </div>
          <div className="flex gap-1">
            {practice.questions.map((q, i) => (
              <div
                key={q.id}
                className="h-1.5 flex-1 rounded-full transition-colors"
                style={{
                  backgroundColor:
                    q.status === "done" ? "#34d399"
                    : q.status === "skipped" ? "#fb7185"
                    : q.status === "marked" ? "#f59e0b"
                    : i === currentIdx ? (q.subjectColor || "#a78bfa")
                    : "rgba(255,255,255,0.1)",
                }}
              />
            ))}
          </div>
        </div>

        {/* subject badge for current question */}
        {currentQ?.subjectName && (
          <div className="mb-3">
            <span className="rounded-full px-3 py-1 text-xs font-bold" style={{ backgroundColor: `${subjColor}22`, color: subjColor }}>
              {currentQ.subjectName}{currentQ.chapterName ? ` · ${currentQ.chapterName}` : ""}
            </span>
          </div>
        )}

        {/* big question card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentIdx}
            initial={{ opacity: 0, scale: 0.9, rotateY: 20 }}
            animate={{ opacity: 1, scale: 1, rotateY: 0 }}
            exit={{ opacity: 0, scale: 0.9, rotateY: -20 }}
            transition={{ type: "spring", stiffness: 220, damping: 20 }}
            className="perspective-1000 w-full"
          >
            <div
              className={`glass-strong relative overflow-hidden rounded-3xl p-8 text-center sm:p-12`}
              style={{ borderColor: `${subjColor}66` }}
            >
              <div className="pointer-events-none absolute -top-16 left-1/2 h-40 w-72 -translate-x-1/2 rounded-full blur-3xl" style={{ backgroundColor: subjColor, opacity: questionLow ? 0.5 : 0.25 }} />
              <div className="relative">
                <div className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">Question</div>
                <motion.div
                  key={currentIdx}
                  initial={{ y: -20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  className="font-mono text-7xl font-black sm:text-9xl"
                  style={{ color: questionLow ? "#fb7185" : subjColor }}
                >
                  {currentIdx + 1}
                </motion.div>
                <div className="mt-2 text-sm text-muted-foreground">
                  Solve it on paper, then press <kbd className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs text-white">Space</kbd> when done.
                </div>
              </div>

              <div className="mt-8 flex justify-center">
                <CountdownRing seconds={qTimeLeft} total={practice.perQuestionTime} color={questionLow ? "#fb7185" : subjColor} label="Question" />
              </div>

              {extraAdded > 0 && (
                <div className="mt-3 inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-300">
                  <Plus className="h-3 w-3" /> +{extraAdded}s extra added
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        {/* total practice timer */}
        <div className="mt-6 flex w-full items-center justify-center gap-4">
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/3 px-4 py-2">
            <Clock className={`h-4 w-4 ${practiceLow ? "text-rose-400 anim-float-sm" : "text-violet-400"}`} />
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Practice</span>
            <span className={`font-mono text-lg font-black ${practiceLow ? "text-rose-400 text-glow-danger" : "text-white"}`}>{fmtClock(totalTimeLeft)}</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/3 px-4 py-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            <span className="font-mono text-lg font-black text-emerald-400">{accuracy}%</span>
          </div>
        </div>

        {/* action buttons */}
        <div className="mt-8 grid w-full grid-cols-2 gap-3 sm:grid-cols-5">
          <ActionButton onClick={() => handleAction("done")} icon={<CheckCircle2 className="h-5 w-5" />} label="Done" sub="Space" color="#34d399" primary />
          <ActionButton onClick={() => handleAction("skip")} icon={<SkipForward className="h-5 w-5" />} label="Skip" sub="→" color="#fb7185" />
          <ActionButton onClick={() => handleAction("marked")} icon={<Bookmark className="h-5 w-5" />} label="Later" sub="M" color="#f59e0b" />
          <ActionButton onClick={goPrev} icon={<ChevronLeft className="h-5 w-5" />} label="Prev" sub="←" color="#22d3ee" />
          <ActionButton onClick={addExtraTime} icon={<Plus className="h-5 w-5" />} label={`+${practice.extraTime}s`} sub="↑" color="#f59e0b" />
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[10px] text-muted-foreground">
          <span><kbd className="rounded bg-white/10 px-1 font-mono">Space</kbd> done + next</span>
          <span><kbd className="rounded bg-white/10 px-1 font-mono">→</kbd> skip + next</span>
          <span><kbd className="rounded bg-white/10 px-1 font-mono">M</kbd> mark for later</span>
          <span><kbd className="rounded bg-white/10 px-1 font-mono">←</kbd> previous</span>
          <span><kbd className="rounded bg-white/10 px-1 font-mono">↑</kbd> add extra time</span>
        </div>
      </main>

      {/* warning banner */}
      <AnimatePresence>
        {(questionLow || practiceLow) && !finished && (
          <motion.div initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }} className="fixed bottom-4 left-1/2 z-40 -translate-x-1/2">
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/50 bg-rose-950/90 px-4 py-2 text-sm font-bold text-rose-300 shadow-2xl backdrop-blur-xl">
              <AlertTriangle className="h-4 w-4 anim-float-sm" />
              {practiceLow ? "Practice time running out!" : "Question timing out — solve fast!"}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* finish modal — does NOT auto-exit; user chooses */}
      <AnimatePresence>
        {finished && result && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
            <motion.div initial={{ scale: 0.8, y: 30, opacity: 0 }} animate={{ scale: 1, y: 0, opacity: 1 }} className="w-full max-w-md overflow-hidden rounded-3xl border border-emerald-500/40 bg-gradient-to-b from-emerald-950/90 to-teal-950/90 p-8 text-center backdrop-blur-2xl">
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 14, delay: 0.1 }} className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 shadow-2xl shadow-emerald-500/40">
                <Trophy className="h-10 w-10 text-emerald-950" />
              </motion.div>
              <h2 className="text-3xl font-black text-emerald-300 text-glow">{timedOut ? "Time's Up!" : "Practice Complete!"}</h2>
              <p className="mt-1 text-sm text-emerald-200/70">{timedOut ? "Your practice time ran out. Here's your summary." : "Great work. Here's how you did."}</p>

              <div className="mt-6 grid grid-cols-4 gap-2">
                <ResultStat label="Solved" value={result.done} color="#34d399" />
                <ResultStat label="Skipped" value={result.skipped} color="#fb7185" />
                <ResultStat label="Later" value={result.marked} color="#f59e0b" />
                <ResultStat label="Accuracy" value={`${accuracy}%`} color="#22d3ee" />
              </div>
              <div className="mt-3 rounded-xl border border-white/8 bg-white/3 p-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Total time spent</span>
                  <span className="font-mono font-bold text-white">{fmtClock(result.totalTime)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between">
                  <span className="text-muted-foreground">Avg per question</span>
                  <span className="font-mono font-bold text-white">{practice.totalQuestions ? Math.round(result.totalTime / practice.totalQuestions) : 0}s</span>
                </div>
              </div>

              <div className="mt-6 flex flex-col gap-2">
                <button
                  onClick={() => { bumpPractice(); setActivePracticeId(practice.id); setScreen("practiceDetail"); }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-emerald-950 transition-transform hover:scale-[1.02]"
                >
                  View Detailed Analysis
                </button>
                <div className="flex gap-2">
                  <button onClick={() => { bumpPractice(); setActivePracticeId(null); setScreen("analytics"); }} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-white/10">
                    Analytics
                  </button>
                  <button onClick={() => { bumpPractice(); setActivePracticeId(null); setScreen("dashboard"); }} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-white/10">
                    Dashboard
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function CountdownRing({ seconds, total, color, label }: { seconds: number; total: number; color: string; label: string }) {
  const r = 60;
  const c = 2 * Math.PI * r;
  const pct = total > 0 ? seconds / total : 0;
  const offset = c * (1 - pct);
  return (
    <div className="relative h-36 w-36">
      <svg className="h-full w-full -rotate-90" viewBox="0 0 140 140">
        <circle cx="70" cy="70" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
        <motion.circle cx="70" cy="70" r={r} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={c} animate={{ strokeDashoffset: offset }} transition={{ duration: 0.4, ease: "linear" }} style={{ filter: `drop-shadow(0 0 8px ${color})` }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-4xl font-black tabular-nums" style={{ color }}>{seconds}</span>
        <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
      </div>
    </div>
  );
}

function ActionButton({ onClick, icon, label, sub, color, primary }: { onClick: () => void; icon: React.ReactNode; label: string; sub: string; color: string; primary?: boolean }) {
  return (
    <motion.button whileTap={{ scale: 0.94 }} onClick={onClick} className={`flex flex-col items-center gap-1 rounded-2xl border px-3 py-4 transition-all ${primary ? "border-transparent" : "border-white/10 bg-white/3 hover:bg-white/8"}`} style={primary ? { background: `linear-gradient(135deg, ${color}, ${color}cc)` } : undefined}>
      <div style={{ color: primary ? "#0a0e14" : color }}>{icon}</div>
      <span className="text-sm font-bold" style={{ color: primary ? "#0a0e14" : "white" }}>{label}</span>
      <kbd className="rounded px-1.5 py-0.5 font-mono text-[9px]" style={primary ? { background: "rgba(0,0,0,0.2)", color: "#0a0e14" } : { background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.6)" }}>{sub}</kbd>
    </motion.button>
  );
}

function ResultStat({ label, value, color }: { label: string; value: React.ReactNode; color: string }) {
  return (
    <div className="rounded-xl border border-white/8 bg-white/3 p-3">
      <div className="font-mono text-2xl font-black" style={{ color }}>{value}</div>
      <div className="mt-0.5 text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}
