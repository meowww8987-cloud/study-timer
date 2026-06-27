import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/streak
// Computes the current daily streak (consecutive days with at least 1 study session),
// the longest streak ever, a 30-day heatmap, total study days and total sessions.
export async function GET() {
  const sessions = await db.studySession.findMany({
    select: { date: true, duration: true, wastedTime: true },
    orderBy: { date: "asc" },
  });

  // Aggregate study seconds per day (only count productive time, not waste)
  const dayMap = new Map<string, number>();
  for (const s of sessions) {
    const key = s.date;
    dayMap.set(key, (dayMap.get(key) || 0) + s.duration);
  }

  // Sorted unique study dates (dates with at least 1 second of study)
  const studyDates = Array.from(dayMap.keys())
    .filter((d) => (dayMap.get(d) || 0) > 0)
    .sort();

  // Helper: format a Date to YYYY-MM-DD in local time
  const toKey = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  // Helper: get a date offset by n days
  const addDays = (d: Date, n: number) => {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
  };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = toKey(today);
  const yesterdayKey = toKey(addDays(today, -1));

  // --- Current streak ---
  // Count consecutive days backwards. Today is given a "grace" — if today has no
  // session yet but yesterday does, the streak from yesterday is still current.
  let currentStreak = 0;
  if (studyDates.includes(todayKey)) {
    let cursor = today;
    while (true) {
      const key = toKey(cursor);
      if ((dayMap.get(key) || 0) > 0) {
        currentStreak += 1;
        cursor = addDays(cursor, -1);
      } else {
        break;
      }
    }
  } else if (studyDates.includes(yesterdayKey)) {
    // grace for today — start counting from yesterday
    let cursor = addDays(today, -1);
    while (true) {
      const key = toKey(cursor);
      if ((dayMap.get(key) || 0) > 0) {
        currentStreak += 1;
        cursor = addDays(cursor, -1);
      } else {
        break;
      }
    }
  } else {
    currentStreak = 0;
  }

  // --- Longest streak ---
  let longestStreak = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const ds of studyDates) {
    const d = new Date(ds + "T00:00:00");
    if (prev) {
      const diffDays = Math.round((d.getTime() - prev.getTime()) / 86400000);
      if (diffDays === 1) {
        run += 1;
      } else {
        run = 1;
      }
    } else {
      run = 1;
    }
    longestStreak = Math.max(longestStreak, run);
    prev = d;
  }

  // --- Last 30 days heatmap ---
  const days: { date: string; studySeconds: number; hasStudied: boolean }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = addDays(today, -i);
    const key = toKey(d);
    const secs = dayMap.get(key) || 0;
    days.push({
      date: key,
      studySeconds: secs,
      hasStudied: secs > 0,
    });
  }

  const totalStudyDays = studyDates.length;
  const totalSessions = sessions.length;

  return NextResponse.json({
    currentStreak,
    longestStreak,
    days,
    totalStudyDays,
    totalSessions,
  });
}
