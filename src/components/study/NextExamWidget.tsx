"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlarmClock, Calendar, Check, ChevronRight, Clock, Flag, Flame, Plus, Target as TargetIcon, Trash2, X } from "lucide-react";
import { api, fmtDurationShort, type Profile } from "@/lib/api";
import { useStore } from "@/lib/store";
import { useSession } from "./SessionProvider";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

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

function diff(target: number) {
  const now = Date.now();
  let d = Math.max(0, target - now);
  const days = Math.floor(d / 86400000);
  d -= days * 86400000;
  const hours = Math.floor(d / 3600000);
  d -= hours * 3600000;
  const mins = Math.floor(d / 60000);
  d -= mins * 60000;
  const secs = Math.floor(d / 1000);
  return { days, hours, mins, secs };
}

export default function NextExamWidget({ profile }: { profile: Profile }) {
  const targetRev = useStore((s) => s.targetRev);
  const bumpTargets = useStore((s) => s.bumpTargets);
  const setScreen = useStore((s) => s.setScreen);
  const setSelectedSubject = useStore((s) => s.setSelectedSubject);
  const setSelectedChapter = useStore((s) => s.setSelectedChapter);
  const { startItem } = useSession();

  const [targets, setTargets] = useState<TargetData[]>([]);
  const [t, setT] = useState(() => diff(new Date(profile.examDate).getTime()));
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    let active = true;
    api.getTargets(profile.exam, "next")
      .then(({ targets }) => { if (active) setTargets(targets as TargetData[]); })
      .catch(console.error);
    return () => { active = false; };
  }, [profile, targetRev]);

  useEffect(() => {
    const target = new Date(profile.examDate).getTime();
    const id = setInterval(() => setT(diff(target)), 1000);
    return () => clearInterval(id);
  }, [profile.examDate]);

  const myTarget = targets[0];
  const items = myTarget?.items || [];
  const doneCount = items.filter((i) => i.completed).length;
  const totalExpected = items.reduce((a, i) => a + i.expectedTime, 0);
  const progress = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;
  const urgent = t.days <= 30;

  async function toggleItem(itemId: string) {
    if (!myTarget) return;
    try { await api.toggleTargetItem(myTarget.id, itemId); bumpTargets(); }
    catch { toast.error("Could not update"); }
  }

  async function removeItem(itemId: string) {
    if (!myTarget) return;
    try { await api.removeTargetItem(myTarget.id, itemId); bumpTargets(); }
    catch { toast.error("Could not remove"); }
  }

  return (
    <div className={`relative overflow-hidden rounded-3xl border p-6 ${urgent ? "border-rose-500/40" : "border-violet-500/40"}`} style={{ background: urgent ? "linear-gradient(135deg, oklch(0.25 0.06 20 / 0.6), oklch(0.2 0.04 255 / 0.6))" : "linear-gradient(135deg, oklch(0.2 0.05 300 / 0.4), oklch(0.18 0.04 255 / 0.6))" }}>
      {/* animated background glow */}
      <div className={`pointer-events-none absolute -top-20 left-1/2 h-48 w-80 -translate-x-1/2 rounded-full blur-3xl ${urgent ? "bg-rose-500/20 anim-pulse-danger" : "bg-violet-500/20"}`} />
      <div className="pointer-events-none absolute inset-0 grid-bg anim-grid-pan opacity-10" />

      <div className="relative">
        {/* header */}
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <motion.div animate={{ rotate: urgent ? [0, -8, 8, -8, 0] : 0, scale: urgent ? [1, 1.1, 1] : 1 }} transition={{ duration: 1.4, repeat: urgent ? Infinity : 0 }} className={`flex h-10 w-10 items-center justify-center rounded-xl ${urgent ? "bg-rose-500/20 border border-rose-500/40" : "bg-violet-500/20 border border-violet-500/40"}`}>
              <Flag className={`h-5 w-5 ${urgent ? "text-rose-400" : "text-violet-400"}`} />
            </motion.div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Next Exam Target</div>
              <div className="text-sm font-black text-foreground">{profile.examName}</div>
            </div>
          </div>
          {urgent && (
            <div className="flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-1 text-[10px] font-bold text-rose-400">
              <Flame className="h-3 w-3" /> URGENT
            </div>
          )}
        </div>

        {/* big countdown */}
        <div className="mb-4 text-center">
          <div className="flex items-baseline justify-center gap-2">
            <motion.span key={t.days} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={`font-mono text-6xl font-black tabular-nums sm:text-7xl ${urgent ? "text-rose-400 text-glow-danger" : "text-violet-400 text-glow"}`}>
              {t.days}
            </motion.span>
            <span className="text-lg font-bold text-muted-foreground">days</span>
          </div>
          <div className="mt-1 flex items-center justify-center gap-3 font-mono text-sm font-bold text-foreground">
            <span>{String(t.hours).padStart(2, "0")}h</span>
            <span className="text-muted-foreground">:</span>
            <span>{String(t.mins).padStart(2, "0")}m</span>
            <span className="text-muted-foreground">:</span>
            <span className={urgent ? "text-rose-400" : "text-violet-400"}>{String(t.secs).padStart(2, "0")}s</span>
          </div>
          <div className="mt-1 text-[10px] text-muted-foreground">
            {new Date(profile.examDate).toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </div>
        </div>

        {/* progress bar */}
        {items.length > 0 && (
          <div className="mb-4">
            <div className="mb-1 flex items-center justify-between text-[11px]">
              <span className="font-semibold text-muted-foreground">{doneCount}/{items.length} targets done</span>
              <span className="font-mono font-bold" style={{ color: urgent ? "#fb7185" : "#a78bfa" }}>{progress}%</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-border">
              <motion.div
                className="h-full rounded-full"
                style={{ background: urgent ? "linear-gradient(90deg, #fb7185, #f43f5e)" : "linear-gradient(90deg, #a78bfa, #8b5cf6)" }}
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.8 }}
              />
            </div>
            {totalExpected > 0 && (
              <div className="mt-1 flex items-center justify-between text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1"><Clock className="h-2.5 w-2.5" /> {fmtDurationShort(totalExpected)} planned</span>
                <span>{items.length - doneCount} remaining</span>
              </div>
            )}
          </div>
        )}

        {/* target items */}
        <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
          <AnimatePresence initial={false}>
            {items.map((item) => (
              <motion.div key={item.id} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} className={`group flex items-center gap-2 rounded-lg border px-2.5 py-1.5 ${item.completed ? "border-emerald-500/30 bg-emerald-500/8" : "border-white/10 bg-white/5"}`}>
                <button onClick={() => toggleItem(item.id)} className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-all ${item.completed ? "border-emerald-500 bg-emerald-500 text-emerald-950" : "border-white/20 hover:border-white/40"}`}>
                  {item.completed && <Check className="h-3 w-3" strokeWidth={3} />}
                </button>
                <div className="min-w-0 flex-1">
                  <div className={`truncate text-xs font-semibold ${item.completed ? "text-muted-foreground line-through" : "text-foreground"}`}>{item.title}</div>
                  <div className="flex items-center gap-1.5 text-[9px] text-muted-foreground">
                    <span className="rounded px-1 font-bold uppercase" style={{ color: item.subjectColor || "#a78bfa" }}>{item.kind}</span>
                    {item.expectedTime > 0 && <span className="font-mono">· {fmtDurationShort(item.expectedTime)}</span>}
                  </div>
                </div>
                <button onClick={() => removeItem(item.id)} className="text-muted-foreground/0 transition-colors group-hover:text-rose-400"><X className="h-3 w-3" /></button>
              </motion.div>
            ))}
          </AnimatePresence>
          {items.length === 0 && (
            <div className="py-4 text-center text-[11px] text-muted-foreground">
              No exam targets yet. Add what you need to complete before the exam.
            </div>
          )}
        </div>

        {/* add button */}
        <button onClick={() => setAddOpen(true)} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/20 py-2 text-xs font-bold text-muted-foreground transition-colors hover:border-violet-400/50 hover:text-violet-400">
          <Plus className="h-3.5 w-3.5" /> Add Exam Target
        </button>
      </div>

      <NextExamAddDialog open={addOpen} onOpenChange={setAddOpen} profile={profile} onSaved={() => { bumpTargets(); setAddOpen(false); }} />
    </div>
  );
}

function NextExamAddDialog({ open, onOpenChange, profile, onSaved }: { open: boolean; onOpenChange: (v: boolean) => void; profile: Profile; onSaved: () => void }) {
  const [subjects, setSubjects] = useState<any[]>([]);
  const [selSubjectId, setSelSubjectId] = useState("");
  const [chapters, setChapters] = useState<any[]>([]);
  const [selChapterId, setSelChapterId] = useState("");
  const [selKind, setSelKind] = useState("lecture");
  const [chapData, setChapData] = useState<{ lectures: any[]; dpps: any[] } | null>(null);
  const [selItemId, setSelItemId] = useState("");
  const [expectedTime, setExpectedTime] = useState(3600);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      api.getSubjects(profile.exam).then(({ subjects }) => {
        setSubjects(subjects);
        if (subjects[0]) setSelSubjectId(subjects[0].id);
      }).catch(console.error);
    }
  }, [open, profile.exam]);

  useEffect(() => {
    if (!selSubjectId) return;
    api.getChapters(selSubjectId).then(({ chapters }) => setChapters(chapters)).catch(console.error);
  }, [selSubjectId]);

  useEffect(() => {
    if (!selChapterId) { setChapData(null); return; }
    api.getChapter(selChapterId).then(({ chapter }) => {
      setChapData({ lectures: chapter.lectures, dpps: chapter.dpps });
    }).catch(console.error);
  }, [selChapterId]);

  async function save() {
    if (!selSubjectId || !selChapterId) return;
    setSaving(true);
    try {
      const subj = subjects.find((s) => s.id === selSubjectId);
      const ch = chapters.find((c) => c.id === selChapterId);
      const items = selKind === "lecture" ? chapData?.lectures : chapData?.dpps;
      const item = items?.find((i) => i.id === selItemId);
      const title = item ? item.title : `${selKind} · ${ch?.name || ""}`;
      await api.createTarget({
        type: "next", exam: profile.exam,
        title: `${subj?.name || ""} exam target`,
        expectedTime,
        items: [{
          kind: selKind,
          itemId: selItemId || null,
          chapterId: selChapterId,
          chapterName: ch?.name || "",
          subjectId: subj?.id, subjectName: subj?.name, subjectColor: subj?.color,
          title, expectedTime,
        }],
      });
      toast.success("Exam target added");
      onSaved();
    } catch { toast.error("Could not save"); }
    finally { setSaving(false); }
  }

  const kinds = [
    { id: "lecture", label: "Lecture", icon: "🎬", color: "#34d399" },
    { id: "dpp", label: "DPP", icon: "📝", color: "#22d3ee" },
    { id: "revision", label: "Revision", icon: "🔄", color: "#f59e0b" },
    { id: "practice", label: "Practice", icon: "🧠", color: "#a78bfa" },
    { id: "test", label: "Test", icon: "🧪", color: "#fb7185" },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-violet-500/30 bg-card/95 p-0 backdrop-blur-2xl sm:max-w-md">
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Flag className="h-4 w-4 text-violet-500" /> Add Exam Target
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 px-5 py-4">
          {/* subject */}
          <div>
            <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">1. Subject</label>
            <select value={selSubjectId} onChange={(e) => { setSelSubjectId(e.target.value); setSelChapterId(""); setSelItemId(""); }} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-violet-500/60">
              <option value="">Select...</option>
              {subjects.map((s) => <option key={s.id} value={s.id} className="bg-card">{s.name}</option>)}
            </select>
          </div>
          {/* chapter */}
          {selSubjectId && (
            <div>
              <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">2. Chapter</label>
              <select value={selChapterId} onChange={(e) => { setSelChapterId(e.target.value); setSelItemId(""); }} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-violet-500/60">
                <option value="">Select...</option>
                {chapters.map((c) => <option key={c.id} value={c.id} className="bg-card">{c.name}</option>)}
              </select>
            </div>
          )}
          {/* type */}
          {selChapterId && (
            <div>
              <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">3. Type</label>
              <div className="flex flex-wrap gap-2">
                {kinds.map((k) => (
                  <button key={k.id} onClick={() => { setSelKind(k.id); setSelItemId(""); }} className={`flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold transition-all ${selKind === k.id ? "border-foreground/20" : "border-border text-muted-foreground"}`} style={selKind === k.id ? { borderColor: `${k.color}66`, color: k.color, background: `${k.color}11` } : undefined}>
                    <span>{k.icon}</span> {k.label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {/* item */}
          {selChapterId && (selKind === "lecture" || selKind === "dpp") && chapData && (
            <div>
              <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">4. {selKind === "lecture" ? "Lecture" : "DPP"}</label>
              <select value={selItemId} onChange={(e) => setSelItemId(e.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-violet-500/60">
                <option value="">Select...</option>
                {(selKind === "lecture" ? chapData.lectures : chapData.dpps).map((i) => <option key={i.id} value={i.id} className="bg-card">{i.title}</option>)}
              </select>
            </div>
          )}
          {/* expected time */}
          {selChapterId && (
            <div>
              <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Expected time</label>
              <div className="flex items-center gap-2">
                <input type="number" value={Math.round(expectedTime / 60)} min={5} max={600} onChange={(e) => setExpectedTime(Number(e.target.value) * 60)} className="w-24 rounded-lg border border-border bg-card px-3 py-2 text-center font-mono text-lg font-bold outline-none" />
                <span className="text-sm text-muted-foreground">minutes</span>
              </div>
            </div>
          )}
          <button onClick={save} disabled={saving || !selChapterId} className="w-full rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 py-2.5 text-sm font-bold text-white transition-transform hover:scale-[1.02] disabled:opacity-50">
            {saving ? "Saving..." : "Add Exam Target"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
