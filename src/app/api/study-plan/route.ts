import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/study-plan — generates a day-by-day study plan based on:
// - days until exam
// - remaining lectures/DPPs per subject
// - user's average daily study time
// - subject balance
export async function GET() {
  const profile = await db.profile.findUnique({ where: { id: "me" } });
  if (!profile) return NextResponse.json({ error: "no profile" }, { status: 404 });

  const examDate = new Date(profile.examDate);
  const now = new Date();
  const daysLeft = Math.max(1, Math.ceil((examDate.getTime() - now.getTime()) / 86400000));

  // get all subjects + chapters for the exam
  const subjects = await db.subject.findMany({
    where: { exam: profile.exam },
    orderBy: { order: "asc" },
    include: {
      chapters: {
        include: {
          lectures: { select: { completed: true } },
          dpps: { select: { status: true } },
          revisions: { select: { count: true } },
        },
      },
    },
  });

  // compute remaining work per subject
  const subjectWork = subjects.map((s) => {
    const totalLecs = s.chapters.reduce((a, c) => a + c.lectures.length, 0);
    const doneLecs = s.chapters.reduce((a, c) => a + c.lectures.filter((l) => l.completed).length, 0);
    const totalDpps = s.chapters.reduce((a, c) => a + c.dpps.length, 0);
    const doneDpps = s.chapters.reduce((a, c) => a + c.dpps.filter((d) => d.status === "done").length, 0);
    const remainingLecs = totalLecs - doneLecs;
    const remainingDpps = totalDpps - doneDpps;
    // estimate time: ~30 min per lecture, ~20 min per DPP, ~15 min per revision
    const estTime = remainingLecs * 1800 + remainingDpps * 1200;
    return {
      subjectId: s.id,
      subjectName: s.name,
      color: s.color,
      icon: s.icon,
      totalLecs,
      doneLecs,
      totalDpps,
      doneDpps,
      remainingLecs,
      remainingDpps,
      estTime,
      chapterCount: s.chapters.length,
    };
  });

  const totalRemainingLecs = subjectWork.reduce((a, s) => a + s.remainingLecs, 0);
  const totalRemainingDpps = subjectWork.reduce((a, s) => a + s.remainingDpps, 0);
  const totalEstTime = subjectWork.reduce((a, s) => a + s.estTime, 0);

  // get user's average daily study time from last 14 days
  const since = new Date();
  since.setDate(since.getDate() - 14);
  const recentSessions = await db.studySession.findMany({
    where: { startTime: { gte: since } },
    select: { duration: true, date: true },
  });
  const dayMap = new Map<string, number>();
  for (const s of recentSessions) {
    dayMap.set(s.date, (dayMap.get(s.date) || 0) + s.duration);
  }
  const studyDays = dayMap.size || 1;
  const avgDailySeconds = Math.max(
    3600, // minimum 1 hour/day
    Math.round([...dayMap.values()].reduce((a, b) => a + b, 0) / studyDays)
  );

  // how many study items can be done per day based on avg time
  const lecsPerDay = Math.max(1, Math.floor(avgDailySeconds / 1800)); // ~30 min per lec
  const dppsPerDay = Math.max(1, Math.floor(avgDailySeconds / 1200)); // ~20 min per dpp

  // generate plan: distribute remaining work across daysLeft days
  // balance subjects so no subject is neglected
  const plan: {
    day: number;
    date: string;
    dayLabel: string;
    tasks: { subjectName: string; subjectColor: string; chapterName: string; items: { kind: string; count: number }[] }[];
    estTime: number;
  }[] = [];

  // create a queue of remaining chapters per subject (round-robin)
  const subjectQueues = subjects.map((s) => ({
    subjectId: s.id,
    subjectName: s.name,
    color: s.color,
    chapters: s.chapters
      .filter((c) => c.lectures.some((l) => !l.completed) || c.dpps.some((d) => d.status !== "done"))
      .map((c) => ({
        id: c.id,
        name: c.name,
        remainingLecs: c.lectures.filter((l) => !l.completed).length,
        remainingDpps: c.dpps.filter((d) => d.status !== "done").length,
      })),
    chapterIdx: 0,
  }));

  for (let d = 0; d < Math.min(daysLeft, 90); d++) {
    const date = new Date();
    date.setDate(date.getDate() + d);
    const dateStr = date.toISOString().slice(0, 10);
    const dayLabel = date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });

    const tasks: { subjectName: string; subjectColor: string; chapterName: string; items: { kind: string; count: number }[] }[] = [];
    let dayEstTime = 0;
    let lecsDone = 0;
    let dppsDone = 0;
    const maxLecsToday = lecsPerDay;
    const maxDppsToday = dppsPerDay;

    // round-robin through subjects
    let attempts = 0;
    while ((lecsDone < maxLecsToday || dppsDone < maxDppsToday) && attempts < subjectQueues.length * 3) {
      for (const sq of subjectQueues) {
        if (lecsDone >= maxLecsToday && dppsDone >= maxDppsToday) break;
        // find next chapter with remaining work
        while (sq.chapterIdx < sq.chapters.length && sq.chapters[sq.chapterIdx].remainingLecs === 0 && sq.chapters[sq.chapterIdx].remainingDpps === 0) {
          sq.chapterIdx++;
        }
        if (sq.chapterIdx >= sq.chapters.length) { attempts++; continue; }
        const ch = sq.chapters[sq.chapterIdx];
        const taskItems: { kind: string; count: number }[] = [];

        if (ch.remainingLecs > 0 && lecsDone < maxLecsToday) {
          const doLecs = Math.min(ch.remainingLecs, Math.max(1, maxLecsToday - lecsDone));
          ch.remainingLecs -= doLecs;
          lecsDone += doLecs;
          dayEstTime += doLecs * 1800;
          taskItems.push({ kind: "Lectures", count: doLecs });
        }
        if (ch.remainingDpps > 0 && dppsDone < maxDppsToday) {
          const doDpps = Math.min(ch.remainingDpps, Math.max(1, maxDppsToday - dppsDone));
          ch.remainingDpps -= doDpps;
          dppsDone += doDpps;
          dayEstTime += doDpps * 1200;
          taskItems.push({ kind: "DPPs", count: doDpps });
        }

        if (taskItems.length > 0) {
          tasks.push({ subjectName: sq.subjectName, subjectColor: sq.color, chapterName: ch.name, items: taskItems });
        }

        // if chapter done, move to next
        if (ch.remainingLecs === 0 && ch.remainingDpps === 0) sq.chapterIdx++;
      }
      attempts++;
    }

    // skip days with no tasks (all done)
    if (tasks.length === 0 && d > 0) break;

    plan.push({ day: d + 1, date: dateStr, dayLabel, tasks, estTime: dayEstTime });
  }

  // completion prediction
  const planDays = plan.length;
  const onTrack = planDays <= daysLeft;
  const dailyTarget = Math.round(totalEstTime / daysLeft);

  return NextResponse.json({
    profile,
    daysLeft,
    avgDailySeconds,
    avgDailyLabel: `${Math.floor(avgDailySeconds / 3600)}h ${Math.round((avgDailySeconds % 3600) / 60)}m`,
    subjectWork,
    totalRemainingLecs,
    totalRemainingDpps,
    totalEstTime,
    dailyTarget,
    dailyTargetLabel: `${Math.floor(dailyTarget / 3600)}h ${Math.round((dailyTarget % 3600) / 60)}m`,
    plan,
    planDays,
    onTrack,
    surplus: daysLeft - planDays,
  });
}
