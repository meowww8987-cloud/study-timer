import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/stats — overall stats for the dashboard
export async function GET() {
  const profile = await db.profile.findUnique({ where: { id: "me" } });

  const today = new Date().toISOString().slice(0, 10);

  const todaySessions = await db.studySession.findMany({
    where: { date: today },
    select: { duration: true, wastedTime: true },
  });
  const todayStudy = todaySessions.reduce((a, s) => a + s.duration, 0);
  const todayWaste = todaySessions.reduce((a, s) => a + s.wastedTime, 0);

  const allSessions = await db.studySession.findMany({
    select: { duration: true, wastedTime: true, date: true, subjectName: true },
  });
  const totalStudy = allSessions.reduce((a, s) => a + s.duration, 0);
  const totalWaste = allSessions.reduce((a, s) => a + s.wastedTime, 0);

  // last 7 days buckets
  const days: { date: string; study: number; waste: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const dayS = allSessions.filter((s) => s.date === key);
    days.push({
      date: key,
      study: dayS.reduce((a, s) => a + s.duration, 0),
      waste: dayS.reduce((a, s) => a + s.wastedTime, 0),
    });
  }

  // subject distribution of study time
  const subjectMap = new Map<string, number>();
  for (const s of allSessions) {
    const key = s.subjectName || "General";
    subjectMap.set(key, (subjectMap.get(key) || 0) + s.duration);
  }
  const subjectDistribution = Array.from(subjectMap.entries())
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  // tests counts
  const tests = await db.test.findMany({ select: { type: true } });
  const testCounts = {
    chapter: tests.filter((t) => t.type === "chapter").length,
    subject: tests.filter((t) => t.type === "subject").length,
    full_syllabus: tests.filter((t) => t.type === "full_syllabus").length,
  };

  return NextResponse.json({
    profile,
    todayStudy,
    todayWaste,
    totalStudy,
    totalWaste,
    days,
    subjectDistribution,
    testCounts,
    sessionCount: allSessions.length,
  });
}
