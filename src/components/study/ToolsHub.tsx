"use client";

import { motion } from "framer-motion";
import {
  BarChart3,
  Brain,
  Calendar,
  Clock,
  Download,
  Flame,
  RefreshCw,
  Target,
  Trophy,
  Wrench,
} from "lucide-react";
import { useStore } from "@/lib/store";
import TopBar from "./TopBar";
import TiltCard from "./TiltCard";

interface ToolCard {
  id: string;
  title: string;
  desc: string;
  icon: typeof Flame;
  color: string;
  screen: () => void;
}

export default function ToolsHub() {
  const setScreen = useStore((s) => s.setScreen);

  const tools: ToolCard[] = [
    { title: "Smart Study Plan", desc: "AI-generated day-by-day plan based on your pace & days left", icon: Target, color: "#a78bfa", screen: () => setScreen("plan"), id: "plan" },
    { title: "Streak Tracker", desc: "Daily study streak with fire emoji & 30-day heatmap", icon: Flame, color: "#f59e0b", screen: () => setScreen("streak"), id: "streak" },
    { title: "Pomodoro Timer", desc: "25/5 focus-break cycles with sound & auto-switching", icon: Clock, color: "#34d399", screen: () => setScreen("pomodoro"), id: "pomodoro" },
    { title: "Revision Scheduler", desc: "Spaced repetition — never forget what you learned", icon: RefreshCw, color: "#a78bfa", screen: () => setScreen("revision"), id: "revision" },
    { title: "Leaderboard", desc: "Beat your own weekly records & earn achievement badges", icon: Trophy, color: "#22d3ee", screen: () => setScreen("leaderboard"), id: "leaderboard" },
    { title: "Backup & Reset", desc: "Export, import & reset your database", icon: Download, color: "#84cc16", screen: () => setScreen("export"), id: "export" },
    { title: "Analytics", desc: "Day/week/month graphs, chapter & subject status", icon: BarChart3, color: "#34d399", screen: () => setScreen("analytics"), id: "analytics" },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar onBack={() => setScreen("subjects")} crumbs={[{ label: "Tools" }]} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-500">
            <Wrench className="h-4 w-4" /> Productivity Tools
          </div>
          <h1 className="mt-2 text-3xl font-black sm:text-4xl">Your Study Toolkit</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Streaks, pomodoro, spaced repetition, leaderboards &amp; more — everything you need to stay on track.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((t, i) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className="group perspective-1000"
            >
              <TiltCard className="h-full rounded-2xl" glow={`${t.color}55`}>
                <button
                  onClick={t.screen}
                  className="glass-strong relative flex h-full w-full flex-col gap-4 overflow-hidden rounded-2xl p-6 text-left transition-colors hover:border-foreground/20"
                  style={{ transformStyle: "preserve-3d" }}
                >
                  <div
                    className="absolute -right-10 -top-10 h-32 w-32 rounded-full blur-3xl transition-opacity group-hover:opacity-60"
                    style={{ backgroundColor: t.color, opacity: 0.18 }}
                  />
                  <div className="flex items-start justify-between" style={{ transform: "translateZ(30px)" }}>
                    <div
                      className="flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg"
                      style={{ backgroundColor: `${t.color}22`, border: `1px solid ${t.color}55`, color: t.color }}
                    >
                      <t.icon className="h-7 w-7" />
                    </div>
                  </div>
                  <div style={{ transform: "translateZ(20px)" }}>
                    <h3 className="text-xl font-black" style={{ color: t.color }}>{t.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{t.desc}</p>
                  </div>
                </button>
              </TiltCard>
            </motion.div>
          ))}
        </div>
      </main>
      <footer className="mt-auto border-t border-border bg-background/50 py-6">
        <div className="mx-auto flex max-w-5xl items-center justify-center gap-1.5 px-4 text-center text-xs text-muted-foreground">
          <Wrench className="h-3.5 w-3.5 text-emerald-500" />
          StudyForge Tools — work smarter, not harder.
        </div>
      </footer>
    </div>
  );
}
