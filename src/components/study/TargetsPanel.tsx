"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CalendarDays,
  Check,
  ChevronRight,
  Clock,
  Flag,
  Play,
  Plus,
  Target as TargetIcon,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { api, fmtDurationShort, type ChapterMeta } from "@/lib/api";
import { useStore } from "@/lib/store";
import { useSession } from "./SessionProvider";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type TargetType = "today" | "week" | "next";

const TYPE_META: Record<TargetType, { label: string; icon: typeof Zap; color: string }> = {
  today: { label: "Today", icon: Zap, color: "#34d399" },
  week: { label: "This Week", icon: CalendarDays, color: "#22d3ee" },
  next: { label: "Next", icon: Flag, color: "#a78bfa" },
};

interface TargetItemData {
  id: string;
  kind: string;
  itemId: string | null;
  chapterId: string | null;
  chapterName: string | null;
  subjectId: string | null;
  subjectName: string | null;
  subjectColor: string | null;
  title: string;
  expectedTime: number;
  completed: boolean;
}

interface TargetData {
  id: string;
  type: string;
  title: string;
  expectedTime: number;
  items: TargetItemData[];
}

export default function TargetsPanel({ subject }: { subject: { id: string; name: string; color: string; exam: string } }) {
  const profile = useStore((s) => s.profile);
  const targetRev = useStore((s) => s.targetRev);
  const bumpTargets = useStore((s) => s.bumpTargets);
  const setSelectedSubject = useStore((s) => s.setSelectedSubject);
  const setSelectedChapter = useStore((s) => s.setSelectedChapter);
  const setScreen = useStore((s) => s.setScreen);
  const { startItem } = useSession();

  const [activeType, setActiveType] = useState<TargetType>("today");
  const [targets, setTargets] = useState<TargetData[]>([]);
  const [chapters, setChapters] = useState<ChapterMeta[]>([]);
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    let active = true;
    if (!profile) return;
    api.getTargets(profile.exam, activeType)
      .then(({ targets }) => { if (active) setTargets(targets); })
      .catch(console.error);
    return () => { active = false; };
  }, [profile, activeType, targetRev]);


  useEffect(() => {
    let active = true;
    api.getChapters(subject.id)
      .then(({ chapters }) => { if (active) setChapters(chapters); })
      .catch(console.error);
    return () => { active = false; };
  }, [subject.id]);

  // find or create the target for this subject + type
  const myTarget = targets.find((t) => t.items.some((it) => it.subjectId === subject.id)) || targets[0];

  async function toggleItem(itemId: string) {
    if (!myTarget) return;
    try {
      await api.toggleTargetItem(myTarget.id, itemId);
      bumpTargets();
    } catch {
      toast.error("Could not update");
    }
  }

  async function removeItem(itemId: string) {
    if (!myTarget) return;
    try {
      await api.removeTargetItem(myTarget.id, itemId);
      bumpTargets();
    } catch {
      toast.error("Could not remove");
    }
  }

  async function startFromTarget(item: TargetItemData) {
    if (!item.chapterId) return;
    // set the subject + chapter and go to dashboard
    // we need to find the chapter meta
    const ch = chapters.find((c) => c.id === item.chapterId);
    if (ch) {
      setSelectedSubject({
        id: subject.id,
        exam: subject.exam,
        name: subject.name,
        slug: subject.name.toLowerCase(),
        icon: "atom",
        color: subject.color,
        order: 0,
        chapterCount: chapters.length,
        totalLecs: 0,
        doneLecs: 0,
        totalDpps: 0,
        doneDpps: 0,
      });
      setSelectedChapter(ch);
      setScreen("dashboard");
      // start timing this item
      if (item.itemId && (item.kind === "lecture" || item.kind === "dpp")) {
        const detail = await api.getChapter(item.chapterId);
        const lec = detail.chapter.lectures.find((l) => l.id === item.itemId);
        const dpp = detail.chapter.dpps.find((d) => d.id === item.itemId);
        if (lec) {
          startItem({
            kind: "lecture",
            id: lec.id,
            title: lec.title,
            chapterId: detail.chapter.id,
            chapterName: detail.chapter.name,
            subjectId: subject.id,
            subjectName: subject.name,
          });
        } else if (dpp) {
          startItem({
            kind: "dpp",
            id: dpp.id,
            title: dpp.title,
            chapterId: detail.chapter.id,
            chapterName: detail.chapter.name,
            subjectId: subject.id,
            subjectName: subject.name,
          });
        }
      }
    }
  }

  const meta = TYPE_META[activeType];
  const items = myTarget?.items.filter((it) => it.subjectId === subject.id) || [];
  const doneCount = items.filter((i) => i.completed).length;
  const totalExpected = items.reduce((a, i) => a + i.expectedTime, 0);

  return (
    <div className="glass-strong rounded-2xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TargetIcon className="h-4 w-4" style={{ color: meta.color }} />
          <h3 className="text-sm font-bold uppercase tracking-wider">Targets</h3>
        </div>
        <button
          onClick={() => setAddOpen(true)}
          className="flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 text-[10px] font-bold text-muted-foreground transition-colors hover:bg-white/5 hover:text-white"
        >
          <Plus className="h-3 w-3" /> Add
        </button>
      </div>

      {/* type tabs */}
      <div className="mb-3 grid grid-cols-3 gap-1">
        {(Object.keys(TYPE_META) as TargetType[]).map((t) => {
          const m = TYPE_META[t];
          const sel = activeType === t;
          return (
            <button
              key={t}
              onClick={() => setActiveType(t)}
              className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition-all ${
                sel ? "border-white/20 bg-white/8" : "border-white/8 bg-white/3 text-muted-foreground"
              }`}
              style={sel ? { borderColor: `${m.color}66`, color: m.color } : undefined}
            >
              <m.icon className="h-3 w-3" /> {m.label}
            </button>
          );
        })}
      </div>

      {/* summary */}
      {items.length > 0 && (
        <div className="mb-3 flex items-center justify-between rounded-lg border border-white/8 bg-white/3 px-3 py-2 text-[11px]">
          <span className="font-semibold text-muted-foreground">
            {doneCount}/{items.length} done
          </span>
          {totalExpected > 0 && (
            <span className="flex items-center gap-1 font-mono font-bold" style={{ color: meta.color }}>
              <Clock className="h-2.5 w-2.5" /> {fmtDurationShort(totalExpected)}
            </span>
          )}
        </div>
      )}

      {/* items */}
      <div className="space-y-1.5">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.div
              key={item.id}
              layout
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              className={`group flex items-center gap-2 rounded-lg border px-2.5 py-2 transition-colors ${
                item.completed ? "border-emerald-500/30 bg-emerald-500/8" : "border-white/8 bg-white/3"
              }`}
            >
              <button
                onClick={() => toggleItem(item.id)}
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-all ${
                  item.completed ? "border-emerald-500 bg-emerald-500 text-emerald-950" : "border-white/20 hover:border-white/40"
                }`}
              >
                {item.completed && <Check className="h-3 w-3" strokeWidth={3} />}
              </button>
              <div className="min-w-0 flex-1">
                <div className={`truncate text-xs font-semibold ${item.completed ? "text-muted-foreground line-through" : "text-white"}`}>
                  {item.title}
                </div>
                <div className="flex items-center gap-1.5 text-[9px] text-muted-foreground">
                  <span className="rounded px-1 py-0.5 font-bold uppercase" style={{ color: item.subjectColor || meta.color }}>
                    {item.kind}
                  </span>
                  {item.chapterName && <span className="truncate">{item.chapterName}</span>}
                  {item.expectedTime > 0 && <span className="font-mono">· {fmtDurationShort(item.expectedTime)}</span>}
                </div>
              </div>
              {!item.completed && item.kind !== "revision" && item.kind !== "test" && (
                <button
                  onClick={() => void startFromTarget(item)}
                  className="flex h-6 w-6 items-center justify-center rounded-md border border-emerald-500/40 text-emerald-300 transition-colors hover:bg-emerald-500/15"
                  title="Start now"
                >
                  <Play className="h-3 w-3 fill-current" />
                </button>
              )}
              <button
                onClick={() => removeItem(item.id)}
                className="text-muted-foreground/0 transition-colors group-hover:text-rose-400"
              >
                <X className="h-3 w-3" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
        {items.length === 0 && (
          <div className="py-4 text-center text-[11px] text-muted-foreground">
            No {meta.label.toLowerCase()} targets yet. Add lectures/DPPs to focus on.
          </div>
        )}
      </div>

      <AddTargetDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        targetType={activeType}
        subject={subject}
        chapters={chapters}
        existingTargetId={myTarget?.id}
        onSaved={() => { bumpTargets(); setAddOpen(false); }}
      />
    </div>
  );
}

function AddTargetDialog({
  open,
  onOpenChange,
  targetType,
  subject,
  chapters,
  existingTargetId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  targetType: TargetType;
  subject: { id: string; name: string; color: string; exam: string };
  chapters: ChapterMeta[];
  existingTargetId?: string;
  onSaved: () => void;
}) {
  const [selectedLecs, setSelectedLecs] = useState<string[]>([]);
  const [selectedDpps, setSelectedDpps] = useState<string[]>([]);
  const [expectedTime, setExpectedTime] = useState(1800);
  const [saving, setSaving] = useState(false);

  // reset on open
  useEffect(() => {
    if (open) {
      setSelectedLecs([]);
      setSelectedDpps([]);
      setExpectedTime(1800);
    }
  }, [open]);

  async function save() {
    if (!subject) return;
    setSaving(true);
    try {
      const items: any[] = [];
      for (const ch of chapters) {
        for (const lec of ch.lectures) {
          if (selectedLecs.includes(lec.id)) {
            items.push({
              kind: "lecture",
              itemId: lec.id,
              chapterId: ch.id,
              chapterName: ch.name,
              subjectId: subject.id,
              subjectName: subject.name,
              subjectColor: subject.color,
              title: `${ch.name} — Lecture`,
              expectedTime: Math.round(expectedTime / Math.max(1, selectedLecs.length + selectedDpps.length)),
            });
          }
        }
        for (const dpp of ch.dpps) {
          if (selectedDpps.includes(dpp.id)) {
            items.push({
              kind: "dpp",
              itemId: dpp.id,
              chapterId: ch.id,
              chapterName: ch.name,
              subjectId: subject.id,
              subjectName: subject.name,
              subjectColor: subject.color,
              title: `${ch.name} — DPP`,
              expectedTime: Math.round(expectedTime / Math.max(1, selectedLecs.length + selectedDpps.length)),
            });
          }
        }
      }
      if (items.length === 0) {
        toast.error("Select at least one lecture or DPP");
        setSaving(false);
        return;
      }
      // if target exists, we still create a new one (simpler) — or could append. For now create new.
      await api.createTarget({
        type: targetType,
        exam: subject.exam,
        title: `${subject.name} ${targetType}`,
        expectedTime,
        items,
      });
      toast.success(`Added ${items.length} items to ${targetType} targets`);
      onSaved();
    } catch {
      toast.error("Could not save targets");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-white/10 bg-card/95 backdrop-blur-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4" style={{ color: subject.color }} />
            Add to {TYPE_META[targetType].label} Targets
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 px-6 pb-6">
          {/* expected time */}
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Total expected time
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={Math.round(expectedTime / 60)}
                min={5}
                max={600}
                onChange={(e) => setExpectedTime(Number(e.target.value) * 60)}
                className="w-24 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-center font-mono text-lg font-bold outline-none focus:border-emerald-400/60"
              />
              <span className="text-sm text-muted-foreground">minutes</span>
            </div>
          </div>

          {/* chapter-lecture-dpp picker */}
          <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-white/8 bg-white/3 p-2">
            {chapters.map((ch) => (
              <div key={ch.id} className="rounded-lg bg-white/3 p-2">
                <div className="mb-1 truncate text-xs font-bold text-muted-foreground">{ch.name}</div>
                <div className="grid grid-cols-1 gap-1">
                  {ch.lectures.map((lec) => {
                    const sel = selectedLecs.includes(lec.id);
                    return (
                      <button
                        key={lec.id}
                        onClick={() => setSelectedLecs((p) => sel ? p.filter((x) => x !== lec.id) : [...p, lec.id])}
                        className={`flex items-center gap-2 rounded px-2 py-1 text-left text-[11px] transition-colors ${sel ? "bg-emerald-500/15 text-white" : "text-muted-foreground hover:bg-white/5"}`}
                      >
                        <span className={`flex h-3 w-3 items-center justify-center rounded border text-[8px] ${sel ? "border-emerald-500 bg-emerald-500 text-emerald-950" : "border-white/20"}`}>
                          {sel ? "✓" : ""}
                        </span>
                        <Video className="h-3 w-3" /> {lec.id.slice(-4)} Lecture
                      </button>
                    );
                  })}
                  {ch.dpps.map((dpp) => {
                    const sel = selectedDpps.includes(dpp.id);
                    return (
                      <button
                        key={dpp.id}
                        onClick={() => setSelectedDpps((p) => sel ? p.filter((x) => x !== dpp.id) : [...p, dpp.id])}
                        className={`flex items-center gap-2 rounded px-2 py-1 text-left text-[11px] transition-colors ${sel ? "bg-cyan-500/15 text-white" : "text-muted-foreground hover:bg-white/5"}`}
                      >
                        <span className={`flex h-3 w-3 items-center justify-center rounded border text-[8px] ${sel ? "border-cyan-500 bg-cyan-500 text-cyan-950" : "border-white/20"}`}>
                          {sel ? "✓" : ""}
                        </span>
                        <ClipboardList className="h-3 w-3" /> {dpp.id.slice(-4)} DPP
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="text-[11px] text-muted-foreground">
            {selectedLecs.length + selectedDpps.length} items selected. Time will be split equally (~{fmtDurationShort(expectedTime / Math.max(1, selectedLecs.length + selectedDpps.length))} each).
          </div>

          <button
            onClick={save}
            disabled={saving}
            className="w-full rounded-xl px-4 py-2.5 text-sm font-bold text-black transition-transform hover:scale-[1.02] disabled:opacity-60"
            style={{ background: `linear-gradient(90deg, ${subject.color}, ${subject.color}cc)` }}
          >
            {saving ? "Saving…" : "Add to Targets"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// icon imports for the dialog
import { Video, ClipboardList } from "lucide-react";
