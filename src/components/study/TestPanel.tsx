"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Award, Plus, TestTube2, Trash2, Trophy } from "lucide-react";
import { api, type ChapterDetail } from "@/lib/api";
import { toast } from "sonner";

type TestType = "chapter" | "subject" | "full_syllabus";

const TYPE_META: Record<TestType, { label: string; color: string; icon: typeof TestTube2 }> = {
  chapter: { label: "Chapter Test", color: "#34d399", icon: TestTube2 },
  subject: { label: "Full Subject Test", color: "#22d3ee", icon: Award },
  full_syllabus: { label: "Full Syllabus Test", color: "#f59e0b", icon: Trophy },
};

export default function TestPanel({
  chapter,
  subjectName,
  color,
  refetch,
}: {
  chapter: ChapterDetail;
  subjectName: string;
  color: string;
  refetch: () => void;
}) {
  const [type, setType] = useState<TestType>("chapter");
  const [title, setTitle] = useState("");
  const [score, setScore] = useState("");
  const [total, setTotal] = useState("");
  const [busy, setBusy] = useState(false);

  async function add() {
    const s = score.trim() ? Number(score) : undefined;
    const t = total.trim() ? Number(total) : undefined;
    if (s != null && t != null && s > t) {
      toast.error("Score can't exceed total marks");
      return;
    }
    setBusy(true);
    try {
      await api.addTest({
        type,
        chapterId: type === "chapter" ? chapter.id : undefined,
        subjectId: chapter.subjectId,
        subjectName,
        chapterName: type === "chapter" ? chapter.name : undefined,
        title: title.trim() || TYPE_META[type].label,
        score: s,
        totalMarks: t,
      });
      setTitle("");
      setScore("");
      setTotal("");
      refetch();
      toast.success(`${TYPE_META[type].label} logged`);
    } catch {
      toast.error("Could not log test");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      await api.deleteTest(id);
      refetch();
    } finally {
      setBusy(false);
    }
  }

  const recent = chapter.tests.slice(0, 8);

  return (
    <div className="glass-strong flex h-full flex-col rounded-2xl p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ backgroundColor: `${color}22`, border: `1px solid ${color}44` }}>
            <TestTube2 className="h-4 w-4" style={{ color }} />
          </div>
          <h3 className="text-sm font-bold uppercase tracking-wider">Tests</h3>
        </div>
        <span className="font-mono text-xs font-semibold text-muted-foreground">
          {chapter.tests.length} logged
        </span>
      </div>

      {/* type tabs */}
      <div className="mb-3 grid grid-cols-3 gap-1.5">
        {(Object.keys(TYPE_META) as TestType[]).map((k) => {
          const m = TYPE_META[k];
          const active = type === k;
          return (
            <button
              key={k}
              onClick={() => setType(k)}
              className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-[10px] font-bold transition-all ${
                active ? "border-white/20 bg-white/8" : "border-white/8 bg-white/3 text-muted-foreground"
              }`}
              style={active ? { borderColor: `${m.color}66`, color: m.color } : undefined}
            >
              <m.icon className="h-3.5 w-3.5" />
              <span className="leading-tight">{m.label.replace(" Test", "")}</span>
            </button>
          );
        })}
      </div>

      <div className="mb-3 space-y-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={`${TYPE_META[type].label} title (optional)`}
          className="w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-emerald-400/60"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            value={score}
            onChange={(e) => setScore(e.target.value.replace(/[^0-9]/g, ""))}
            placeholder="Score"
            inputMode="numeric"
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-emerald-400/60"
          />
          <input
            value={total}
            onChange={(e) => setTotal(e.target.value.replace(/[^0-9]/g, ""))}
            placeholder="Total marks"
            inputMode="numeric"
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-emerald-400/60"
          />
        </div>
      </div>

      <button
        onClick={add}
        disabled={busy}
        className="mb-4 flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-bold transition-transform hover:scale-[1.02] disabled:opacity-60"
        style={{ background: `linear-gradient(90deg, ${TYPE_META[type].color}, ${TYPE_META[type].color}cc)`, color: "#0a0e14" }}
      >
        <Plus className="h-4 w-4" /> Log {TYPE_META[type].label}
      </button>

      <div className="flex-1 space-y-1.5 overflow-y-auto pr-1" style={{ maxHeight: 220 }}>
        <AnimatePresence initial={false}>
          {recent.map((t) => {
            const m = TYPE_META[t.type as TestType] ?? TYPE_META.chapter;
            const pct = t.score != null && t.totalMarks ? Math.round((t.score / t.totalMarks) * 100) : null;
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="group flex items-center gap-2 rounded-lg border border-white/8 bg-white/3 px-3 py-2"
              >
                <m.icon className="h-3.5 w-3.5 shrink-0" style={{ color: m.color }} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold">{t.title}</div>
                  <div className="text-[10px] text-muted-foreground">
                    {new Date(t.takenAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                    {t.chapterName ? ` · ${t.chapterName}` : ""}
                  </div>
                </div>
                {t.score != null && t.totalMarks && (
                  <span className="font-mono text-xs font-bold" style={{ color: m.color }}>
                    {t.score}/{t.totalMarks}
                    {pct != null && <span className="ml-1 text-muted-foreground">({pct}%)</span>}
                  </span>
                )}
                <button
                  onClick={() => remove(t.id)}
                  className="text-muted-foreground/0 transition-colors group-hover:text-rose-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
        {recent.length === 0 && (
          <div className="py-6 text-center text-xs text-muted-foreground">No tests logged yet.</div>
        )}
      </div>
    </div>
  );
}
