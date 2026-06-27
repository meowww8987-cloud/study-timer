"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowDown, ArrowUp, Award, Clock, Flame, Target, TrendingUp, Trophy, Zap } from "lucide-react";
import { api, fmtDurationShort } from "@/lib/api";
import { useStore } from "@/lib/store";
import TopBar from "./TopBar";
import AnimatedCounter from "./AnimatedCounter";

interface LeaderboardData {
  weeks: { weekLabel: string; study: number; waste: number; isCurrent: boolean }[];
  bestWeek: { weekLabel: string; study: number; waste: number; isCurrent: boolean };
  personalBests: {
    longestSession: number;
    bestDayTime: number;
    bestEfficiency: number;
    testsThisWeek: number;
    practiceQsThisWeek: number;
  };
  weekChange: number;
  thisWeekStudy: number;
  lastWeekStudy: number;
  achievements: { id: string; label: string; icon: string; unlocked: boolean; color: string }[];
  totals: { study: number; waste: number; sessions: number; tests: number; practices: number; doneLectures: number; doneDpps: number };
}

export default function Leaderboard() {
  const setScreen = useStore((s) => s.setScreen);
  const [data, setData] = useState<LeaderboardData | null>(null);

  useEffect(() => {
    let active = true;
    api.getLeaderboard().then((d) => { if (active) setData(d as LeaderboardData); }).catch(console.error);
    return () => { active = false; };
  }, []);

  const maxWeekStudy = data ? Math.max(...data.weeks.map((w) => w.study), 1) : 1;

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar onBack={() => setScreen("tools")} crumbs={[{ label: "Tools", onClick: () => setScreen("tools") }, { label: "Leaderboard" }]} />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-5 px-4 py-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-cyan-500">
            <Trophy className="h-4 w-4" /> Leaderboard
          </div>
          <h1 className="mt-1 text-3xl font-black sm:text-4xl">Beat Your Own Records</h1>
          <p className="mt-2 text-sm text-muted-foreground">Your only competition is who you were yesterday.</p>
        </motion.div>

        {!data ? (
          <div className="flex items-center justify-center py-24">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-cyan-500/30 border-t-cyan-400" />
          </div>
        ) : (
          <>
            {/* this week vs last week */}
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="glass-strong rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">This Week</div>
                  <div className="mt-1 font-mono text-3xl font-black text-emerald-500">{fmtDurationShort(data.thisWeekStudy)}</div>
                </div>
                <div className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold ${data.weekChange >= 0 ? "bg-emerald-500/15 text-emerald-500" : "bg-rose-500/15 text-rose-500"}`}>
                  {data.weekChange >= 0 ? <ArrowUp className="h-4 w-4" /> : <ArrowDown className="h-4 w-4" />}
                  {Math.abs(data.weekChange)}% vs last week
                </div>
              </div>
            </motion.div>

            {/* weekly bar chart */}
            <div className="glass-strong rounded-2xl p-5">
              <div className="mb-4 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-cyan-500" />
                <h3 className="text-sm font-bold uppercase tracking-wider">Weekly Study Time (Last 8 Weeks)</h3>
              </div>
              <div className="flex items-end justify-between gap-2" style={{ height: 180 }}>
                {data.weeks.map((w, i) => {
                  const h = Math.max(4, (w.study / maxWeekStudy) * 100);
                  const isBest = w.study === data.bestWeek.study && w.study > 0;
                  return (
                    <div key={i} className="flex flex-1 flex-col items-center gap-1">
                      <span className="text-[9px] font-mono text-muted-foreground">{w.study > 0 ? fmtDurationShort(w.study) : ""}</span>
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${h}%` }}
                        transition={{ delay: i * 0.05, duration: 0.6 }}
                        className={`w-full rounded-t-lg ${w.isCurrent ? "bg-emerald-500" : isBest ? "bg-amber-500" : "bg-emerald-500/40"}`}
                        style={{ minHeight: 4 }}
                      />
                      <span className="text-[8px] text-center text-muted-foreground">{w.weekLabel.split("–")[0]}</span>
                      {isBest && <Trophy className="h-3 w-3 text-amber-500" />}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* personal bests */}
            <div className="glass-strong rounded-2xl p-5">
              <div className="mb-3 flex items-center gap-2">
                <Award className="h-4 w-4 text-amber-500" />
                <h3 className="text-sm font-bold uppercase tracking-wider">Personal Bests</h3>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <Best label="Longest Session" value={fmtDurationShort(data.personalBests.longestSession)} icon={<Clock className="h-4 w-4" />} color="#34d399" />
                <Best label="Best Day" value={fmtDurationShort(data.personalBests.bestDayTime)} icon={<TrendingUp className="h-4 w-4" />} color="#22d3ee" />
                <Best label="Efficiency" value={`${data.personalBests.bestEfficiency}%`} icon={<Zap className="h-4 w-4" />} color="#f59e0b" />
                <Best label="Tests This Week" value={data.personalBests.testsThisWeek} icon={<Award className="h-4 w-4" />} color="#fb7185" />
                <Best label="Practice Qs" value={data.personalBests.practiceQsThisWeek} icon={<Target className="h-4 w-4" />} color="#a78bfa" />
                <Best label="Best Week" value={fmtDurationShort(data.bestWeek.study)} icon={<Trophy className="h-4 w-4" />} color="#84cc16" />
              </div>
            </div>

            {/* achievements */}
            <div className="glass-strong rounded-2xl p-5">
              <div className="mb-3 flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-500" />
                <h3 className="text-sm font-bold uppercase tracking-wider">Achievements</h3>
                <span className="ml-auto text-xs text-muted-foreground">{data.achievements.filter((a) => a.unlocked).length}/{data.achievements.length} unlocked</span>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {data.achievements.map((a) => (
                  <motion.div
                    key={a.id}
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-center ${a.unlocked ? "border-amber-500/40 bg-amber-500/8" : "border-border opacity-40"}`}
                  >
                    <div className="text-3xl">{a.icon}</div>
                    <div className="text-[10px] font-bold" style={{ color: a.unlocked ? a.color : undefined }}>{a.label}</div>
                    {a.unlocked && <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[8px] font-bold text-amber-500">UNLOCKED</span>}
                  </motion.div>
                ))}
              </div>
            </div>
          </>
        )}
      </main>
      <footer className="mt-auto border-t border-border bg-background/50 py-6">
        <div className="mx-auto flex max-w-4xl items-center justify-center gap-1.5 px-4 text-center text-xs text-muted-foreground">
          <Trophy className="h-3.5 w-3.5 text-cyan-500" /> Compete with yourself — every day, every week.
        </div>
      </footer>
    </div>
  );
}

function Best({ label, value, icon, color }: { label: string; value: React.ReactNode; icon: React.ReactNode; color: string }) {
  return (
    <div className="rounded-xl border border-border bg-card/50 p-3">
      <div className="flex items-center gap-1" style={{ color }}>{icon}</div>
      <div className="mt-1 font-mono text-lg font-black" style={{ color }}>{value}</div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}
