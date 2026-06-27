"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  RefreshCw,
  Target,
  TrendingUp,
} from "lucide-react";
import { api, fmtDurationShort } from "@/lib/api";
import { useStore } from "@/lib/store";
import TopBar from "./TopBar";

interface PlanTask {
  subjectName: string;
  subjectColor: string;
  chapterName: string;
  items: { kind: string; count: number }[];
}
interface PlanDay {
  day: number;
  date: string;
  dayLabel: string;
  tasks: PlanTask[];
  estTime: number;
}
interface SubjectWork {
  subjectId: string;
  subjectName: string;
  color: string;
  icon: string;
  totalLecs: number;
  doneLecs: number;
  totalDpps: number;
  doneDpps: number;
  remainingLecs: number;
  remainingDpps: number;
  estTime: number;
}
interface PlanData {
  daysLeft: number;
  avgDailySeconds: number;
  avgDailyLabel: string;
  subjectWork: SubjectWork[];
  totalRemainingLecs: number;
  totalRemainingDpps: number;
  totalEstTime: number;
  dailyTarget: number;
  dailyTargetLabel: string;
  plan: PlanDay[];
  planDays: number;
  onTrack: boolean;
  surplus: number;
}

export default function StudyPlanGenerator() {
  const setScreen = useStore((s) => s.setScreen);
  const [data, setData] = useState<PlanData | null>(null);
  const [expandedDay, setExpandedDay] = useState<number | null>(1);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    fetch("/api/study-plan")
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(console.error)
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    let active = true;
    fetch("/api/study-plan")
      .then((r) => r.json())
      .then((d) => { if (active) { setData(d); setLoading(false); } })
      .catch((e) => { console.error(e); if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar onBack={() => setScreen("tools")} crumbs={[{ label: "Tools", onClick: () => setScreen("tools") }, { label: "Study Plan" }]} />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="flex items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-violet-500">
              <Target className="h-4 w-4" /> Smart Study Plan
            </div>
            <h1 className="mt-1 text-3xl font-black sm:text-4xl">Your AI-Generated Plan</h1>
            <p className="mt-1 text-sm text-muted-foreground">Auto-distributes your remaining work across the days left until your exam.</p>
          </div>
          <button onClick={load} className="flex shrink-0 items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-bold text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Regenerate
          </button>
        </motion.div>

        {loading || !data ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="h-8 w-8 animate-spin text-violet-500" />
          </div>
        ) : (
          <>
            {/* status banner */}
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className={`rounded-2xl border p-5 ${data.onTrack ? "border-emerald-500/40 bg-emerald-500/5" : "border-rose-500/40 bg-rose-500/5"}`}>
              <div className="flex items-center gap-3">
                <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${data.onTrack ? "bg-emerald-500/15" : "bg-rose-500/15"}`}>
                  {data.onTrack ? <CheckCircle2 className="h-6 w-6 text-emerald-500" /> : <AlertTriangle className="h-6 w-6 text-rose-500" />}
                </div>
                <div className="flex-1">
                  <div className={`text-lg font-black ${data.onTrack ? "text-emerald-500" : "text-rose-500"}`}>
                    {data.onTrack ? `On Track — ${data.surplus} days to spare!` : `Behind by ${Math.abs(data.surplus)} days`}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {data.planDays} plan days · {data.daysLeft} days until exam · need {data.dailyTargetLabel}/day
                  </div>
                </div>
              </div>
            </motion.div>

            {/* summary stats */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile label="Days Left" value={data.daysLeft} icon={<Calendar className="h-4 w-4" />} color="#a78bfa" />
              <StatTile label="Remaining Lectures" value={data.totalRemainingLecs} icon={<BookOpen className="h-4 w-4" />} color="#34d399" />
              <StatTile label="Remaining DPPs" value={data.totalRemainingDpps} icon={<CheckCircle2 className="h-4 w-4" />} color="#22d3ee" />
              <StatTile label="Your Pace" value={data.avgDailyLabel} icon={<Clock className="h-4 w-4" />} color="#f59e0b" />
            </div>

            {/* subject breakdown */}
            <div className="glass-strong rounded-2xl p-5">
              <div className="mb-3 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-violet-500" />
                <h3 className="text-sm font-bold uppercase tracking-wider">Subject Breakdown</h3>
              </div>
              <div className="space-y-2">
                {data.subjectWork.map((s) => {
                  const lecPct = s.totalLecs ? Math.round((s.doneLecs / s.totalLecs) * 100) : 100;
                  const dppPct = s.totalDpps ? Math.round((s.doneDpps / s.totalDpps) * 100) : 100;
                  return (
                    <div key={s.subjectId} className="rounded-xl border p-3" style={{ borderColor: `${s.color}33`, backgroundColor: `${s.color}0d` }}>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-sm font-bold" style={{ color: s.color }}>{s.subjectName}</span>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {s.doneLecs}/{s.totalLecs} lec · {s.doneDpps}/{s.totalDpps} dpp · {fmtDurationShort(s.estTime)} left
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <MiniBar label="Lectures" pct={lecPct} color={s.color} />
                        <MiniBar label="DPPs" pct={dppPct} color={s.color} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* day-by-day plan */}
            <div className="glass-strong rounded-2xl p-5">
              <div className="mb-3 flex items-center gap-2">
                <Calendar className="h-4 w-4 text-violet-500" />
                <h3 className="text-sm font-bold uppercase tracking-wider">Day-by-Day Plan ({data.plan.length} days)</h3>
              </div>
              <div className="space-y-2">
                <AnimatePresence initial={false}>
                  {data.plan.map((day) => {
                    const isExpanded = expandedDay === day.day;
                    return (
                      <motion.div key={day.day} layout className="overflow-hidden rounded-xl border border-border bg-card/50">
                        <button onClick={() => setExpandedDay(isExpanded ? null : day.day)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/15 font-mono text-xs font-black text-violet-500">
                            D{day.day}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-bold text-foreground">{day.dayLabel}</div>
                            <div className="text-[10px] text-muted-foreground">
                              {day.tasks.length} task{day.tasks.length > 1 ? "s" : ""} · {fmtDurationShort(day.estTime)}
                            </div>
                          </div>
                          {/* subject color dots */}
                          <div className="flex items-center gap-1">
                            {[...new Set(day.tasks.map((t) => t.subjectColor))].map((c, i) => (
                              <span key={i} className="h-2 w-2 rounded-full" style={{ backgroundColor: c }} />
                            ))}
                          </div>
                          <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isExpanded ? "rotate-180" : ""}`} />
                        </button>
                        <AnimatePresence initial={false}>
                          {isExpanded && (
                            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-border">
                              <div className="space-y-1.5 px-4 py-3">
                                {day.tasks.map((task, i) => (
                                  <div key={i} className="flex items-center gap-2 rounded-lg bg-white/3 px-3 py-2">
                                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: task.subjectColor }} />
                                    <span className="text-xs font-bold" style={{ color: task.subjectColor }}>{task.subjectName}</span>
                                    <span className="text-xs text-muted-foreground">·</span>
                                    <span className="flex-1 truncate text-xs text-foreground">{task.chapterName}</span>
                                    <div className="flex gap-1">
                                      {task.items.map((it, j) => (
                                        <span key={j} className="rounded-full bg-white/8 px-2 py-0.5 text-[9px] font-bold text-foreground">
                                          {it.count} {it.kind}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
                {data.plan.length === 0 && (
                  <div className="py-6 text-center text-sm text-muted-foreground">
                    🎉 All caught up! No remaining work to plan.
                  </div>
                )}
              </div>
            </div>

            {/* tip */}
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-xs text-amber-200/80">
              💡 <strong>Tip:</strong> This plan auto-balances subjects so you don't neglect any. Study {data.dailyTargetLabel}/day to stay on track. Regenerate after completing work to get an updated plan.
            </div>
          </>
        )}
      </main>
      <footer className="mt-auto border-t border-border bg-background/50 py-6">
        <div className="mx-auto flex max-w-3xl items-center justify-center gap-1.5 px-4 text-center text-xs text-muted-foreground">
          <Target className="h-3.5 w-3.5 text-violet-500" /> Smart Study Plan — plan smart, study smart.
        </div>
      </footer>
    </div>
  );
}

function StatTile({ label, value, icon, color }: { label: string; value: React.ReactNode; icon: React.ReactNode; color: string }) {
  return (
    <div className="glass-strong rounded-2xl p-4">
      <div className="flex items-center gap-1" style={{ color }}>{icon}</div>
      <div className="mt-1 font-mono text-xl font-black" style={{ color }}>{value}</div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}

function MiniBar({ label, pct, color }: { label: string; pct: number; color: string }) {
  return (
    <div>
      <div className="mb-0.5 flex items-center justify-between text-[9px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono font-bold">{pct}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/8">
        <motion.div className="h-full rounded-full" style={{ background: `linear-gradient(90deg, ${color}, ${color}aa)` }} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6 }} />
      </div>
    </div>
  );
}
