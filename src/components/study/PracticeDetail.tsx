"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BarChart3,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  SkipForward,
  Target,
  Trophy,
} from "lucide-react";
import { api, fmtClock, fmtDurationShort, type PracticeSession } from "@/lib/api";
import { useStore } from "@/lib/store";
import { toast } from "sonner";

export default function PracticeDetail() {
  const activePracticeId = useStore((s) => s.activePracticeId);
  const setScreen = useStore((s) => s.setScreen);
  const [practice, setPractice] = useState<PracticeSession | null>(null);
  const [editingRemark, setEditingRemark] = useState<string | null>(null);
  const [remarkText, setRemarkText] = useState("");

  const fetchPractice = useCallback(async () => {
    if (!activePracticeId) return;
    try {
      const { practice } = await api.getPractice(activePracticeId);
      setPractice(practice);
    } catch (e) {
      console.error(e);
      toast.error("Could not load practice");
    }
  }, [activePracticeId]);

  useEffect(() => {
    let active = true;
    if (!activePracticeId) return;
    api.getPractice(activePracticeId)
      .then(({ practice }) => { if (active) setPractice(practice); })
      .catch((e) => { console.error(e); toast.error("Could not load practice"); });
    return () => { active = false; };
  }, [activePracticeId]);

  async function saveRemark(questionId: string) {
    if (!practice) return;
    try {
      await api.remarkPracticeQuestion(practice.id, questionId, remarkText);
      toast.success("Remark saved");
      setEditingRemark(null);
      void fetchPractice();
    } catch {
      toast.error("Could not save remark");
    }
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
  const totalTime = practice.questions.reduce((a, q) => a + (q.timeTaken || 0), 0);
  const avgTime = practice.totalQuestions ? Math.round(totalTime / practice.totalQuestions) : 0;

  // per-subject breakdown
  const subjMap = new Map<string, { name: string; color: string; total: number; done: number; skipped: number; marked: number; time: number }>();
  for (const q of practice.questions) {
    const key = q.subjectId || "unknown";
    const cur = subjMap.get(key) || { name: q.subjectName || "Unknown", color: q.subjectColor || "#a78bfa", total: 0, done: 0, skipped: 0, marked: 0, time: 0 };
    cur.total++;
    if (q.status === "done") cur.done++;
    if (q.status === "skipped") cur.skipped++;
    if (q.status === "marked") cur.marked++;
    cur.time += q.timeTaken || 0;
    subjMap.set(key, cur);
  }
  const subjStats = Array.from(subjMap.values());

  // max time for bar scaling
  const maxTime = Math.max(...practice.questions.map((q) => q.timeTaken || 0), 1);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-white/5 bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-3 px-4">
          <button onClick={() => setScreen("dashboard")} className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-muted-foreground transition-colors hover:bg-white/5 hover:text-white">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500">
              <BarChart3 className="h-4 w-4 text-white" />
            </div>
            <span className="text-sm font-black">Practice Detail</span>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-5 px-4 py-6">
        {/* summary header */}
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass-strong rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-violet-400">
                <Trophy className="h-3.5 w-3.5" /> {practice.status === "completed" ? "Completed" : practice.status}
              </div>
              <h1 className="mt-1 text-2xl font-black">
                {practice.subjectName || "Multi-Subject Practice"}
              </h1>
              <div className="mt-1 text-xs text-muted-foreground">
                {new Date(practice.startedAt).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                {" · "}
                {practice.totalQuestions} questions · {practice.perQuestionTime}s each
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-center">
                <div className="font-mono text-3xl font-black text-emerald-400">{accuracy}%</div>
                <div className="text-[10px] text-muted-foreground">accuracy</div>
              </div>
            </div>
          </div>

          {/* stat tiles */}
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <StatTile icon={<CheckCircle2 className="h-4 w-4" />} label="Solved" value={done} color="#34d399" />
            <StatTile icon={<SkipForward className="h-4 w-4" />} label="Skipped" value={skipped} color="#fb7185" />
            <StatTile icon={<Bookmark className="h-4 w-4" />} label="For Later" value={marked} color="#f59e0b" />
            <StatTile icon={<Clock className="h-4 w-4" />} label="Total Time" value={fmtDurationShort(totalTime)} color="#22d3ee" />
            <StatTile icon={<Target className="h-4 w-4" />} label="Avg/Q" value={`${avgTime}s`} color="#a78bfa" />
          </div>
        </motion.div>

        {/* per-subject breakdown */}
        {subjStats.length > 1 && (
          <div className="glass-strong rounded-2xl p-5">
            <div className="mb-3 flex items-center gap-2">
              <Target className="h-4 w-4 text-violet-400" />
              <h3 className="text-sm font-bold uppercase tracking-wider">Per-Subject Breakdown</h3>
            </div>
            <div className="space-y-2">
              {subjStats.map((s) => {
                const acc = s.total ? Math.round((s.done / s.total) * 100) : 0;
                return (
                  <div key={s.name} className="rounded-xl border p-3" style={{ borderColor: `${s.color}33`, backgroundColor: `${s.color}0d` }}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: s.color }} />
                        <span className="text-sm font-bold" style={{ color: s.color }}>{s.name}</span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] font-mono">
                        <span className="text-emerald-400">✓{s.done}</span>
                        <span className="text-rose-400">⊘{s.skipped}</span>
                        <span className="text-amber-400">★{s.marked}</span>
                        <span className="text-muted-foreground">{fmtDurationShort(s.time)}</span>
                        <span className="font-bold" style={{ color: s.color }}>{acc}%</span>
                      </div>
                    </div>
                    {/* mini bar showing total vs done */}
                    <div className="mt-2 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
                      <div style={{ width: `${(s.done / s.total) * 100}%`, backgroundColor: "#34d399" }} />
                      <div style={{ width: `${(s.marked / s.total) * 100}%`, backgroundColor: "#f59e0b" }} />
                      <div style={{ width: `${(s.skipped / s.total) * 100}%`, backgroundColor: "#fb7185" }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* per-question detail */}
        <div className="glass-strong rounded-2xl p-5">
          <div className="mb-3 flex items-center gap-2">
            <FileText className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold uppercase tracking-wider">Question-by-Question</h3>
          </div>
          <div className="space-y-2">
            {practice.questions.map((q, i) => {
              const color = q.subjectColor || "#a78bfa";
              const statusMeta =
                q.status === "done"
                  ? { icon: <CheckCircle2 className="h-4 w-4" />, color: "#34d399", label: "Solved" }
                  : q.status === "skipped"
                  ? { icon: <SkipForward className="h-4 w-4" />, color: "#fb7185", label: "Skipped" }
                  : q.status === "marked"
                  ? { icon: <Bookmark className="h-4 w-4" />, color: "#f59e0b", label: "For Later" }
                  : { icon: <Clock className="h-4 w-4" />, color: "#64748b", label: "Pending" };
              const timePct = Math.round(((q.timeTaken || 0) / maxTime) * 100);
              return (
                <div key={q.id} className="rounded-xl border border-white/8 bg-white/3 p-3">
                  <div className="flex items-center gap-3">
                    {/* question number with subject color */}
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-mono text-sm font-black" style={{ backgroundColor: `${color}22`, color }}>
                      {i + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold" style={{ color }}>
                          {q.subjectName}
                        </span>
                        <span style={{ color: statusMeta.color }} className="flex items-center gap-0.5 text-[10px] font-bold">
                          {statusMeta.icon} {statusMeta.label}
                        </span>
                      </div>
                      {/* time bar */}
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/8">
                          <div className="h-full rounded-full" style={{ width: `${timePct}%`, backgroundColor: color }} />
                        </div>
                        <span className="font-mono text-[11px] font-bold text-muted-foreground">
                          {fmtClock(q.timeTaken || 0)}
                        </span>
                      </div>
                    </div>
                    {(q.extraAdded || 0) > 0 && (
                      <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[9px] font-bold text-amber-300">
                        +{q.extraAdded}s
                      </span>
                    )}
                  </div>
                  {/* remark */}
                  <div className="mt-2 pl-12">
                    {editingRemark === q.id ? (
                      <div className="flex gap-1.5">
                        <input
                          autoFocus
                          value={remarkText}
                          onChange={(e) => setRemarkText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") void saveRemark(q.id);
                            if (e.key === "Escape") setEditingRemark(null);
                          }}
                          placeholder="Add a remark (e.g. 'tough concept', 'silly mistake')..."
                          className="flex-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs outline-none focus:border-violet-400/60"
                        />
                        <button onClick={() => void saveRemark(q.id)} className="rounded-lg bg-violet-500 px-2.5 py-1.5 text-xs font-bold text-white">
                          Save
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => { setEditingRemark(q.id); setRemarkText(q.remark || ""); }}
                        className="text-left text-[11px] text-muted-foreground transition-colors hover:text-white"
                      >
                        {q.remark ? (
                          <span className="italic">💬 {q.remark}</span>
                        ) : (
                          <span className="opacity-60">+ Add remark</span>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>

      <footer className="mt-auto border-t border-white/5 bg-background/50 py-6">
        <div className="mx-auto flex max-w-5xl items-center justify-center gap-1.5 px-4 text-center text-xs text-muted-foreground">
          <BarChart3 className="h-3.5 w-3.5 text-violet-400" />
          Practice Detail Analysis
        </div>
      </footer>
    </div>
  );
}

function StatTile({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: React.ReactNode; color: string }) {
  return (
    <div className="rounded-xl border border-white/8 bg-white/3 p-3">
      <div className="flex items-center gap-1" style={{ color }}>
        {icon}
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
      </div>
      <div className="mt-1 font-mono text-xl font-black" style={{ color }}>{value}</div>
    </div>
  );
}
