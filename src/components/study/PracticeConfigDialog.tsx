"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowDown, ArrowUp, Brain, ChevronRight, Clock, GripVertical, Hash, Layers, Play, Plus, Target, Timer, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api, type ChapterMeta, type SubjectMeta } from "@/lib/api";
import { useStore } from "@/lib/store";
import { unlockAudio } from "@/lib/sound";
import { toast } from "sonner";

type PracticeType = "chapter" | "combined" | "subject" | "multi_subject";

interface SubjectSlot {
  subjectId: string;
  subjectName: string;
  color: string;
  questionCount: number;
  chapterIds: string[];
  chapterNames: string[];
}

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
  const setActivePracticeId = useStore((s) => s.setActivePracticeId);
  const bumpPractice = useStore((s) => s.bumpPractice);

  const [type, setType] = useState<PracticeType>("chapter");
  const [allSubjects, setAllSubjects] = useState<SubjectMeta[]>([]);
  const [slots, setSlots] = useState<SubjectSlot[]>([]);
  const [perQuestionTime, setPerQuestionTime] = useState(60);
  const [extraTime, setExtraTime] = useState(30);
  const [creating, setCreating] = useState(false);

  // load all subjects for multi_subject mode
  useEffect(() => {
    if (!profile) return;
    api.getSubjects(profile.exam).then((r) => setAllSubjects(r.subjects)).catch(console.error);
  }, [profile]);

  // reset slots when type changes
  useEffect(() => {
    if (!subject) return;
    if (type === "chapter") {
      setSlots([
        {
          subjectId: subject.id,
          subjectName: subject.name,
          color: subject.color,
          questionCount: 10,
          chapterIds: chapters[0] ? [chapters[0].id] : [],
          chapterNames: chapters[0] ? [chapters[0].name] : [],
        },
      ]);
    } else if (type === "combined") {
      setSlots([
        {
          subjectId: subject.id,
          subjectName: subject.name,
          color: subject.color,
          questionCount: 5,
          chapterIds: chapters.slice(0, 2).map((c) => c.id),
          chapterNames: chapters.slice(0, 2).map((c) => c.name),
        },
      ]);
    } else if (type === "subject") {
      setSlots([
        {
          subjectId: subject.id,
          subjectName: subject.name,
          color: subject.color,
          questionCount: 15,
          chapterIds: [],
          chapterNames: [],
        },
      ]);
    } else if (type === "multi_subject") {
      const subs = allSubjects.slice(0, 3);
      setSlots(
        subs.map((s) => ({
          subjectId: s.id,
          subjectName: s.name,
          color: s.color,
          questionCount: 5,
          chapterIds: [],
          chapterNames: [],
        }))
      );
    }
  }, [type, allSubjects]);

  const totalQuestions = slots.reduce((a, s) => a + Math.max(0, s.questionCount), 0);

  function updateSlot(idx: number, patch: Partial<SubjectSlot>) {
    setSlots((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)));
  }

  function addSlot() {
    const used = slots.map((s) => s.subjectId);
    const next = allSubjects.find((s) => !used.includes(s.id));
    if (!next) {
      toast.error("All subjects already added");
      return;
    }
    setSlots([...slots, { subjectId: next.id, subjectName: next.name, color: next.color, questionCount: 5, chapterIds: [], chapterNames: [] }]);
  }

  function removeSlot(idx: number) {
    setSlots((prev) => prev.filter((_, i) => i !== idx));
  }

  function moveSlot(idx: number, dir: -1 | 1) {
    setSlots((prev) => {
      const next = [...prev];
      const t = idx + dir;
      if (t < 0 || t >= next.length) return prev;
      [next[idx], next[t]] = [next[t], next[idx]];
      return next;
    });
  }

  async function start() {
    if (!profile) return;
    unlockAudio();
    if (totalQuestions === 0) {
      toast.error("Add at least one question");
      return;
    }
    setCreating(true);
    try {
      const { practice } = await api.createPractice({
        type,
        subjects: slots.map((s) => ({
          subjectId: s.subjectId,
          subjectName: s.subjectName,
          color: s.color,
          questionCount: s.questionCount,
          chapterIds: s.chapterIds,
          chapterNames: s.chapterNames,
        })),
        perQuestionTime,
        extraTime,
      });
      setActivePracticeId(practice.id);
      bumpPractice();
      onOpenChange(false);
      setScreen("practice");
      toast.success(`Practice started · ${totalQuestions} questions`);
    } catch (e) {
      console.error(e);
      toast.error("Could not start practice");
    } finally {
      setCreating(false);
    }
  }

  const TYPE_META: Record<PracticeType, { label: string; desc: string; color: string }> = {
    chapter: { label: "Single Chapter", desc: "One chapter", color: "#34d399" },
    combined: { label: "Combined", desc: "2-3 chapters", color: "#22d3ee" },
    subject: { label: "Full Subject", desc: "All chapters", color: "#f59e0b" },
    multi_subject: { label: "Multi Subject", desc: "Mix subjects", color: "#a78bfa" },
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto border-white/10 bg-card/95 p-0 backdrop-blur-2xl sm:max-w-2xl">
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
                    <span className="text-xs font-bold" style={sel ? { color: m.color } : undefined}>
                      {m.label}
                    </span>
                    <span className="text-[10px] text-muted-foreground">{m.desc}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* subject slots */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Subjects &amp; Questions ({totalQuestions} total)
              </span>
              {type === "multi_subject" && (
                <button
                  onClick={addSlot}
                  className="flex items-center gap-1 rounded-lg border border-violet-500/40 bg-violet-500/10 px-2 py-1 text-[10px] font-bold text-violet-300 transition-colors hover:bg-violet-500/20"
                >
                  <Plus className="h-3 w-3" /> Add subject
                </button>
              )}
            </div>
            <div className="space-y-2">
              {slots.map((slot, idx) => (
                <SubjectSlotRow
                  key={slot.subjectId}
                  slot={slot}
                  idx={idx}
                  total={slots.length}
                  chapters={chapters}
                  allChaptersForSubject={type === "multi_subject"}
                  allSubjects={allSubjects}
                  onChange={(patch) => updateSlot(idx, patch)}
                  onRemove={() => removeSlot(idx)}
                  onMove={(dir) => moveSlot(idx, dir)}
                  canRemove={slots.length > 1}
                  canReorder={type === "multi_subject"}
                />
              ))}
            </div>
            {type === "multi_subject" && slots.length > 1 && (
              <p className="mt-1.5 text-[10px] text-muted-foreground">
                Use ↑↓ to reorder subjects. Questions will appear in subject order, each color-coded.
              </p>
            )}
          </div>

          {/* numeric config */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
            <div className="mt-1 flex flex-wrap items-center gap-1">
              {slots.map((s) => (
                <span
                  key={s.subjectId}
                  className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                  style={{ backgroundColor: `${s.color}22`, color: s.color }}
                >
                  {s.subjectName} · {s.questionCount}Q
                </span>
              ))}
            </div>
          </div>

          {/* shortcuts hint */}
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
            <span><kbd className="rounded bg-white/10 px-1 font-mono">Space</kbd> done + next</span>
            <span><kbd className="rounded bg-white/10 px-1 font-mono">→</kbd> skip + next</span>
            <span><kbd className="rounded bg-white/10 px-1 font-mono">←</kbd> previous</span>
            <span><kbd className="rounded bg-white/10 px-1 font-mono">M</kbd> mark for later</span>
            <span><kbd className="rounded bg-white/10 px-1 font-mono">↑</kbd> +{extraTime}s extra</span>
          </div>

          {/* launch */}
          <button
            onClick={start}
            disabled={creating || totalQuestions === 0}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-3.5 text-sm font-black text-white shadow-lg shadow-violet-500/20 transition-transform hover:scale-[1.01] disabled:opacity-60"
          >
            <Play className="h-4 w-4 fill-current" />
            {creating ? "Creating…" : `Launch Practice (${totalQuestions}Q)`}
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SubjectSlotRow({
  slot,
  idx,
  total,
  chapters,
  allChaptersForSubject,
  allSubjects,
  onChange,
  onRemove,
  onMove,
  canRemove,
  canReorder,
}: {
  slot: SubjectSlot;
  idx: number;
  total: number;
  chapters: ChapterMeta[];
  allChaptersForSubject: boolean;
  allSubjects: SubjectMeta[];
  onChange: (patch: Partial<SubjectSlot>) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
  canRemove: boolean;
  canReorder: boolean;
}) {
  const [chapOpen, setChapOpen] = useState(false);
  const [chaptersForSubject, setChaptersForSubject] = useState<ChapterMeta[]>(chapters);

  // for multi_subject, load chapters of the slot's subject
  useEffect(() => {
    if (allChaptersForSubject) {
      let active = true;
      api.getChapters(slot.subjectId)
        .then((r) => { if (active) setChaptersForSubject(r.chapters); })
        .catch(console.error);
      return () => { active = false; };
    }
  }, [slot.subjectId, allChaptersForSubject]);

  function toggleChapter(c: ChapterMeta) {
    const isIn = slot.chapterIds.includes(c.id);
    if (isIn) {
      onChange({
        chapterIds: slot.chapterIds.filter((x) => x !== c.id),
        chapterNames: slot.chapterNames.filter((x) => x !== c.name),
      });
    } else {
      onChange({
        chapterIds: [...slot.chapterIds, c.id],
        chapterNames: [...slot.chapterNames, c.name],
      });
    }
  }

  return (
    <div className="rounded-xl border p-3" style={{ borderColor: `${slot.color}44`, backgroundColor: `${slot.color}0d` }}>
      <div className="flex items-center gap-2">
        {canReorder && (
          <div className="flex flex-col gap-0.5">
            <button
              onClick={() => onMove(-1)}
              disabled={idx === 0}
              className="text-muted-foreground transition-colors hover:text-white disabled:opacity-30"
            >
              <ArrowUp className="h-3 w-3" />
            </button>
            <button
              onClick={() => onMove(1)}
              disabled={idx === total - 1}
              className="text-muted-foreground transition-colors hover:text-white disabled:opacity-30"
            >
              <ArrowDown className="h-3 w-3" />
            </button>
          </div>
        )}
        <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: slot.color }} />
        {allChaptersForSubject ? (
          <select
            value={slot.subjectId}
            onChange={(e) => {
              const sub = allSubjects.find((s) => s.id === e.target.value);
              if (sub) onChange({ subjectId: sub.id, subjectName: sub.name, color: sub.color, chapterIds: [], chapterNames: [] });
            }}
            className="flex-1 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-xs font-bold outline-none"
            style={{ color: slot.color }}
          >
            {allSubjects.map((s) => (
              <option key={s.id} value={s.id} className="bg-card text-white">
                {s.name}
              </option>
            ))}
          </select>
        ) : (
          <span className="flex-1 text-sm font-bold" style={{ color: slot.color }}>
            {slot.subjectName}
          </span>
        )}
        <div className="flex items-center gap-1">
          <Hash className="h-3 w-3 text-muted-foreground" />
          <input
            type="number"
            value={slot.questionCount}
            min={0}
            max={100}
            onChange={(e) => onChange({ questionCount: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
            className="w-14 rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-center font-mono text-sm font-bold outline-none"
          />
          <span className="text-[10px] text-muted-foreground">Q</span>
        </div>
        {canRemove && (
          <button onClick={onRemove} className="text-muted-foreground transition-colors hover:text-rose-400">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* chapter chips */}
      {(type_isChapterBased(slot) || allChaptersForSubject) && (
        <div className="mt-2">
          <button
            onClick={() => setChapOpen((v) => !v)}
            className="text-[10px] font-semibold text-muted-foreground transition-colors hover:text-white"
          >
            {slot.chapterIds.length > 0 ? `${slot.chapterIds.length} chapters selected` : "Select chapters (optional)"}
          </button>
          <AnimatePresence>
            {chapOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="mt-1 max-h-32 space-y-0.5 overflow-y-auto rounded-lg border border-white/8 bg-black/20 p-1.5">
                  {chaptersForSubject.map((c) => {
                    const sel = slot.chapterIds.includes(c.id);
                    return (
                      <button
                        key={c.id}
                        onClick={() => toggleChapter(c)}
                        className={`flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-[11px] transition-colors ${
                          sel ? "bg-white/10 text-white" : "text-muted-foreground hover:bg-white/5"
                        }`}
                      >
                        <span
                          className={`flex h-3 w-3 shrink-0 items-center justify-center rounded border text-[8px] ${
                            sel ? "border-white/40 bg-white/30" : "border-white/20"
                          }`}
                        >
                          {sel ? "✓" : ""}
                        </span>
                        <span className="truncate">{c.name}</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}

function type_isChapterBased(slot: SubjectSlot): boolean {
  // always show chapter selector; it's optional
  return true;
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
