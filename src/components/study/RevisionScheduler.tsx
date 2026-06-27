"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertCircle,
  BookOpen,
  Brain,
  CalendarClock,
  Check,
  ChevronRight,
  Clock,
  Flame,
  History,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Zap,
} from "lucide-react";
import { api, type ChapterMeta, type RevisionScheduleItem, type SubjectMeta } from "@/lib/api";
import { useStore } from "@/lib/store";
import { toast } from "sonner";
import TopBar from "./TopBar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

// --- SM-2 quality options shown to the user (maps to 0-5 scale) ---
const QUALITY_OPTIONS: {
  label: string;
  value: number;
  color: string;
  hint: string;
}[] = [
  { label: "Again", value: 0, color: "#fb7185", hint: "Forgot it — start over" },
  { label: "Hard", value: 3, color: "#f59e0b", hint: "Struggled, but got it" },
  { label: "Good", value: 4, color: "#34d399", hint: "Recalled with effort" },
  { label: "Easy", value: 5, color: "#a78bfa", hint: "Instant recall" },
];

const MASTERY_INTERVAL_DAYS = 21; // interval ≥ 21d counts as "mastered"
const UPCOMING_WINDOW_DAYS = 7; // chapters due within the next 7 days

function relativeDueLabel(nextReviewAt: string): { label: string; tone: "due" | "soon" | "future" } {
  const now = Date.now();
  const next = new Date(nextReviewAt).getTime();
  const diffMs = next - now;
  const diffMin = Math.round(diffMs / 60000);
  const diffH = Math.round(diffMs / 3_600_000);
  const diffD = Math.round(diffMs / 86_400_000);
  if (diffMs <= 0) {
    if (diffMin > -60) return { label: `${Math.abs(diffMin)}m overdue`, tone: "due" };
    if (diffH > -24) return { label: `${Math.abs(diffH)}h overdue`, tone: "due" };
    return { label: `${Math.abs(diffD)}d overdue`, tone: "due" };
  }
  if (diffMin < 60) return { label: `in ${diffMin}m`, tone: "soon" };
  if (diffH < 24) return { label: `in ${diffH}h`, tone: "soon" };
  if (diffD <= UPCOMING_WINDOW_DAYS) return { label: `in ${diffD}d`, tone: "soon" };
  return { label: `in ${diffD}d`, tone: "future" };
}

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function RevisionScheduler() {
  const setScreen = useStore((s) => s.setScreen);
  const profile = useStore((s) => s.profile);

  const [schedule, setSchedule] = useState<RevisionScheduleItem[] | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Load schedule on mount and when profile changes.
  useEffect(() => {
    if (!profile) return;
    let active = true;
    api
      .getRevisionSchedule()
      .then(({ schedule }) => {
        if (active) setSchedule(schedule);
      })
      .catch((e) => {
        console.error(e);
        if (active) setSchedule([]);
      });
    return () => {
      active = false;
    };
  }, [profile]);

  // Tick every 30s so "due now" / "overdue" labels stay fresh without reload.
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  const { due, upcoming, mastered, total, avgEase } = useMemo(() => {
    const list = schedule || [];
    const now = Date.now();
    const horizon = now + UPCOMING_WINDOW_DAYS * 86_400_000;
    const due = list.filter((s) => new Date(s.nextReviewAt).getTime() <= now);
    const upcoming = list.filter((s) => {
      const t = new Date(s.nextReviewAt).getTime();
      return t > now && t <= horizon;
    });
    const mastered = list.filter((s) => s.interval >= MASTERY_INTERVAL_DAYS).length;
    const avgEase =
      list.length > 0 ? list.reduce((a, s) => a + s.easeFactor, 0) / list.length : 0;
    return {
      due,
      upcoming,
      mastered,
      total: list.length,
      avgEase,
    };
  }, [schedule]);

  async function handleReview(chapterId: string, quality: number) {
    setBusyId(chapterId);
    try {
      const { schedule: updated } = await api.reviewChapter(chapterId, quality);
      setSchedule((prev) =>
        (prev || []).map((s) => (s.chapterId === chapterId ? updated : s)),
      );
      setReviewingId(null);
      const opt = QUALITY_OPTIONS.find((q) => q.value === quality);
      toast.success(`Reviewed "${updated.chapterName}"`, {
        description: `${opt?.label} → next review in ${updated.interval} day${updated.interval === 1 ? "" : "s"}`,
      });
    } catch (e) {
      console.error(e);
      toast.error("Could not record review");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(chapterId: string, chapterName: string) {
    if (!confirm(`Remove "${chapterName}" from the revision scheduler?\nYour other study data stays intact.`)) return;
    setBusyId(chapterId);
    try {
      await api.removeRevisionSchedule(chapterId);
      setSchedule((prev) => (prev || []).filter((s) => s.chapterId !== chapterId));
      toast.success(`Removed "${chapterName}"`);
    } catch (e) {
      console.error(e);
      toast.error("Could not remove");
    } finally {
      setBusyId(null);
    }
  }

  function handleAdded(item: RevisionScheduleItem) {
    setSchedule((prev) => {
      const list = (prev || []).filter((s) => s.chapterId !== item.chapterId);
      return [...list, item];
    });
    setAddOpen(false);
    toast.success(`Added "${item.chapterName}" to your revision plan`);
  }

  const masteredPct = total > 0 ? Math.round((mastered / total) * 100) : 0;

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar
        crumbs={[
          { label: "Tools", onClick: () => setScreen("tools") },
          { label: "Revision Scheduler" },
        ]}
        onBack={() => setScreen("tools")}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-32 pt-8">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
        >
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-400">
              <Brain className="h-4 w-4" /> Smart Spaced Repetition
            </div>
            <h1 className="mt-2 text-3xl font-black sm:text-4xl">
              Revision <span className="text-emerald-400">Scheduler</span>
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              An SM-2 powered plan that surfaces the chapters you need to revisit today, queues the
              ones due soon, and tracks your path to long-term mastery.
            </p>
          </div>
          <button
            onClick={() => setAddOpen(true)}
            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2.5 text-sm font-bold text-emerald-950 shadow-lg shadow-emerald-500/20 transition-transform hover:scale-[1.02]"
          >
            <Plus className="h-4 w-4" /> Add Chapter
          </button>
        </motion.div>

        {/* Stats + mastery ring */}
        <div className="mb-8 grid grid-cols-1 gap-4 lg:grid-cols-[2fr_1fr]">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile
              label="Due Now"
              value={due.length}
              icon={<Flame className="h-4 w-4" />}
              accent="#fb7185"
              pulse={due.length > 0}
            />
            <StatTile
              label={`Upcoming · ${UPCOMING_WINDOW_DAYS}d`}
              value={upcoming.length}
              icon={<CalendarClock className="h-4 w-4" />}
              accent="#f59e0b"
            />
            <StatTile
              label="Mastered"
              value={mastered}
              icon={<Trophy className="h-4 w-4" />}
              accent="#a78bfa"
            />
            <StatTile
              label="Avg Ease"
              value={avgEase ? avgEase.toFixed(2) : "—"}
              icon={<Sparkles className="h-4 w-4" />}
              accent="#34d399"
            />
          </div>

          <MasteryRing
            mastered={mastered}
            total={total}
            pct={masteredPct}
            loading={schedule === null}
          />
        </div>

        {/* Lists */}
        {schedule === null ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : total === 0 ? (
          <EmptyState onAdd={() => setAddOpen(true)} />
        ) : (
          <div className="space-y-10">
            <Section
              title="Due Now"
              subtitle="Revise these today to lock in retention"
              icon={<Flame className="h-4 w-4" />}
              accent="#fb7185"
              count={due.length}
            >
              <AnimatePresence initial={false} mode="popLayout">
                {due.length === 0 ? (
                  <EmptyInline icon={<Check className="h-4 w-4" />} text="Nothing due right now. You're on top of it." />
                ) : (
                  due.map((s) => (
                    <ScheduleCard
                      key={s.chapterId}
                      item={s}
                      onReview={() => setReviewingId(s.chapterId)}
                      onRemove={() => handleRemove(s.chapterId, s.chapterName)}
                      reviewing={reviewingId === s.chapterId}
                      busy={busyId === s.chapterId}
                      onQuality={(q) => handleReview(s.chapterId, q)}
                    />
                  ))
                )}
              </AnimatePresence>
            </Section>

            <Section
              title="Upcoming"
              subtitle={`Chapters due within the next ${UPCOMING_WINDOW_DAYS} days`}
              icon={<CalendarClock className="h-4 w-4" />}
              accent="#f59e0b"
              count={upcoming.length}
            >
              <AnimatePresence initial={false} mode="popLayout">
                {upcoming.length === 0 ? (
                  <EmptyInline icon={<Clock className="h-4 w-4" />} text="No upcoming reviews in the next week." />
                ) : (
                  upcoming.map((s) => (
                    <ScheduleCard
                      key={s.chapterId}
                      item={s}
                      onReview={() => setReviewingId(s.chapterId)}
                      onRemove={() => handleRemove(s.chapterId, s.chapterName)}
                      reviewing={reviewingId === s.chapterId}
                      busy={busyId === s.chapterId}
                      onQuality={(q) => handleReview(s.chapterId, q)}
                    />
                  ))
                )}
              </AnimatePresence>
            </Section>

            {/* Later (everything else, collapsible glance) */}
            <LaterSection schedule={schedule} onRemove={handleRemove} busyId={busyId} />
          </div>
        )}
      </main>

      {/* Sticky footer */}
      <footer className="sticky bottom-0 z-20 border-t border-border bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <Brain className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden sm:inline">SM-2 spaced repetition ·</span>
              <span className="font-semibold text-foreground">{total}</span> tracked
            </span>
            <span className="hidden items-center gap-1.5 sm:flex">
              <Flame className="h-3.5 w-3.5 text-rose-400" />
              <span className="font-semibold text-foreground">{due.length}</span> due
            </span>
            <span className="hidden items-center gap-1.5 sm:flex">
              <Trophy className="h-3.5 w-3.5 text-violet-400" />
              <span className="font-semibold text-foreground">{mastered}</span> mastered
            </span>
          </div>
          <button
            onClick={() => setAddOpen(true)}
            className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 px-3.5 py-2 text-xs font-bold text-emerald-950 shadow-lg shadow-emerald-500/20 transition-transform hover:scale-[1.02]"
          >
            <Plus className="h-3.5 w-3.5" /> Add Chapter
          </button>
        </div>
      </footer>

      <AddChapterDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        existingChapterIds={(schedule || []).map((s) => s.chapterId)}
        onAdded={handleAdded}
      />
    </div>
  );
}

// ============== Sub-components ==============

function StatTile({
  label,
  value,
  icon,
  accent,
  pulse,
}: {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  accent: string;
  pulse?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-strong relative overflow-hidden rounded-2xl p-4"
    >
      <div
        className="absolute -right-6 -top-6 h-20 w-20 rounded-full blur-2xl"
        style={{ backgroundColor: accent, opacity: 0.18 }}
      />
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-lg ${pulse ? "animate-pulse" : ""}`}
          style={{ backgroundColor: `${accent}22`, color: accent, border: `1px solid ${accent}44` }}
        >
          {icon}
        </span>
      </div>
      <div className="mt-2 font-mono text-3xl font-black tabular-nums" style={{ color: accent }}>
        {value}
      </div>
    </motion.div>
  );
}

function MasteryRing({
  mastered,
  total,
  pct,
  loading,
}: {
  mastered: number;
  total: number;
  pct: number;
  loading: boolean;
}) {
  const r = 38;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="glass-strong flex items-center gap-4 rounded-2xl p-4"
    >
      <div className="relative h-24 w-24 shrink-0">
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
          <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeWidth="8" className="text-border" />
          <motion.circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke="#a78bfa"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${c}`}
            initial={{ strokeDasharray: `0 ${c}` }}
            animate={{ strokeDasharray: `${dash} ${c}` }}
            transition={{ type: "spring", stiffness: 120, damping: 18 }}
            style={{ filter: "drop-shadow(0 0 6px #a78bfa88)" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-mono text-xl font-black tabular-nums text-violet-400">{pct}%</span>
          <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">mastery</span>
        </div>
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <Trophy className="h-3.5 w-3.5 text-violet-400" /> Mastery Progress
        </div>
        <div className="mt-1 text-sm font-bold text-foreground">
          {loading ? "—" : `${mastered} of ${total} chapters`}
        </div>
        <div className="mt-1 text-[11px] text-muted-foreground">
          A chapter is mastered once its review interval reaches{" "}
          <span className="font-semibold text-foreground">{MASTERY_INTERVAL_DAYS} days</span>.
        </div>
      </div>
    </motion.div>
  );
}

function Section({
  title,
  subtitle,
  icon,
  accent,
  count,
  children,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  accent: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-3 flex items-center gap-3">
        <span
          className="flex h-8 w-8 items-center justify-center rounded-lg"
          style={{ backgroundColor: `${accent}22`, color: accent, border: `1px solid ${accent}44` }}
        >
          {icon}
        </span>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-black">{title}</h2>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-bold"
              style={{ backgroundColor: `${accent}1a`, color: accent }}
            >
              {count}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">{children}</div>
    </section>
  );
}

function ScheduleCard({
  item,
  onReview,
  onRemove,
  reviewing,
  busy,
  onQuality,
}: {
  item: RevisionScheduleItem;
  onReview: () => void;
  onRemove: () => void;
  reviewing: boolean;
  busy: boolean;
  onQuality: (q: number) => void;
}) {
  const color = item.subjectColor || "#34d399";
  const dueLabel = relativeDueLabel(item.nextReviewAt);
  const mastered = item.interval >= MASTERY_INTERVAL_DAYS;
  const toneColor =
    dueLabel.tone === "due" ? "#fb7185" : dueLabel.tone === "soon" ? "#f59e0b" : "#34d399";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10, transition: { duration: 0.15 } }}
      whileHover={{ y: -2 }}
      className="glass-strong group relative flex flex-col gap-3 overflow-hidden rounded-2xl p-4"
    >
      <div
        className="absolute -right-8 -top-8 h-24 w-24 rounded-full blur-3xl"
        style={{ backgroundColor: color, opacity: 0.16 }}
      />
      {/* Top row: subject + due label + remove */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
            style={{ backgroundColor: `${color}22`, color, border: `1px solid ${color}44` }}
          >
            <BookOpen className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-foreground">{item.chapterName}</h3>
            <div className="truncate text-[11px] text-muted-foreground">
              {item.subjectName || "—"}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-bold"
            style={{ backgroundColor: `${toneColor}1a`, color: toneColor }}
          >
            {dueLabel.label}
          </span>
          <button
            onClick={onRemove}
            disabled={busy}
            className="flex h-6 w-6 items-center justify-center rounded-md border border-border text-muted-foreground opacity-0 transition-all hover:border-rose-500/40 hover:text-rose-400 group-hover:opacity-100 disabled:opacity-30"
            title="Remove from scheduler"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-2 text-[10px]">
        <Stat label="Interval" value={`${item.interval}d`} icon={<CalendarClock className="h-3 w-3" />} />
        <Stat label="Reps" value={`${item.repetitions}`} icon={<RotateCcw className="h-3 w-3" />} />
        <Stat label="Ease" value={item.easeFactor.toFixed(2)} icon={<Sparkles className="h-3 w-3" />} />
      </div>

      {/* Last / next review */}
      <div className="flex items-center justify-between text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <History className="h-3 w-3" /> Last: {fmtDate(item.lastReviewAt)}
        </span>
        <span className="flex items-center gap-1">
          <Clock className="h-3 w-3" /> Next: {fmtDate(item.nextReviewAt)}
        </span>
      </div>

      {/* Mastered badge or Review Now */}
      {mastered ? (
        <div className="flex items-center justify-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs font-bold text-violet-400">
          <Trophy className="h-3.5 w-3.5" /> Mastered · {item.interval}d interval
        </div>
      ) : reviewing ? (
        <AnimatePresence mode="wait">
          <motion.div
            key="quality"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="grid grid-cols-4 gap-1.5"
          >
            {QUALITY_OPTIONS.map((q) => (
              <button
                key={q.value}
                onClick={() => onQuality(q.value)}
                disabled={busy}
                title={q.hint}
                className="flex flex-col items-center gap-0.5 rounded-lg border px-1 py-2 text-[10px] font-bold transition-all hover:scale-[1.04] disabled:opacity-50"
                style={{ borderColor: `${q.color}55`, color: q.color, backgroundColor: `${q.color}12` }}
              >
                {busy ? <Loader2 className="h-3 w-3 animate-spin" /> : <span>{q.label}</span>}
              </button>
            ))}
          </motion.div>
        </AnimatePresence>
      ) : (
        <button
          onClick={onReview}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-2 text-xs font-bold text-emerald-950 transition-transform hover:scale-[1.02]"
        >
          <Zap className="h-3.5 w-3.5 fill-current" /> Review Now
        </button>
      )}
    </motion.div>
  );
}

