"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Brain,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Layers,
  Loader2,
  TrendingUp,
  Trophy,
} from "lucide-react";
import { api, fmtDurationShort, type AnalyticsData } from "@/lib/api";
import { useStore } from "@/lib/store";
import TopBar from "./TopBar";
import AnimatedCounter from "./AnimatedCounter";

type Range = "week" | "month" | "all";

const SUBJECT_COLORS = ["#34d399", "#22d3ee", "#f59e0b", "#a78bfa", "#fb7185", "#84cc16"];

export default function AnalyticsScreen() {
  const setScreen = useStore((s) => s.setScreen);
  const setActivePracticeId = useStore((s) => s.setActivePracticeId);
  const statsRev = useStore((s) => s.statsRev);
  const [range, setRange] = useState<Range>("week");
  const [data, setData] = useState<AnalyticsData | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getAnalytics(range)
      .then((d) => {
        if (active) setData(d);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [range, statsRev]);

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar
        onBack={() => setScreen("dashboard")}
        crumbs={[
          { label: "Dashboard", onClick: () => setScreen("dashboard") },
          { label: "Analytics" },
        ]}
      />
      <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-400">
            <BarChart3 className="h-4 w-4" /> Full Analytics
          </div>
          <h1 className="mt-1 text-3xl font-black sm:text-4xl">Your Study Analytics</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Day · week · month trends, subject &amp; chapter status, test history — all in one place.
          </p>
        </motion.div>

        {/* range toggle */}
        <div className="inline-flex rounded-xl border border-white/10 bg-white/3 p-1">
          {(["week", "month", "all"] as Range[]).map((r) => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`rounded-lg px-4 py-1.5 text-xs font-bold capitalize transition-colors ${
                range === r ? "bg-emerald-500 text-emerald-950" : "text-muted-foreground hover:text-white"
              }`}
            >
              {r === "all" ? "All time" : `Last ${r}`}
            </button>
          ))}
        </div>

        {!data ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* top stats */}
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatTile
                icon={<Clock className="h-5 w-5" />}
                label="Total Study"
                value={fmtDurationShort(data.totalStudy)}
                sub={`${data.sessionCount} sessions`}
                color="#34d399"
              />
              <StatTile
                icon={<AlertTriangle className="h-5 w-5" />}
                label="Total Wasted"
                value={fmtDurationShort(data.totalWaste)}
                sub="time lost"
                color="#fb7185"
              />
              <StatTile
                icon={<TrendingUp className="h-5 w-5" />}
                label="Efficiency"
                value={
                  <>
                    <AnimatedCounter
                      value={
                        data.totalStudy + data.totalWaste > 0
                          ? Math.round((data.totalStudy / (data.totalStudy + data.totalWaste)) * 100)
                          : 0
                      }
                    />
                    %
                  </>
                }
                sub="study vs waste"
                color="#22d3ee"
              />
              <StatTile
                icon={<Trophy className="h-5 w-5" />}
                label="Tests Taken"
                value={
                  <AnimatedCounter
                    value={data.testCounts.chapter + data.testCounts.subject + data.testCounts.full_syllabus}
                  />
                }
                sub={`${data.testCounts.chapter} ch · ${data.testCounts.subject} subj · ${data.testCounts.full_syllabus} full`}
                color="#f59e0b"
              />
            </div>

            {/* daily + weekly charts */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <ChartCard
                title={`Daily Study vs Waste (${data.days} days)`}
                icon={<Activity className="h-4 w-4 text-emerald-400" />}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.dayBuckets.map((d) => ({ ...d, day: d.date.slice(5), Study: Math.round(d.study / 60), Waste: Math.round(d.waste / 60) }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="day" stroke="rgba(255,255,255,0.4)" fontSize={10} tickLine={false} axisLine={false} />
                    <YAxis stroke="rgba(255,255,255,0.4)" fontSize={10} tickLine={false} axisLine={false} width={28} />
                    <Tooltip
                      cursor={{ fill: "rgba(255,255,255,0.04)" }}
                      contentStyle={{ background: "rgba(10,14,20,0.95)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="Study" fill="#34d399" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Waste" fill="#fb7185" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </ChartCard>

              <ChartCard title="Weekly Trend (last 8 weeks)" icon={<TrendingUp className="h-4 w-4 text-cyan-400" />}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.weekBuckets.map((w) => ({ ...w, Study: Math.round(w.study / 60), Waste: Math.round(w.waste / 60) }))}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                    <XAxis dataKey="week" stroke="rgba(255,255,255,0.4)" fontSize={10} tickLine={false} axisLine={false} />
                    <YAxis stroke="rgba(255,255,255,0.4)" fontSize={10} tickLine={false} axisLine={false} width={28} />
                    <Tooltip
                      contentStyle={{ background: "rgba(10,14,20,0.95)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="Study" stroke="#34d399" strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="Waste" stroke="#fb7185" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </ChartCard>
            </div>

            {/* subject distribution + subject status */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <ChartCard title="Subject Time Split" icon={<Layers className="h-4 w-4 text-amber-400" />} className="lg:col-span-1">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.subjectDistribution.length ? data.subjectDistribution : [{ name: "No data", study: 1 }]}
                      dataKey="study"
                      nameKey="name"
                      innerRadius={45}
                      outerRadius={80}
                      paddingAngle={3}
                      stroke="none"
                    >
                      {(data.subjectDistribution.length ? data.subjectDistribution : [{ name: "No data", study: 1 }]).map((_, i) => (
                        <Cell key={i} fill={SUBJECT_COLORS[i % SUBJECT_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(v: number) => fmtDurationShort(Number(v))}
                      contentStyle={{ background: "rgba(10,14,20,0.95)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </ChartCard>

              {/* subject status table */}
              <div className="glass-strong rounded-2xl p-5 lg:col-span-2">
                <div className="mb-4 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <h3 className="text-sm font-bold uppercase tracking-wider">Subject Status</h3>
                </div>
                <div className="space-y-3">
                  {data.subjectStatus.map((s) => {
                    const lecPct = s.totalLecs ? Math.round((s.doneLecs / s.totalLecs) * 100) : 0;
                    const dppPct = s.totalDpps ? Math.round((s.doneDpps / s.totalDpps) * 100) : 0;
                    return (
                      <div key={s.id} className="rounded-xl border border-white/8 bg-white/3 p-3">
                        <div className="mb-2 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="h-3 w-3 rounded-full" style={{ backgroundColor: s.color }} />
                            <span className="text-sm font-bold">{s.name}</span>
                            <span className="text-[10px] text-muted-foreground">{s.chapterCount} chapters</span>
                          </div>
                          <span className="text-[10px] text-muted-foreground">
                            {s.doneLecs}/{s.totalLecs} lec · {s.doneDpps}/{s.totalDpps} dpp · {s.revisions} rev
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <MiniBar label="Lectures" pct={lecPct} color={s.color} />
                          <MiniBar label="DPPs" pct={dppPct} color={s.color} />
                        </div>
                      </div>
                    );
                  })}
                  {data.subjectStatus.length === 0 && (
                    <div className="py-6 text-center text-xs text-muted-foreground">No subjects found.</div>
                  )}
                </div>
              </div>
            </div>

            {/* chapter-wise lecture status */}
            <div className="glass-strong rounded-2xl p-5">
              <div className="mb-4 flex items-center gap-2">
                <ClipboardList className="h-4 w-4 text-cyan-400" />
                <h3 className="text-sm font-bold uppercase tracking-wider">Chapter-wise Status</h3>
                <span className="ml-auto text-[10px] text-muted-foreground">{data.chapterStatus.length} chapters</span>
              </div>
              <div className="max-h-[28rem] space-y-1.5 overflow-y-auto pr-1">
                {data.chapterStatus.map((c) => {
                  const lecPct = c.totalLecs ? Math.round((c.doneLecs / c.totalLecs) * 100) : 0;
                  const dppPct = c.totalDpps ? Math.round((c.doneDpps / c.totalDpps) * 100) : 0;
                  const allDone = lecPct === 100 && dppPct === 100;
                  return (
                    <div
                      key={c.id}
                      className={`flex items-center gap-3 rounded-lg border px-3 py-2 ${
                        allDone ? "border-emerald-500/30 bg-emerald-500/8" : "border-white/8 bg-white/3"
                      }`}
                    >
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: c.subjectColor }} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold">{c.name}</div>
                        <div className="text-[10px] text-muted-foreground">{c.subjectName}</div>
                      </div>
                      <div className="hidden items-center gap-3 text-[10px] font-mono sm:flex">
                        <span className="text-emerald-400">{c.doneLecs}/{c.totalLecs} lec</span>
                        <span className="text-cyan-400">{c.doneDpps}/{c.totalDpps} dpp</span>
                        <span className="text-amber-400">{c.revisions} rev</span>
                      </div>
                      <div className="flex w-20 items-center gap-1">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${lecPct}%`, backgroundColor: c.subjectColor }}
                          />
                        </div>
                        <span className="font-mono text-[10px] font-bold" style={{ color: c.subjectColor }}>
                          {lecPct}%
                        </span>
                      </div>
                      {allDone && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* test history */}
            <div className="glass-strong rounded-2xl p-5">
              <div className="mb-4 flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-400" />
                <h3 className="text-sm font-bold uppercase tracking-wider">Test History</h3>
              </div>
              {data.tests.length === 0 ? (
                <div className="py-6 text-center text-xs text-muted-foreground">No tests logged yet.</div>
              ) : (
                <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                  {data.tests.map((t) => {
                    const color =
                      t.type === "chapter" ? "#34d399" : t.type === "subject" ? "#22d3ee" : "#f59e0b";
                    const pct = t.score != null && t.totalMarks ? Math.round((t.score / t.totalMarks) * 100) : null;
                    return (
                      <div key={t.id} className="flex items-center gap-3 rounded-lg border border-white/8 bg-white/3 px-3 py-2">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold">{t.title}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {t.type.replace("_", " ")} · {new Date(t.takenAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                            {t.chapterName ? ` · ${t.chapterName}` : ""}
                          </div>
                        </div>
                        {t.score != null && t.totalMarks && (
                          <span className="font-mono text-xs font-bold" style={{ color }}>
                            {t.score}/{t.totalMarks} {pct != null && `(${pct}%)`}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* practice analytics */}
            <div className="glass-strong rounded-2xl p-5">
              <div className="mb-4 flex items-center gap-2">
                <Brain className="h-4 w-4 text-violet-400" />
                <h3 className="text-sm font-bold uppercase tracking-wider">Practice Analytics</h3>
              </div>
              <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <PracticeStat label="Sessions" value={data.practiceTotals.sessions} color="#a78bfa" />
                <PracticeStat label="Questions" value={data.practiceTotals.questions} color="#34d399" />
                <PracticeStat label="Solved" value={data.practiceTotals.done} color="#22d3ee" />
                <PracticeStat label="Avg Accuracy" value={
                  data.practiceTotals.questions
                    ? Math.round((data.practiceTotals.done / data.practiceTotals.questions) * 100)
                    : 0
                } suffix="%" color="#f59e0b" />
              </div>
              {data.practiceHistory.length === 0 ? (
                <div className="py-6 text-center text-xs text-muted-foreground">No practice sessions yet. Start one from a chapter dashboard.</div>
              ) : (
                <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                  {data.practiceHistory.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => { setActivePracticeId(p.id); setScreen("practiceDetail"); }}
                      className="flex w-full items-center gap-3 rounded-lg border border-white/8 bg-white/3 px-3 py-2 text-left transition-colors hover:border-violet-500/40 hover:bg-violet-500/8"
                    >
                      <Brain className="h-3.5 w-3.5 shrink-0 text-violet-400" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold">
                          {p.subjectName} · {p.totalQuestions}Q
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {p.type.replace("_", " ")} · {new Date(p.startedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                          {p.chapterNames && p.chapterNames !== "Full Syllabus" ? ` · ${p.chapterNames}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 text-[10px] font-mono">
                        <span className="text-emerald-400">{p.done} done</span>
                        <span className="text-rose-400">{p.skipped} skip</span>
                        <span className="font-bold text-violet-300">{p.accuracy}%</span>
                        <span className="text-muted-foreground">{fmtDurationShort(p.totalTime)}</span>
                      </div>
                      <ChevronRight className="h-3 w-3 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <footer className="mt-auto border-t border-white/5 bg-background/50 py-6">
        <div className="mx-auto flex max-w-7xl items-center justify-center gap-1.5 px-4 text-center text-xs text-muted-foreground">
          <BarChart3 className="h-3.5 w-3.5 text-emerald-400" />
          StudyForge Analytics — measure what matters.
        </div>
      </footer>
    </div>
  );
}

function StatTile({
  icon,
  label,
  value,
  sub,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  sub: string;
  color: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass relative overflow-hidden rounded-2xl p-5"
    >
      <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full blur-2xl" style={{ backgroundColor: color, opacity: 0.16 }} />
      <div className="flex items-center gap-2" style={{ color }}>
        {icon}
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{label}</span>
      </div>
      <div className="mt-2 font-mono text-2xl font-black sm:text-3xl" style={{ color }}>
        {value}
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">{sub}</div>
    </motion.div>
  );
}

function ChartCard({
  title,
  icon,
  children,
  className = "",
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`glass-strong rounded-2xl p-5 ${className}`}>
      <div className="mb-4 flex items-center gap-2">
        {icon}
        <h3 className="text-sm font-bold uppercase tracking-wider">{title}</h3>
      </div>
      <div className="h-64 w-full">{children}</div>
    </div>
  );
}

function MiniBar({ label, pct, color }: { label: string; pct: number; color: string }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[10px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono font-semibold">{pct}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
        <motion.div
          className="h-full rounded-full"
          style={{ background: `linear-gradient(90deg, ${color}, ${color}aa)` }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.7 }}
        />
      </div>
    </div>
  );
}

function PracticeStat({
  label,
  value,
  color,
  suffix = "",
}: {
  label: string;
  value: number;
  color: string;
  suffix?: string;
}) {
  return (
    <div className="rounded-xl border border-white/8 bg-white/3 p-3 text-center">
      <div className="font-mono text-2xl font-black" style={{ color }}>
        <AnimatedCounter value={value} />
        {suffix}
      </div>
      <div className="mt-0.5 text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}
