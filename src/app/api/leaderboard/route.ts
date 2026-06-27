import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/leaderboard — personal records + weekly history + achievements
export async function GET() {
  const sessions = await db.studySession.findMany();
  const tests = await db.test.findMany();
  const practices = await db.practice.findMany({
    where: { status: "completed" },
    include: { questions: true },
  });
  const lectures = await db.lecture.findMany({ select: { completed: true, completedAt: true } });
  const dpps = await db.dpp.findMany({ select: { status: true, doneAt: true } });

  // weekly records (last 8 weeks)
  const weeks: { weekLabel: string; study: number; waste: number; isCurrent: boolean }[] = [];
  for (let i = 7; i >= 0; i--) {
    const end = new Date();
    end.setDate(end.getDate() - i * 7);
    const start = new Date(end);
    start.setDate(start.getDate() - 6);
    const startKey = start.toISOString().slice(0, 10);
    const endKey = end.toISOString().slice(0, 10);
    const ws = sessions.filter((s) => s.date >= startKey && s.date <= endKey);
    weeks.push({
      weekLabel: `${start.toLocaleDateString(undefined, { month: "short", day: "numeric" })}–${end.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`,
      study: ws.reduce((a, s) => a + s.duration, 0),
      waste: ws.reduce((a, s) => a + s.wastedTime, 0),
      isCurrent: i === 0,
    });
  }

  // personal bests
  const longestSession = sessions.reduce((max, s) => Math.max(max, s.duration), 0);
  const dailyTotals = new Map<string, number>();
  for (const s of sessions) {
    dailyTotals.set(s.date, (dailyTotals.get(s.date) || 0) + s.duration);
  }
  const bestDayTime = Math.max(0, ...dailyTotals.values());
  const totalStudy = sessions.reduce((a, s) => a + s.duration, 0);
  const totalWaste = sessions.reduce((a, s) => a + s.wastedTime, 0);
  const bestEfficiency = totalStudy + totalWaste > 0 ? Math.round((totalStudy / (totalStudy + totalWaste)) * 100) : 0;

  // tests this week
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);
  const testsThisWeek = tests.filter((t) => new Date(t.takenAt) >= weekAgo).length;
  const practiceQsThisWeek = practices
    .filter((p) => new Date(p.startedAt) >= weekAgo)
    .reduce((a, p) => a + p.questions.filter((q) => q.status === "done").length, 0);

  // progress vs last week
  const thisWeekStudy = weeks[7]?.study || 0;
  const lastWeekStudy = weeks[6]?.study || 0;
  const weekChange = lastWeekStudy > 0 ? Math.round(((thisWeekStudy - lastWeekStudy) / lastWeekStudy) * 100) : 0;

  // achievements
  const doneLectures = lectures.filter((l) => l.completed).length;
  const doneDpps = dpps.filter((d) => d.status === "done").length;
  const achievements: { id: string; label: string; icon: string; unlocked: boolean; color: string }[] = [
    { id: "10h", label: "10 Hour Club", icon: "⏱️", unlocked: totalStudy >= 36000, color: "#34d399" },
    { id: "50h", label: "50 Hour Club", icon: "🏆", unlocked: totalStudy >= 180000, color: "#f59e0b" },
    { id: "100lec", label: "100 Lectures Done", icon: "📚", unlocked: doneLectures >= 100, color: "#22d3ee" },
    { id: "50lec", label: "50 Lectures Done", icon: "📖", unlocked: doneLectures >= 50, color: "#34d399" },
    { id: "50dpp", label: "50 DPPs Done", icon: "✏️", unlocked: doneDpps >= 50, color: "#a78bfa" },
    { id: "50test", label: "50 Tests Taken", icon: "🧪", unlocked: tests.length >= 50, color: "#fb7185" },
    { id: "100prac", label: "100 Questions Solved", icon: "🧠", unlocked: practices.reduce((a, p) => a + p.questions.filter((q) => q.status === "done").length, 0) >= 100, color: "#84cc16" },
    { id: "7streak", label: "7-Day Streak", icon: "🔥", unlocked: false, color: "#f59e0b" }, // computed by streak API
  ];

  // best week
  const bestWeek = weeks.reduce((max, w) => (w.study > max.study ? w : max), weeks[0]);

  return NextResponse.json({
    weeks,
    bestWeek,
    personalBests: {
      longestSession,
      bestDayTime,
      bestEfficiency,
      testsThisWeek,
      practiceQsThisWeek,
    },
    weekChange,
    thisWeekStudy,
    lastWeekStudy,
    achievements,
    totals: {
      study: totalStudy,
      waste: totalWaste,
      sessions: sessions.length,
      tests: tests.length,
      practices: practices.length,
      doneLectures,
      doneDpps,
    },
  });
}
