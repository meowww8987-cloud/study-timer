import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/analytics?range=week|month|all
// Returns daily buckets, per-subject breakdown, per-chapter status, totals, tests.
export async function GET(req: NextRequest) {
  const range = req.nextUrl.searchParams.get("range") || "week";
  const days = range === "month" ? 30 : range === "all" ? 120 : 7;

  const profile = await db.profile.findUnique({ where: { id: "me" } });

  const since = new Date();
  since.setDate(since.getDate() - (days - 1));
  since.setHours(0, 0, 0, 0);

  const sessions = await db.studySession.findMany({
    where: { startTime: { gte: since } },
    orderBy: { startTime: "asc" },
  });

  const allSessions = await db.studySession.findMany();
  const totalStudy = allSessions.reduce((a, s) => a + s.duration, 0);
  const totalWaste = allSessions.reduce((a, s) => a + s.wastedTime, 0);

  // daily buckets
  const dayBuckets: { date: string; study: number; waste: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const dayS = sessions.filter((s) => s.date === key);
    dayBuckets.push({
      date: key,
      study: dayS.reduce((a, s) => a + s.duration, 0),
      waste: dayS.reduce((a, s) => a + s.wastedTime, 0),
    });
  }

  // weekly buckets (last 8 weeks)
  const weekBuckets: { week: string; study: number; waste: number }[] = [];
  for (let i = 7; i >= 0; i--) {
    const end = new Date();
    end.setDate(end.getDate() - i * 7);
    const start = new Date(end);
    start.setDate(start.getDate() - 6);
    const startKey = start.toISOString().slice(0, 10);
    const endKey = end.toISOString().slice(0, 10);
    const ws = allSessions.filter((s) => s.date >= startKey && s.date <= endKey);
    weekBuckets.push({
      week: `${start.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`,
      study: ws.reduce((a, s) => a + s.duration, 0),
      waste: ws.reduce((a, s) => a + s.wastedTime, 0),
    });
  }

  // subject distribution (study time)
  const subjectMap = new Map<string, { study: number; waste: number }>();
  for (const s of allSessions) {
    const key = s.subjectName || "General";
    const cur = subjectMap.get(key) || { study: 0, waste: 0 };
    cur.study += s.duration;
    cur.waste += s.wastedTime;
    subjectMap.set(key, cur);
  }
  const subjectDistribution = Array.from(subjectMap.entries()).map(([name, v]) => ({
    name,
    ...v,
  }));

  // subject + chapter status (for the exam)
  const exam = profile?.exam;
  const subjects = exam
    ? await db.subject.findMany({
        where: { exam },
        orderBy: { order: "asc" },
      })
    : [];

  const subjectStatus = await Promise.all(
    subjects.map(async (sub) => {
      const chapters = await db.chapter.findMany({
        where: { subjectId: sub.id },
        include: {
          lectures: { select: { completed: true } },
          dpps: { select: { status: true } },
          revisions: { select: { count: true } },
        },
      });
      const totalLecs = chapters.reduce((a, c) => a + c.lectures.length, 0);
      const doneLecs = chapters.reduce(
        (a, c) => a + c.lectures.filter((l) => l.completed).length,
        0
      );
      const totalDpps = chapters.reduce((a, c) => a + c.dpps.length, 0);
      const doneDpps = chapters.reduce(
        (a, c) => a + c.dpps.filter((d) => d.status === "done").length,
        0
      );
      const revisions = chapters.reduce(
        (a, c) => a + (c.revisions[0]?.count ?? 0),
        0
      );
      return {
        id: sub.id,
        name: sub.name,
        color: sub.color,
        icon: sub.icon,
        chapterCount: chapters.length,
        totalLecs,
        doneLecs,
        totalDpps,
        doneDpps,
        revisions,
      };
    })
  );

  // chapter-wise lecture status for all subjects of the exam
  const chapterStatus = await Promise.all(
    subjects.map(async (sub) => {
      const chapters = await db.chapter.findMany({
        where: { subjectId: sub.id },
        orderBy: { order: "asc" },
        include: {
          lectures: { select: { completed: true } },
          dpps: { select: { status: true } },
          revisions: { select: { count: true } },
        },
      });
      return chapters.map((c) => ({
        id: c.id,
        name: c.name,
        subjectName: sub.name,
        subjectColor: sub.color,
        order: c.order,
        totalLecs: c.lectures.length,
        doneLecs: c.lectures.filter((l) => l.completed).length,
        totalDpps: c.dpps.length,
        doneDpps: c.dpps.filter((d) => d.status === "done").length,
        revisions: c.revisions[0]?.count ?? 0,
      }));
    })
  );
  const flatChapters = chapterStatus.flat();

  // tests
  const tests = await db.test.findMany({ orderBy: { takenAt: "desc" } });
  const testCounts = {
    chapter: tests.filter((t) => t.type === "chapter").length,
    subject: tests.filter((t) => t.type === "subject").length,
    full_syllabus: tests.filter((t) => t.type === "full_syllabus").length,
  };

  // practice sessions
  const practices = await db.practice.findMany({
    where: { status: "completed" },
    orderBy: { startedAt: "desc" },
    include: { questions: { orderBy: { order: "asc" } } },
    take: 50,
  });
  const practiceHistory = practices.map((p) => {
    const done = p.questions.filter((q) => q.status === "done").length;
    const skipped = p.questions.filter((q) => q.status === "skipped").length;
    const totalTime = p.questions.reduce((a, q) => a + q.timeTaken, 0);
    return {
      id: p.id,
      type: p.type,
      subjectName: p.subjectName,
      chapterNames: p.chapterNames,
      totalQuestions: p.totalQuestions,
      done,
      skipped,
      accuracy: p.totalQuestions ? Math.round((done / p.totalQuestions) * 100) : 0,
      totalTime,
      perQuestionTime: p.perQuestionTime,
      startedAt: p.startedAt,
    };
  });
  const practiceTotals = {
    sessions: practices.length,
    questions: practices.reduce((a, p) => a + p.totalQuestions, 0),
    done: practices.reduce((a, p) => a + p.questions.filter((q) => q.status === "done").length, 0),
    skipped: practices.reduce((a, p) => a + p.questions.filter((q) => q.status === "skipped").length, 0),
    totalTime: practices.reduce((a, p) => a + p.questions.reduce((x, q) => x + q.timeTaken, 0), 0),
  };

  return NextResponse.json({
    profile,
    range,
    days,
    dayBuckets,
    weekBuckets,
    subjectDistribution,
    subjectStatus,
    chapterStatus: flatChapters,
    totalStudy,
    totalWaste,
    sessionCount: allSessions.length,
    testCounts,
    tests: tests.slice(0, 50),
    practiceHistory,
    practiceTotals,
  });
}
