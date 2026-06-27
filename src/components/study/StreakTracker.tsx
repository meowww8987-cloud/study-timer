"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar,
  Flame,
  Loader2,
  Sparkles,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";
import { api, fmtDurationShort, type StreakData, type StreakDay } from "@/lib/api";
import { useStore } from "@/lib/store";
import TopBar from "./TopBar";
import AnimatedCounter from "./AnimatedCounter";

// Map a day's study seconds to a heatmap intensity tier (0–3).
function intensityFor(day: StreakDay): 0 | 1 | 2 | 3 {
  if (!day.hasStudied) return 0;
  const mins = day.studySeconds / 60;
  if (mins >= 90) return 3; // high
  if (mins >= 30) return 2; // mid
  return 1; // low
}

function intensityClasses(tier: 0 | 1 | 2 | 3): string {
  switch (tier) {
    case 0:
      return "bg-white/10 border-white/5";
    case 1:
      return "bg-emerald-500/30 border-emerald-400/20";
    case 2:
      return "bg-emerald-500/60 border-emerald-400/40";
    case 3:
      return "bg-emerald-500 border-emerald-300/60 shadow-sm shadow-emerald-500/40";
  }
}

// Pick a motivational message based on current streak length.
function motivation(streak: number): { title: string; sub: string; tone: string } {
  if (streak === 0)
    return {
      title: "Today is a fresh start",
      sub: "Log even one session to ignite your streak. Small steps, big momentum.",
      tone: "text-amber-400",
    };
  if (streak < 3)
    return {
      title: "You've lit the spark",
      sub: "Two days become a habit. Show up again tomorrow to keep the fire alive.",
      tone: "text-amber-400",
    };
  if (streak < 7)
    return {
      title: "Momentum is building",
      sub: "Almost a full week! Consistency is the secret of every topper.",
      tone: "text-emerald-400",
    };
  if (streak < 14)
    return {
      title: "One week strong",
      sub: "You're proving discipline beats motivation. Keep the chain unbroken.",
      tone: "text-emerald-400",
    };
  if (streak < 30)
    return {
      title: "Unstoppable",
      sub: "Two weeks down. This is the zone where ranks are made.",
      tone: "text-cyan-400",
    };
  if (streak < 60)
    return {
      title: "Legendary streak",
      sub: "A month of discipline. Your future self is thanking you right now.",
      tone: "text-cyan-400",
    };
  return {
    title: "Mythical",
    sub: "60+ days of unbroken focus. You're not just preparing — you're becoming.",
    tone: "text-violet-400",
  };
}

