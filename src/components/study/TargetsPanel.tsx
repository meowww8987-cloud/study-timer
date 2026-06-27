"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlarmClock,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Flag,
  Flame,
  Play,
  Plus,
  RefreshCw,
  Target as TargetIcon,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { api, fmtDurationShort, type ChapterMeta, type SubjectMeta } from "@/lib/api";
import { useStore } from "@/lib/store";
import { useSession } from "./SessionProvider";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type TargetType = "today" | "week" | "next";

const TYPE_META: Record<TargetType, { label: string; icon: typeof Zap; color: string }> = {
  today: { label: "Today", icon: Zap, color: "#34d399" },
  week: { label: "This Week", icon: CalendarDays, color: "#22d3ee" },
  next: { label: "Next Exam", icon: Flag, color: "#a78bfa" },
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
  targetDate: string | null;
  items: TargetItemData[];
}

export default function TargetsPanel({ subject }: { subject: { id: string; name: string; color: string; exam: string } }) {
  const profile = useStore((s) => s.profile);
  const targetRev = useStore((s) => s.targetRev);
  const bumpTargets = useStore((s) => s.bumpTargets);
  const setSelectedSubject = useStore((s) => s.setSelectedSubject);
  const setSelectedChapter = useStore((s) => s.setSelectedChapter);
  const setScreen = useStore((s) => s.setScreen);
  const setHighlightItemId = useStore((s) => s.setHighlightItemId);
  const { startItem } = useSession();

  const [activeType, setActiveType] = useState<TargetType>("today");
  const [targets, setTargets] = useState<TargetData[]>([]);
  const [chapters, setChapters] = useState<ChapterMeta[]>([]);
  const [allSubjects, setAllSubjects] = useState<SubjectMeta[]>([]);
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    let active = true;
    if (!profile) return;
    api.getTargets(profile.exam, activeType)
      .then(({ targets }) => { if (active) setTargets(targets as TargetData[]); })
      .catch(console.error);
    return () => { active = false; };
  }, [profile, activeType, targetRev]);

  useEffect(() => {
    let active = true;
    api.getChapters(subject.id)
      .then(({ chapters }) => { if (active) setChapters(chapters); })
      .catch(console.error);
    if (profile) {
      api.getSubjects(profile.exam)
        .then(({ subjects }) => { if (active) setAllSubjects(subjects); })
        .catch(console.error);
    }
    return () => { active = false; };
  }, [subject.id, profile]);

  // flatten ALL items from ALL targets of the current type+subject (not just first target)
  const allItems = targets.flatMap((t) => t.items.map((it) => ({ ...it, targetId: t.id })));
  const items = allItems.filter((it) => it.subjectId === subject.id);
  const doneCount = items.filter((i) => i.completed).length;
  const totalExpected = items.reduce((a, i) => a + i.expectedTime, 0);
  const progress = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;
  // for the countdown widget, use the first "next" target (has the date)
  const nextTargetWithDate = targets.find((t) => t.targetDate);

  function findTargetForItem(itemId: string): string | null {
    const found = allItems.find((it) => it.id === itemId);
    return found?.targetId || null;
  }

  async function toggleItem(itemId: string) {
    const targetId = findTargetForItem(itemId);
    if (!targetId) return;
    try {
      await api.toggleTargetItem(targetId, itemId);
      bumpTargets();
    } catch { toast.error("Could not update"); }
  }

  async function removeItem(itemId: string) {
    const targetId = findTargetForItem(itemId);
    if (!targetId) return;
    try {
      await api.removeTargetItem(targetId, itemId);
      bumpTargets();
    } catch { toast.error("Could not remove"); }
  }

  async function startFromTarget(item: TargetItemData) {
    if (!item.chapterId) {
      toast.error("This target has no chapter — cannot start");
      return;
    }
    try {
      // fetch the chapter detail directly from API
      const { chapter: detail } = await api.getChapter(item.chapterId);
      // set the subject + chapter in store so the dashboard loads the right chapter
      const subMeta = allSubjects.find((s) => s.id === item.subjectId) || {
        id: subject.id, exam: subject.exam, name: subject.name,
        slug: subject.name.toLowerCase(), icon: "atom", color: subject.color,
        order: 0, chapterCount: 0, totalLecs: 0, doneLecs: 0, totalDpps: 0, doneDpps: 0,
      };
      setSelectedSubject(subMeta);
      setSelectedChapter({
        id: detail.id, name: detail.name, order: detail.order, subjectId: detail.subjectId,
        lectures: detail.lectures.map((l) => ({ id: l.id, completed: l.completed })),
        dpps: detail.dpps.map((d) => ({ id: d.id, status: d.status })),
        totalLecs: detail.lectures.length,
        doneLecs: detail.lectures.filter((l) => l.completed).length,
        totalDpps: detail.dpps.length,
        doneDpps: detail.dpps.filter((d) => d.status === "done").length,
        revisions: 0,
        lastRevisionAt: null,
        chapterTests: 0,
        todayStudy: 0,
        todayWaste: 0,
      });
      setScreen("dashboard");

      // start timing the item based on its kind
      if (item.kind === "lecture") {
        const lec = item.itemId
          ? detail.lectures.find((l) => l.id === item.itemId)
          : detail.lectures.find((l) => !l.completed) || detail.lectures[0];
        if (lec) {
          setHighlightItemId(lec.id);
          startItem({ kind: "lecture", id: lec.id, title: lec.title, chapterId: detail.id, chapterName: detail.name, subjectId: item.subjectId || subject.id, subjectName: item.subjectName || subject.name });
          toast.success(`Started: ${lec.title}`, { description: "Timer is running — press Ctrl+Space to toggle study/waste" });
        }
      } else if (item.kind === "dpp") {
        const dpp = item.itemId
          ? detail.dpps.find((d) => d.id === item.itemId)
          : detail.dpps.find((d) => d.status !== "done") || detail.dpps[0];
        if (dpp) {
          setHighlightItemId(dpp.id);
          startItem({ kind: "dpp", id: dpp.id, title: dpp.title, chapterId: detail.id, chapterName: detail.name, subjectId: item.subjectId || subject.id, subjectName: item.subjectName || subject.name });
          toast.success(`Started: ${dpp.title}`, { description: "Timer is running — press Ctrl+Space to toggle study/waste" });
        }
      } else if (item.kind === "revision") {
        setHighlightItemId(`rev:${detail.id}`);
        startItem({ kind: "revision", id: `rev:${detail.id}`, title: `Revision · ${detail.name}`, chapterId: detail.id, chapterName: detail.name, subjectId: item.subjectId || subject.id, subjectName: item.subjectName || subject.name });
        toast.success(`Started revision: ${detail.name}`, { description: "Timer is running — press Ctrl+Space to toggle study/waste" });
      } else if (item.kind === "test") {
        setHighlightItemId(`test:${detail.id}`);
        startItem({ kind: "test", id: `test:${detail.id}:chapter`, title: item.title || `Test · ${detail.name}`, chapterId: detail.id, chapterName: detail.name, subjectId: item.subjectId || subject.id, subjectName: item.subjectName || subject.name, testType: "chapter", testTitle: item.title || "Chapter Test" });
        toast.success(`Started test: ${item.title || detail.name}`, { description: "Timer is running — press Ctrl+Space to toggle study/waste" });
      } else if (item.kind === "practice") {
        // for practice, navigate to dashboard and let user start practice from there
        toast("Open the Practice card to start a timed session", { description: detail.name });
      }
    } catch (e) {
      console.error("startFromTarget failed", e);
      toast.error("Could not start — chapter not found");
    }
  }

  const meta = TYPE_META[activeType];

  return (
    <div className="glass-strong rounded-2xl p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <TargetIcon className="h-4 w-4" style={{ color: meta.color }} />
          <h3 className="text-sm font-bold uppercase tracking-wider">Targets</h3>
        </div>
        <button onClick={() => setAddOpen(true)} className="flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-[10px] font-bold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
          <Plus className="h-3 w-3" /> Add
        </button>
      </div>

      {/* type tabs */}
      <div className="mb-3 grid grid-cols-3 gap-1">
        {(Object.keys(TYPE_META) as TargetType[]).map((t) => {
          const m = TYPE_META[t];
          const sel = activeType === t;
          return (
            <button key={t} onClick={() => setActiveType(t)} className={`flex items-center justify-center gap-1 rounded-lg border px-2 py-1.5 text-[10px] font-bold transition-all ${sel ? "border-foreground/20 bg-accent" : "border-border bg-card/50 text-muted-foreground"}`} style={sel ? { borderColor: `${m.color}66`, color: m.color } : undefined}>
              <m.icon className="h-3 w-3" /> {m.label}
            </button>
          );
        })}
      </div>

      {/* progress bar */}
      {items.length > 0 && (
        <div className="mb-3">
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="font-semibold text-muted-foreground">{doneCount}/{items.length} done</span>
            {totalExpected > 0 && <span className="flex items-center gap-1 font-mono font-bold" style={{ color: meta.color }}><Clock className="h-2.5 w-2.5" /> {fmtDurationShort(totalExpected)}</span>}
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-border">
            <motion.div className="h-full rounded-full" style={{ background: `linear-gradient(90deg, ${meta.color}, ${meta.color}aa)` }} initial={{ width: 0 }} animate={{ width: `${progress}%` }} transition={{ duration: 0.6 }} />
          </div>
        </div>
      )}

      {/* items */}
      <div className="space-y-1.5">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.div key={item.id} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} className={`group flex items-center gap-2 rounded-lg border px-2.5 py-2 transition-colors ${item.completed ? "border-emerald-500/30 bg-emerald-500/8" : "border-border bg-card/50"}`}>
              <button onClick={() => toggleItem(item.id)} className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-all ${item.completed ? "border-emerald-500 bg-emerald-500 text-emerald-950" : "border-border hover:border-foreground/40"}`}>
                {item.completed && <Check className="h-3 w-3" strokeWidth={3} />}
              </button>
              <div className="min-w-0 flex-1">
                <div className={`truncate text-xs font-semibold ${item.completed ? "text-muted-foreground line-through" : "text-foreground"}`}>{item.title}</div>
                <div className="flex items-center gap-1.5 text-[9px] text-muted-foreground">
                  <span className="rounded px-1 py-0.5 font-bold uppercase" style={{ color: item.subjectColor || meta.color }}>{item.kind}</span>
                  {item.chapterName && <span className="truncate">{item.chapterName}</span>}
                  {item.expectedTime > 0 && <span className="font-mono">· {fmtDurationShort(item.expectedTime)}</span>}
                </div>
              </div>
              {!item.completed && (
                <button onClick={() => void startFromTarget(item)} className="flex h-6 w-6 items-center justify-center rounded-md border border-emerald-500/40 text-emerald-500 transition-colors hover:bg-emerald-500/15" title="Start now">
                  <Play className="h-3 w-3 fill-current" />
                </button>
              )}
              <button onClick={() => removeItem(item.id)} className="text-muted-foreground/0 transition-colors group-hover:text-rose-500"><X className="h-3 w-3" /></button>
            </motion.div>
          ))}
        </AnimatePresence>
        {items.length === 0 && <div className="py-4 text-center text-[11px] text-muted-foreground">No {meta.label.toLowerCase()} targets yet.</div>}
      </div>

      {/* Next Exam countdown widget — only for "next" tab, shown below items */}
      {activeType === "next" && (
        <NextExamCountdown target={nextTargetWithDate} subject={subject} onSaved={() => bumpTargets()} />
      )}

      <SimpleAddDialog open={addOpen} onOpenChange={setAddOpen} targetType={activeType} subject={subject} chapters={chapters} allSubjects={allSubjects} onSaved={() => { bumpTargets(); setAddOpen(false); }} />
    </div>
  );
}

// ===== Next Exam Countdown — part of the targets panel =====
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function getNextDate(lastUsed: string | null): { day: number; month: number; year: number } {
  if (lastUsed) {
    const d = new Date(lastUsed);
    return { day: d.getDate(), month: d.getMonth(), year: d.getFullYear() };
  }
  // default: 7 days from now
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return { day: d.getDate(), month: d.getMonth(), year: d.getFullYear() };
}

function NextExamCountdown({ target, subject, onSaved }: { target: TargetData | undefined; subject: { exam: string }; onSaved: () => void }) {
  // use a consistent initial date (no localStorage during render to avoid hydration mismatch)
  const lastUsedKey = "studyforge_last_exam_date";
  // default: 7 days from now (same on server + client since both use "now" roughly)
  const defaultDate = new Date();
  defaultDate.setDate(defaultDate.getDate() + 7);
  const initial = target?.targetDate ? new Date(target.targetDate) : defaultDate;

  const [selDay, setSelDay] = useState(initial.getDate());
  const [selMonth, setSelMonth] = useState(initial.getMonth());
  const [selYear, setSelYear] = useState(initial.getFullYear());
  const [t, setT] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });
  const [forceEdit, setForceEdit] = useState(false);
  const editing = forceEdit || !target?.targetDate;

  // load last-used date from localStorage AFTER mount (avoids hydration mismatch)
  useEffect(() => {
    if (!target?.targetDate) {
      const saved = localStorage.getItem(lastUsedKey);
      if (saved) {
        const d = new Date(saved);
        queueMicrotask(() => {
          setSelDay(d.getDate());
          setSelMonth(d.getMonth());
          setSelYear(d.getFullYear());
        });
      }
    }
  }, [target?.targetDate, lastUsedKey]);

  useEffect(() => {
    if (!target?.targetDate) return;
    const target_ms = new Date(target.targetDate).getTime();
    const update = () => {
      const now = Date.now();
      let d = Math.max(0, target_ms - now);
      const days = Math.floor(d / 86400000);
      d -= days * 86400000;
      const hours = Math.floor(d / 3600000);
      d -= hours * 3600000;
      const mins = Math.floor(d / 60000);
      d -= mins * 60000;
      const secs = Math.floor(d / 1000);
      setT({ days, hours, mins, secs });
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [target?.targetDate]);

  // days in the selected month/year
  const daysInMonth = new Date(selYear, selMonth + 1, 0).getDate();
  const validDay = Math.min(selDay, daysInMonth);

  async function saveDate() {
    const dateStr = `${selYear}-${String(selMonth + 1).padStart(2, "0")}-${String(validDay).padStart(2, "0")}T00:00:00.000Z`;
    try {
      // save to localStorage so it's remembered next time
      if (typeof window !== "undefined") localStorage.setItem(lastUsedKey, dateStr);
      if (target) {
        await api.updateTarget(target.id, { targetDate: dateStr });
      } else {
        await api.createTarget({
          type: "next",
          exam: subject.exam,
          title: "Next Exam",
          expectedTime: 0,
          targetDate: dateStr,
          items: [],
        });
      }
      toast.success("Exam date set");
      setForceEdit(false);
      onSaved();
    } catch {
      toast.error("Could not save date");
    }
  }

  async function clearDate() {
    if (!target) return;
    try {
      await api.updateTarget(target.id, { targetDate: null });
      setForceEdit(true);
      onSaved();
    } catch {
      toast.error("Could not clear date");
    }
  }

  const urgent = t.days <= 7 && target?.targetDate;
  const color = urgent ? "#fb7185" : "#a78bfa";
  const currentYear = new Date().getFullYear();
  const years = [currentYear, currentYear + 1, currentYear + 2];

  if (editing || !target?.targetDate) {
    return (
      <div className="mt-3 rounded-xl border border-violet-500/30 bg-violet-500/5 p-3">
        <div className="mb-2 flex items-center gap-1.5">
          <Flag className="h-3.5 w-3.5 text-violet-500" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-violet-500">Set Exam Date</span>
        </div>
        <p className="mb-2 text-[10px] text-muted-foreground">When is this class test / weekly exam?</p>
        <div className="flex gap-1.5">
          {/* Day dropdown */}
          <select
            value={validDay}
            onChange={(e) => setSelDay(Number(e.target.value))}
            className="flex-1 rounded-lg border border-border bg-card px-2 py-2 text-sm font-bold outline-none focus:border-violet-500/60"
          >
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d} className="bg-card">{d}</option>
            ))}
          </select>
          {/* Month dropdown */}
          <select
            value={selMonth}
            onChange={(e) => setSelMonth(Number(e.target.value))}
            className="flex-1 rounded-lg border border-border bg-card px-2 py-2 text-sm font-bold outline-none focus:border-violet-500/60"
          >
            {MONTH_NAMES.map((m, i) => (
              <option key={i} value={i} className="bg-card">{m}</option>
            ))}
          </select>
          {/* Year dropdown */}
          <select
            value={selYear}
            onChange={(e) => setSelYear(Number(e.target.value))}
            className="w-20 rounded-lg border border-border bg-card px-2 py-2 text-sm font-bold outline-none focus:border-violet-500/60"
          >
            {years.map((y) => (
              <option key={y} value={y} className="bg-card">{y}</option>
            ))}
          </select>
          <button
            onClick={saveDate}
            className="rounded-lg bg-violet-500 px-3 py-2 text-xs font-bold text-white transition-transform hover:scale-105"
          >
            Set
          </button>
        </div>
        <p className="mt-1.5 text-[9px] text-muted-foreground">
          Selected: {validDay} {MONTH_NAMES[selMonth]} {selYear}
        </p>
      </div>
    );
  }

  return (
    <div className={`relative mt-3 overflow-hidden rounded-xl border p-4 ${urgent ? "border-rose-500/40 bg-rose-500/5" : "border-violet-500/30 bg-violet-500/5"}`}>
      <div className="pointer-events-none absolute -top-10 left-1/2 h-24 w-48 -translate-x-1/2 rounded-full blur-2xl" style={{ backgroundColor: color, opacity: 0.15 }} />
      <div className="relative">
        <div className="mb-2 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <AlarmClock className="h-3.5 w-3.5" style={{ color }} />
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color }}>Time Left</span>
          </div>
          <button onClick={clearDate} className="text-[9px] text-muted-foreground transition-colors hover:text-rose-500">Change date</button>
        </div>
        <div className="text-center">
          <div className="flex items-baseline justify-center gap-1">
            <span className="font-mono text-3xl font-black tabular-nums" style={{ color }}>{t.days}</span>
            <span className="text-[10px] font-bold text-muted-foreground">days</span>
          </div>
          <div className="mt-0.5 flex items-center justify-center gap-2 font-mono text-xs font-bold text-foreground">
            <span>{String(t.hours).padStart(2, "0")}h</span>
            <span className="text-muted-foreground">:</span>
            <span>{String(t.mins).padStart(2, "0")}m</span>
            <span className="text-muted-foreground">:</span>
            <span style={{ color }}>{String(t.secs).padStart(2, "0")}s</span>
          </div>
          <div className="mt-1 text-[9px] text-muted-foreground">
            {new Date(target.targetDate).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ===== Simplified Add Dialog: Subject → Chapter → Type → Item → Expected time =====
function SimpleAddDialog({
  open, onOpenChange, targetType, subject, chapters, allSubjects, onSaved,
}: {
  open: boolean; onOpenChange: (v: boolean) => void; targetType: TargetType;
  subject: { id: string; name: string; color: string; exam: string };
  chapters: ChapterMeta[]; allSubjects: SubjectMeta[]; onSaved: () => void;
}) {
  const [step, setStep] = useState(0);
  const [selSubject, setSelSubject] = useState<SubjectMeta | null>(null);
  const [selChapterId, setSelChapterId] = useState<string>("");
  const [selKind, setSelKind] = useState<string>("lecture");
  const [selItemId, setSelItemId] = useState<string>("");
  const [expectedTime, setExpectedTime] = useState(1800);
  const [chapData, setChapData] = useState<{ lectures: { id: string; title: string }[]; dpps: { id: string; title: string }[] } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) { setStep(0); setSelSubject(null); setSelChapterId(""); setSelKind("lecture"); setSelItemId(""); setExpectedTime(1800); }
  }, [open]);

  // auto-select the current subject on open
  useEffect(() => {
    if (open && allSubjects.length > 0 && !selSubject) {
      const cur = allSubjects.find((s) => s.id === subject.id) || allSubjects[0];
      setSelSubject(cur);
    }
  }, [open, allSubjects, subject.id, selSubject]);

  // load chapters when subject changes
  const [subjChapters, setSubjChapters] = useState<ChapterMeta[]>([]);
  useEffect(() => {
    if (!selSubject) return;
    let active = true;
    api.getChapters(selSubject.id).then(({ chapters }) => { if (active) setSubjChapters(chapters); }).catch(console.error);
    return () => { active = false; };
  }, [selSubject]);

  // load chapter detail when chapter changes
  useEffect(() => {
    if (!selChapterId) { setChapData(null); return; }
    let active = true;
    api.getChapter(selChapterId).then(({ chapter }) => {
      if (!active) return;
      setChapData({
        lectures: chapter.lectures.map((l) => ({ id: l.id, title: l.title })),
        dpps: chapter.dpps.map((d) => ({ id: d.id, title: d.title })),
      });
    }).catch(console.error);
    return () => { active = false; };
  }, [selChapterId]);

  const kinds = [
    { id: "lecture", label: "Lecture", icon: "🎬", color: "#34d399" },
    { id: "dpp", label: "DPP", icon: "📝", color: "#22d3ee" },
    { id: "revision", label: "Revision", icon: "🔄", color: "#f59e0b" },
    { id: "practice", label: "Practice", icon: "🧠", color: "#a78bfa" },
    { id: "test", label: "Test", icon: "🧪", color: "#fb7185" },
  ];

  const availableItems = selKind === "lecture" ? chapData?.lectures : selKind === "dpp" ? chapData?.dpps : [];

  async function save() {
    if (!selSubject || !selChapterId) return;
    setSaving(true);
    try {
      const ch = subjChapters.find((c) => c.id === selChapterId);
      const itemTitle = selKind === "lecture" || selKind === "dpp"
        ? (availableItems?.find((i) => i.id === selItemId)?.title || `${selKind}`)
        : `${selKind} · ${ch?.name || ""}`;
      await api.createTarget({
        type: targetType, exam: subject.exam,
        title: `${selSubject.name} ${targetType}`,
        expectedTime,
        items: [{
          kind: selKind,
          itemId: selItemId || null,
          chapterId: selChapterId,
          chapterName: ch?.name || "",
          subjectId: selSubject.id, subjectName: selSubject.name, subjectColor: selSubject.color,
          title: itemTitle, expectedTime,
        }],
      });
      toast.success("Target added");
      onSaved();
    } catch { toast.error("Could not save"); }
    finally { setSaving(false); }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-border bg-card/95 p-0 backdrop-blur-2xl sm:max-w-md">
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Plus className="h-4 w-4" style={{ color: TYPE_META[targetType].color }} />
            Add to {TYPE_META[targetType].label}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 px-5 py-4">
          {/* Pull from other targets (sync) */}
          {targetType !== "next" && (
            <PullFromSection targetType={targetType} subject={subject} onSaved={onSaved} />
          )}

          {/* Step 1: Subject */}
          <div>
            <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">1. Subject</label>
            <div className="flex flex-wrap gap-2">
              {allSubjects.map((s) => (
                <button key={s.id} onClick={() => { setSelSubject(s); setSelChapterId(""); setSelItemId(""); }} className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold transition-all ${selSubject?.id === s.id ? "border-foreground/20" : "border-border text-muted-foreground hover:text-foreground"}`} style={selSubject?.id === s.id ? { borderColor: `${s.color}66`, color: s.color, background: `${s.color}11` } : undefined}>
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} /> {s.name}
                </button>
              ))}
            </div>
          </div>

          {/* Step 2: Chapter */}
          {selSubject && (
            <div>
              <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">2. Chapter</label>
              <select value={selChapterId} onChange={(e) => { setSelChapterId(e.target.value); setSelItemId(""); }} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-emerald-500/60">
                <option value="">Select a chapter...</option>
                {subjChapters.map((c) => <option key={c.id} value={c.id} className="bg-card">{c.name}</option>)}
              </select>
            </div>
          )}

          {/* Step 3: Type */}
          {selChapterId && (
            <div>
              <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">3. Type</label>
              <div className="flex flex-wrap gap-2">
                {kinds.map((k) => (
                  <button key={k.id} onClick={() => { setSelKind(k.id); setSelItemId(""); }} className={`flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold transition-all ${selKind === k.id ? "border-foreground/20" : "border-border text-muted-foreground hover:text-foreground"}`} style={selKind === k.id ? { borderColor: `${k.color}66`, color: k.color, background: `${k.color}11` } : undefined}>
                    <span>{k.icon}</span> {k.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Step 4: Item (only for lecture/dpp) */}
          {selChapterId && (selKind === "lecture" || selKind === "dpp") && chapData && (
            <div>
              <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">4. {selKind === "lecture" ? "Lecture" : "DPP"}</label>
              <select value={selItemId} onChange={(e) => setSelItemId(e.target.value)} className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm outline-none focus:border-emerald-500/60">
                <option value="">Select...</option>
                {availableItems?.map((i) => <option key={i.id} value={i.id} className="bg-card">{i.title}</option>)}
              </select>
            </div>
          )}

          {/* Step 5: Expected time */}
          {selChapterId && (
            <div>
              <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Expected time</label>
              <div className="flex items-center gap-2">
                <input type="number" value={Math.round(expectedTime / 60)} min={5} max={600} onChange={(e) => setExpectedTime(Number(e.target.value) * 60)} className="w-24 rounded-lg border border-border bg-card px-3 py-2 text-center font-mono text-lg font-bold outline-none" />
                <span className="text-sm text-muted-foreground">minutes</span>
              </div>
            </div>
          )}

          <button onClick={save} disabled={saving || !selChapterId} className="w-full rounded-xl px-4 py-2.5 text-sm font-bold text-black transition-transform hover:scale-[1.02] disabled:opacity-50" style={{ background: `linear-gradient(90deg, ${TYPE_META[targetType].color}, ${TYPE_META[targetType].color}cc)` }}>
            {saving ? "Saving..." : "Add Target"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ===== Pull From Section — sync items from weekly/next-exam targets =====
function PullFromSection({ targetType, subject, onSaved }: { targetType: TargetType; subject: { id: string; name: string; color: string; exam: string }; onSaved: () => void }) {
  const [sourceTargets, setSourceTargets] = useState<TargetData[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [pulled, setPulled] = useState(false);
  const [expanded, setExpanded] = useState(false);

  // determine which types to pull from
  const sources = targetType === "today" ? ["week", "next"] : targetType === "week" ? ["next"] : [];

  useEffect(() => {
    if (sources.length === 0) return;
    let active = true;
    Promise.all(sources.map((t) => api.getTargets(subject.exam, t)))
      .then((results) => {
        if (!active) return;
        const all = results.flatMap((r) => r.targets as TargetData[]);
        setSourceTargets(all);
      })
      .catch(console.error);
    return () => { active = false; };
  }, [subject.exam]);

  const availableItems = sourceTargets
    .flatMap((t) => t.items.map((it) => ({ ...it, sourceType: t.type })))
    .filter((it) => it.subjectId === subject.id && !it.completed);

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAll() {
    setSelected(new Set(availableItems.map((i) => i.id)));
  }
  function selectNone() {
    setSelected(new Set());
  }

  async function pullSelected() {
    const toPull = availableItems.filter((it) => selected.has(it.id));
    if (toPull.length === 0) return;
    setPulled(true);
    try {
      await api.createTarget({
        type: targetType,
        exam: subject.exam,
        title: `${subject.name} ${targetType} (synced)`,
        expectedTime: toPull.reduce((a, i) => a + i.expectedTime, 0),
        items: toPull.map((it) => ({
          kind: it.kind,
          itemId: it.itemId,
          chapterId: it.chapterId,
          chapterName: it.chapterName,
          subjectId: it.subjectId,
          subjectName: it.subjectName,
          subjectColor: it.subjectColor,
          title: it.title,
          expectedTime: it.expectedTime,
        })),
      });
      toast.success(`Pulled ${toPull.length} item${toPull.length > 1 ? "s" : ""} from ${sources.join(" & ")} targets`);
      setSelected(new Set());
      setExpanded(false);
      onSaved();
    } catch {
      toast.error("Could not pull items");
    } finally {
      setPulled(false);
    }
  }

  if (availableItems.length === 0) return null;

  const sourceLabel: Record<string, string> = { week: "Weekly", next: "Exam", today: "Today" };

  return (
    <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-3">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between"
      >
        <div className="flex items-center gap-1.5">
          <RefreshCw className="h-3.5 w-3.5 text-violet-500" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-violet-500">Sync from {sources.map((s) => sourceLabel[s]).join(" / ")}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] text-muted-foreground">{availableItems.length} available</span>
          <ChevronDown className={`h-3 w-3 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} />
        </div>
      </button>

      {expanded && (
        <div className="mt-2">
          {/* select all / none */}
          <div className="mb-1.5 flex items-center gap-2 text-[10px]">
            <button onClick={selectAll} className="font-bold text-violet-500 hover:underline">Select all</button>
            <span className="text-muted-foreground">·</span>
            <button onClick={selectNone} className="font-bold text-muted-foreground hover:underline">Clear</button>
            <span className="ml-auto font-mono text-muted-foreground">{selected.size} selected</span>
          </div>

          {/* item list with checkboxes */}
          <div className="max-h-32 space-y-1 overflow-y-auto rounded-lg border border-border bg-card/30 p-1.5">
            {availableItems.map((it) => {
              const isSel = selected.has(it.id);
              return (
                <button
                  key={it.id}
                  onClick={() => toggleSelect(it.id)}
                  className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[11px] transition-colors ${isSel ? "bg-violet-500/15" : "hover:bg-white/5"}`}
                >
                  <span className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${isSel ? "border-violet-500 bg-violet-500 text-white" : "border-border"}`}>
                    {isSel && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                  </span>
                  <span className="truncate">{it.title}</span>
                  <span className="ml-auto shrink-0 rounded px-1 text-[8px] font-bold uppercase" style={{ color: it.subjectColor || "#a78bfa" }}>
                    {sourceLabel[it.sourceType] || it.sourceType}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            onClick={pullSelected}
            disabled={pulled || selected.size === 0}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-violet-500 px-3 py-2 text-xs font-bold text-white transition-transform hover:scale-[1.02] disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${pulled ? "animate-spin" : ""}`} />
            {pulled ? "Pulling..." : `Pull ${selected.size} selected`}
          </button>
        </div>
      )}
    </div>
  );
}