function Stat({
  label,
  value,
  icon,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border bg-background/40 px-2 py-1.5">
      <div className="flex items-center gap-1 text-muted-foreground">
        {icon}
        <span className="uppercase tracking-wider">{label}</span>
      </div>
      <div className="mt-0.5 font-mono text-sm font-bold text-foreground tabular-nums">{value}</div>
    </div>
  );
}

function EmptyInline({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="col-span-full flex items-center justify-center gap-2 rounded-2xl border border-dashed border-border px-4 py-6 text-xs text-muted-foreground"
    >
      {icon} {text}
    </motion.div>
  );
}

function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-strong flex flex-col items-center gap-3 rounded-3xl px-6 py-16 text-center"
    >
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
        <Brain className="h-8 w-8" />
      </div>
      <h2 className="text-xl font-black">No chapters in your plan yet</h2>
      <p className="max-w-md text-sm text-muted-foreground">
        Add chapters you want to revise on a spaced-repetition schedule. StudyForge will figure out
        the optimal interval and bring each one back exactly when you need it.
      </p>
      <button
        onClick={onAdd}
        className="mt-2 flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2.5 text-sm font-bold text-emerald-950 shadow-lg shadow-emerald-500/20 transition-transform hover:scale-[1.02]"
      >
        <Plus className="h-4 w-4" /> Add your first chapter
      </button>
    </motion.div>
  );
}