export default function StreakTracker() {
  const setScreen = useStore((s) => s.setScreen);
  const statsRev = useStore((s) => s.statsRev);
  const [data, setData] = useState<StreakData | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getStreak()
      .then((d) => {
        if (active) setData(d);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [statsRev]);

  const msg = data ? motivation(data.currentStreak) : motivation(0);

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar
        onBack={() => setScreen("tools")}
        crumbs={[
          { label: "Tools", onClick: () => setScreen("tools") },
          { label: "Streak Tracker" },
        ]}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6">
        {/* hero — fire + current streak */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="glass-strong relative overflow-hidden rounded-2xl p-6 sm:p-8"
        >
          {/* ambient glow */}
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-amber-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -left-10 -bottom-10 h-40 w-40 rounded-full bg-emerald-500/15 blur-3xl" />

          <div className="relative flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:gap-8 sm:text-left">
            {/* floating fire emoji */}
            <motion.div
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 200, damping: 14, delay: 0.15 }}
              className="relative shrink-0"
            >
              <motion.div
                animate={{ y: [0, -6, 0], scale: [1, 1.06, 1] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                className="text-6xl select-none drop-shadow-[0_0_24px_rgba(245,158,11,0.45)] sm:text-7xl"
                aria-hidden
              >
                🔥
              </motion.div>
              {/* pulse ring */}
              <motion.div
                animate={{ scale: [1, 1.6], opacity: [0.35, 0] }}
                transition={{ duration: 2.2, repeat: Infinity, ease: "easeOut" }}
                className="absolute inset-0 -z-10 rounded-full bg-amber-500/30"
              />
            </motion.div>

            <div className="flex-1">
              <div className="flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-400 sm:justify-start">
                <Flame className="h-3.5 w-3.5" /> Current Streak
              </div>
              <div className="mt-1 flex items-baseline justify-center gap-2 sm:justify-start">
                <span className="font-mono text-6xl font-black leading-none text-foreground sm:text-7xl">
                  {data ? <AnimatedCounter value={data.currentStreak} /> : "0"}
                </span>
                <span className="text-xl font-bold text-muted-foreground sm:text-2xl">
                  day{data && data.currentStreak === 1 ? "" : "s"}
                </span>
              </div>
              <p
                className={`mt-3 text-sm font-bold sm:text-base ${msg.tone}`}
              >
                {msg.title}
              </p>
              <p className="mt-1 text-xs text-muted-foreground sm:text-sm">{msg.sub}</p>
            </div>
          </div>
        </motion.div>

        {/* stat tiles */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatTile
            icon={<Trophy className="h-5 w-5" />}
            label="Longest Streak"
            value={data ? <AnimatedCounter value={data.longestStreak} /> : "0"}
            suffix="days"
            color="#f59e0b"
            delay={0.05}
          />
          <StatTile
            icon={<Calendar className="h-5 w-5" />}
            label="Total Study Days"
            value={data ? <AnimatedCounter value={data.totalStudyDays} /> : "0"}
            suffix="days"
            color="#34d399"
            delay={0.12}
          />
          <StatTile
            icon={<Zap className="h-5 w-5" />}
            label="Total Sessions"
            value={data ? <AnimatedCounter value={data.totalSessions} /> : "0"}
            suffix="logs"
            color="#22d3ee"
            delay={0.19}
          />
        </div>

        {/* 30-day heatmap */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.15 }}
          className="glass-strong rounded-2xl p-5"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-bold uppercase tracking-wider">
                Last 30 Days
              </h3>
            </div>
            {/* legend */}
            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <span>Less</span>
              <span className="h-3 w-3 rounded-sm border border-white/5 bg-white/10" />
              <span className="h-3 w-3 rounded-sm border border-emerald-400/20 bg-emerald-500/30" />
              <span className="h-3 w-3 rounded-sm border border-emerald-400/40 bg-emerald-500/60" />
              <span className="h-3 w-3 rounded-sm border border-emerald-300/60 bg-emerald-500" />
              <span>More</span>
            </div>
          </div>

          {!data ? (
            <div className="flex items-center justify-center py-12 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-7 gap-2 sm:gap-2.5">
                {data.days.map((day, i) => {
                  const tier = intensityFor(day);
                  const isToday = i === data.days.length - 1;
                  return (
                    <motion.div
                      key={day.date}
                      initial={{ opacity: 0, scale: 0.6 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.25, delay: 0.25 + i * 0.015 }}
                      whileHover={{ scale: 1.08 }}
                      className={`group relative flex aspect-square h-8 w-full items-center justify-center rounded-lg border sm:h-10 ${intensityClasses(
                        tier
                      )} ${isToday ? "ring-2 ring-amber-400/70 ring-offset-1 ring-offset-background" : ""}`}
                      title={`${day.date} · ${day.hasStudied ? fmtDurationShort(day.studySeconds) : "no study"}`}
                    >
                      <span className="font-mono text-[9px] font-bold text-foreground/70 sm:text-[10px]">
                        {Number(day.date.slice(8, 10))}
                      </span>
                      {/* hover tooltip */}
                      <div className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 hidden -translate-x-1/2 whitespace-nowrap rounded-md border border-border bg-background/95 px-2 py-1 text-[10px] font-semibold shadow-lg group-hover:block">
                        {day.date}
                        <span className="ml-1 text-muted-foreground">
                          {day.hasStudied ? fmtDurationShort(day.studySeconds) : "—"}
                        </span>
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              {/* weekly streak summary */}
              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                  <span>
                    Studied{" "}
                    <span className="font-bold text-foreground">
                      {data.days.filter((d) => d.hasStudied).length}
                    </span>{" "}
                    of last 30 days
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <TrendingUp className="h-3.5 w-3.5 text-cyan-400" />
                  <span>
                    Avg{" "}
                    <span className="font-bold text-foreground">
                      {data.days.filter((d) => d.hasStudied).length > 0
                        ? fmtDurationShort(
                            Math.round(
                              data.days.reduce((a, d) => a + d.studySeconds, 0) /
                                data.days.filter((d) => d.hasStudied).length
                            )
                          )
                        : "0m"}
                    </span>{" "}
                    per active day
                  </span>
                </div>
              </div>
            </>
          )}
        </motion.div>

        {/* tips / footer-ish card */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.25 }}
          className="glass-strong rounded-2xl p-5"
        >
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-bold uppercase tracking-wider">
              How to keep your streak alive
            </h3>
          </div>
          <ul className="grid gap-2 text-xs text-muted-foreground sm:grid-cols-2 sm:text-sm">
            <li className="flex gap-2">
              <span className="text-emerald-400">›</span> Log at least one focused
              session every day — even 15 minutes counts.
            </li>
            <li className="flex gap-2">
              <span className="text-emerald-400">›</span> Use Ctrl+Space to flip
              between study and waste time mid-session.
            </li>
            <li className="flex gap-2">
              <span className="text-emerald-400">›</span> Streaks survive a missed
              today if yesterday was a study day.
            </li>
            <li className="flex gap-2">
              <span className="text-emerald-400">›</span> Longest streak is your
              personal record — beat it!
            </li>
          </ul>
        </motion.div>
      </main>

      {/* sticky footer */}
      <footer className="sticky bottom-0 z-20 mt-auto border-t border-border bg-background/70 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">StudyForge Streak Tracker</span>
            <span className="sm:hidden">Streak</span>
          </div>
          <button
            onClick={() => setScreen("dashboard")}
            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-500 transition-colors hover:bg-emerald-500/20"
          >
            Back to Dashboard
          </button>
        </div>
      </footer>
    </div>
  );
}

function StatTile({
  icon,
  label,
  value,
  suffix,
  color,
  delay = 0,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  suffix: string;
  color: string;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
      className="glass-strong relative overflow-hidden rounded-2xl p-5"
    >
      <div
        className="absolute -right-6 -top-6 h-20 w-20 rounded-full blur-2xl"
        style={{ backgroundColor: color, opacity: 0.18 }}
      />
      <div className="relative flex items-center gap-2" style={{ color }}>
        {icon}
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
      </div>
      <div className="relative mt-2 flex items-baseline gap-1.5">
        <span className="font-mono text-3xl font-black sm:text-4xl" style={{ color }}>
          {value}
        </span>
        <span className="text-xs font-semibold text-muted-foreground">{suffix}</span>
      </div>
    </motion.div>
  );
}
