"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Brain, ChevronRight, Clock, Hash, Layers, Play, Plus, Target, Timer } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api, type ChapterMeta } from "@/lib/api";
import { useStore } from "@/lib/store";
import { unlockAudio } from "@/lib/sound";
import { toast } from "sonner";
import TiltCard from "./TiltCard";

type PracticeType = "chapter" | "combined" | "subject" | "full_syllabus";

const TYPE_META: Record<PracticeType, { label: string; desc: string; color: string; icon: typeof Brain }> = {
  chapter: { label: "Single Chapter", desc: "Practice questions from one chapter", color: "#34d399", icon: Layers },
  combined: { label: "Combined Chapters", desc: "Mix 2-3 chapters together", color: "#22d3ee", icon: Plus },
  subject: { label: "Full Subject", desc: "All chapters of this subject", color: "#f59e0b", icon: Target },
  full_syllabus: { label: "Full Syllabus", desc: "Everything in your exam", color: "#a78bfa", icon: Brain },
};

export default function PracticeConfigDialog({
  open,
  onOpenChange,
  chapters,
  subjectName,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  chapters: ChapterMeta[];
  subjectName: string;
}) {
  const subject = useStore((s) => s.selectedSubject);
  const profile = useStore((s) => s.profile);
  const setScreen = useStore((s) => s.setScreen);
  const bumpPractice = useStore((s) => s.bumpPractice);

  const [type, setType] = useState<PracticeType>("chapter");
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>([]);
  const [totalQuestions, setTotalQuestions] = useState(10);
  const [perQuestionTime, setPerQuestionTime] = useState(60);
  const [extraTime, setExtraTime] = useState(30);
  const [creating, setCreating] = useState(false);

  // reset selection when type changes
  useEffect(() => {
    if (type === "chapter") setSelectedChapterIds(chapters[0] ? [chapters[0].id] : []);
    else if (type === "combined") setSelectedChapterIds(chapters.slice(0, 2).map((c) => c.id));
    else setSelectedChapterIds([]);
  }, [type, chapters]);

  function toggleChapter(id: string) {
    setSelectedChapterIds((prev) => {
      if (type === "chapter") return [id];
      if (type === "combined") {
        if (prev.includes(id)) return prev.filter((x) => x !== id);
        if (prev.length >= 3) return [...prev.slice(1), id];
        return [...prev, id];
      }
      return prev;
    });
  }

  async function start() {
    if (!subject || !profile) return;
    unlockAudio(); // unlock audio on this user gesture

    const selectedChapters =
      type === "full_syllabus"
        ? chapters
        : chapters.filter((c) => selectedChapterIds.includes(c.id));

    if (type !== "full_syllabus" && selectedChapters.length === 0) {
      toast.error("Select at least one chapter");
      return;
    }

    setCreating(true);
    try {
      const { practice } = await api.createPractice({
        type,
        subjectId: subject.id,
        subjectName: subject.name,
        chapterIds: type === "full_syllabus" ? [] : selectedChapters.map((c) => c.id),
        chapterNames: type === "full_syllabus" ? ["Full Syllabus"] : selectedChapters.map((c) => c.name),
        totalQuestions,
        perQuestionTime,
        extraTime,
      });
      bumpPractice();
      onOpenChange(false);
      setScreen("practice");
      toast.success(`Practice started · ${totalQuestions} questions`, {
        description: `${perQuestionTime}s per question · ${extraTime}s extra per Up`,
      });
    } catch (e) {
      console.error(e);
      toast.error("Could not start practice");
    } finally {
      setCreating(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-white/10 bg-card/95 p-0 backdrop-blur-2xl sm:max-w-2xl">
        <DialogHeader className="border-b border-white/8 px-6 py-4">
          <DialogTitle className="flex items-center gap-2 text-lg font-black">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-500">
              <Brain className="h-4 w-4 text-white" />
            </div>
            Start a Practice Session
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            Timed question practice with per-question countdown, keyboard shortcuts &amp; sound warnings.
          </p>
        </DialogHeader>

        <div className="space-y-5 px-6 py-5">
          {/* type selection */}
          <div>
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <Layers className="mr-1 inline h-3.5 w-3.5" /> What to practice
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.keys(TYPE_META) as PracticeType[]).map((k) => {
                const m = TYPE_META[k];
                const sel = type === k;
                return (
                  <button
                    key={k}
                    onClick={() => setType(k)}
                    className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all ${
                      sel ? "border-white/25 bg-white/8" : "border-white/8 bg-white/3 hover:border-white/15"
                    }`}
                    style={sel ? { borderColor: `${m.color}66`, boxShadow: `0 0 20px -8px ${m.color}` } : undefined}
                  >
                    <m.icon className="h-4 w-4" style={{ color: m.color }} />
                    <span className="text-xs font-bold" style={sel ? { color: m.color } : undefined}>
                      {m.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* chapter selection (for chapter + combined) */}
          {(type === "chapter" || type === "combined") && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {type === "chapter" ? "Select chapter" : `Select 2-3 chapters (${selectedChapterIds.length})`}
                </span>
              </div>
              <div className="max-h-44 space-y-1 overflow-y-auto rounded-xl border border-white/8 bg-white/3 p-2 pr-1">
                {chapters.map((c) => {
                  const sel = selectedChapterIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      onClick={() => toggleChapter(c.id)}
                      className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                        sel ? "bg-emerald-500/15 text-white" : "text-muted-foreground hover:bg-white/5"
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                          sel ? "border-emerald-500 bg-emerald-500 text-emerald-950" : "border-white/20"
                        }`}
                      >
                        {sel && <span className="text-[10px] font-bold">✓</span>}
                      </span>
                      <span className="truncate">{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* numeric config */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <NumberField
              icon={<Hash className="h-3.5 w-3.5" />}
              label="Questions"
              value={totalQuestions}
              min={1}
              max={100}
              onChange={setTotalQuestions}
              color="#34d399"
            />
            <NumberField
              icon={<Clock className="h-3.5 w-3.5" />}
              label="Sec / question"
              value={perQuestionTime}
              min={10}
              max={600}
              step={5}
              onChange={setPerQuestionTime}
              color="#22d3ee"
            />
            <NumberField
              icon={<Timer className="h-3.5 w-3.5" />}
              label="Extra sec (Up key)"
              value={extraTime}
              min={0}
              max={300}
              step={5}
              onChange={setExtraTime}
              color="#f59e0b"
            />
          </div>

          {/* summary */}
          <div className="rounded-xl border border-white/8 bg-white/3 p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Total time budget</span>
              <span className="font-mono font-bold text-white">
                {Math.floor((totalQuestions * perQuestionTime) / 60)}m {(totalQuestions * perQuestionTime) % 60}s
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-muted-foreground">Scope</span>
              <span className="font-medium text-white">
                {type === "full_syllabus" ? "Full syllabus" : type === "subject" ? subjectName : `${selectedChapterIds.length} chapter(s)`}
              </span>
            </div>
          </div>

          {/* shortcuts hint */}
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
            <span><kbd className="rounded bg-white/10 px-1 font-mono">Space</kbd> done + next</span>
            <span><kbd className="rounded bg-white/10 px-1 font-mono">→</kbd> skip + next</span>
            <span><kbd className="rounded bg-white/10 px-1 font-mono">←</kbd> previous</span>
            <span><kbd className="rounded bg-white/10 px-1 font-mono">↑</kbd> +{extraTime}s extra</span>
          </div>

          {/* launch */}
          <button
            onClick={start}
            disabled={creating}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-3.5 text-sm font-black text-white shadow-lg shadow-violet-500/20 transition-transform hover:scale-[1.01] disabled:opacity-60"
          >
            <Play className="h-4 w-4 fill-current" />
            {creating ? "Creating…" : "Launch Practice"}
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NumberField({
  icon,
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-white/8 bg-white/3 p-3">
      <div className="mb-2 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
        <span style={{ color }}>{icon}</span>
        {label}
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={() => onChange(Math.max(min, value - step))}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 text-white transition-colors hover:bg-white/10"
        >
          −
        </button>
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => {
            const v = Number(e.target.value);
            if (!isNaN(v)) onChange(Math.min(max, Math.max(min, v)));
          }}
          className="w-full bg-transparent text-center font-mono text-lg font-black text-white outline-none"
        />
        <button
          onClick={() => onChange(Math.min(max, value + step))}
          className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 text-white transition-colors hover:bg-white/10"
        >
          +
        </button>
      </div>
    </div>
  );
}