function LaterSection({
  schedule,
  onRemove,
  busyId,
}: {
  schedule: RevisionScheduleItem[];
  onRemove: (chapterId: string, chapterName: string) => void;
  busyId: string | null;
}) {
  const now = Date.now();
  const horizon = now + UPCOMING_WINDOW_DAYS * 86_400_000;
  const later = schedule.filter((s) => {
    const t = new Date(s.nextReviewAt).getTime();
    return t > horizon;
  });
  if (later.length === 0) return null;
  return (
    <Section
      title="Later"
      subtitle="On track — these will resurface automatically"
      icon={<Check className="h-4 w-4" />}
      accent="#34d399"
      count={later.length}
    >
      {later.map((s) => (
        <ScheduleCard
          key={s.chapterId}
          item={s}
          onReview={() => {}}
          onRemove={() => onRemove(s.chapterId, s.chapterName)}
          reviewing={false}
          busy={busyId === s.chapterId}
          onQuality={() => {}}
        />
      ))}
    </Section>
  );
}

// ============== Add Chapter Dialog ==============

function AddChapterDialog({
  open,
  onOpenChange,
  existingChapterIds,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  existingChapterIds: string[];
  onAdded: (item: RevisionScheduleItem) => void;
}) {
  const profile = useStore((s) => s.profile);
  const [subjects, setSubjects] = useState<SubjectMeta[]>([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>("");
  const [chapters, setChapters] = useState<ChapterMeta[]>([]);
  const [selectedChapterId, setSelectedChapterId] = useState<string>("");
  const [loadingSubjects, setLoadingSubjects] = useState(false);
  const [loadingChapters, setLoadingChapters] = useState(false);
  const [saving, setSaving] = useState(false);

  // Load subjects on open.
  useEffect(() => {
    if (!open || !profile) return;
    let active = true;
    setLoadingSubjects(true);
    setSelectedSubjectId("");
    setSelectedChapterId("");
    setChapters([]);
    api
      .getSubjects(profile.exam)
      .then(({ subjects }) => {
        if (!active) return;
        setSubjects(subjects);
        if (subjects.length > 0) setSelectedSubjectId(subjects[0].id);
      })
      .catch(console.error)
      .finally(() => {
        if (active) setLoadingSubjects(false);
      });
    return () => {
      active = false;
    };
  }, [open, profile]);

  // Load chapters when subject changes.
  useEffect(() => {
    if (!selectedSubjectId) return;
    let active = true;
    setLoadingChapters(true);
    setSelectedChapterId("");
    api
      .getChapters(selectedSubjectId)
      .then(({ chapters }) => {
        if (!active) return;
        setChapters(chapters);
      })
      .catch(console.error)
      .finally(() => {
        if (active) setLoadingChapters(false);
      });
    return () => {
      active = false;
    };
  }, [selectedSubjectId]);

  const subject = subjects.find((s) => s.id === selectedSubjectId) || null;
  const chapter = chapters.find((c) => c.id === selectedChapterId) || null;
  const alreadyAdded = chapter ? existingChapterIds.includes(chapter.id) : false;

  async function save() {
    if (!subject || !chapter) {
      toast.error("Pick a subject and a chapter first");
      return;
    }
    if (alreadyAdded) {
      toast.error("That chapter is already in your revision plan");
      return;
    }
    setSaving(true);
    try {
      const { schedule } = await api.addRevisionSchedule({
        chapterId: chapter.id,
        chapterName: chapter.name,
        subjectName: subject.name,
        subjectColor: subject.color,
      });
      onAdded(schedule);
    } catch (e) {
      console.error(e);
      toast.error("Could not add chapter");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-border bg-card/95 backdrop-blur-2xl sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-emerald-400" /> Add Chapter to Revision Plan
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 px-6 pb-6">
          {/* subject picker */}
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Subject
            </label>
            {loadingSubjects ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading…
              </div>
            ) : subjects.length === 0 ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <AlertCircle className="h-3.5 w-3.5" /> No subjects found for your exam.
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {subjects.map((s) => {
                  const sel = selectedSubjectId === s.id;
                  return (
                    <button
                      key={s.id}
                      onClick={() => setSelectedSubjectId(s.id)}
                      className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[11px] font-bold transition-all ${
                        sel ? "bg-white/8" : "border-border bg-background/40 text-muted-foreground hover:bg-white/5"
                      }`}
                      style={sel ? { borderColor: `${s.color}66`, color: s.color } : undefined}
                    >
                      <span
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded"
                        style={{ backgroundColor: `${s.color}22`, color: s.color }}
                      >
                        <BookOpen className="h-3 w-3" />
                      </span>
                      <span className="truncate">{s.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* chapter picker */}
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Chapter
            </label>
            {!selectedSubjectId ? (
              <div className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-[11px] text-muted-foreground">
                Pick a subject first.
              </div>
            ) : loadingChapters ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Loading chapters…
              </div>
            ) : chapters.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-[11px] text-muted-foreground">
                No chapters in this subject yet.
              </div>
            ) : (
              <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl border border-border bg-background/40 p-1.5">
                {chapters.map((c) => {
                  const sel = selectedChapterId === c.id;
                  const added = existingChapterIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      onClick={() => setSelectedChapterId(c.id)}
                      disabled={added}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                        sel
                          ? "bg-emerald-500/15 text-foreground"
                          : added
                          ? "cursor-not-allowed text-muted-foreground/50"
                          : "text-muted-foreground hover:bg-white/5"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        {sel ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" strokeWidth={3} />
                        ) : added ? (
                          <Check className="h-3.5 w-3.5 text-muted-foreground/40" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/40" />
                        )}
                        <span className={`truncate ${sel ? "font-bold" : ""}`}>{c.name}</span>
                      </span>
                      {added && (
                        <span className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                          added
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="text-[11px] text-muted-foreground">
            The chapter will start with the default SM-2 schedule: ease{" "}
            <span className="font-semibold text-foreground">2.5</span>, interval{" "}
            <span className="font-semibold text-foreground">1 day</span>, and is due{" "}
            <span className="font-semibold text-foreground">now</span>.
          </div>

          <button
            onClick={save}
            disabled={saving || !chapter || alreadyAdded}
            className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2.5 text-sm font-bold text-emerald-950 transition-transform hover:scale-[1.02] disabled:opacity-50"
          >
            {saving ? "Adding…" : alreadyAdded ? "Already added" : "Add to Revision Plan"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
