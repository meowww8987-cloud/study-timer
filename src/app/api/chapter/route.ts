import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/chapter?id=... — full chapter detail (lectures+dpps+revision+tests+subject + time-per-kind)
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") || "";

  const chapter = await db.chapter.findUnique({
    where: { id },
    include: {
      subject: { select: { name: true, color: true, icon: true, exam: true, id: true } },
      lectures: { orderBy: { order: "asc" } },
      dpps: { orderBy: { order: "asc" } },
      revisions: { select: { id: true, count: true, lastAt: true } },
      tests: { orderBy: { takenAt: "desc" } },
    },
  });

  if (!chapter) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  // all sessions for this chapter (for total time per kind)
  const allSessions = await db.studySession.findMany({
    where: { chapterId: chapter.id },
    select: { duration: true, wastedTime: true, itemKind: true },
  });

  const today = new Date().toISOString().slice(0, 10);
  const todaySessions = allSessions; // we don't have date in select; recompute via a second query
  const todayRows = await db.studySession.findMany({
    where: { chapterId: chapter.id, date: today },
    select: { duration: true, wastedTime: true, itemKind: true },
  });
  const todayStudy = todayRows.reduce((a, s) => a + s.duration, 0);
  const todayWaste = todayRows.reduce((a, s) => a + s.wastedTime, 0);

  // total time per kind (lecture / dpp / revision / test / practice)
  const timeByKind: Record<string, number> = {};
  for (const s of allSessions) {
    const k = s.itemKind || "other";
    timeByKind[k] = (timeByKind[k] || 0) + s.duration;
  }
  const totalTime = allSessions.reduce((a, s) => a + s.duration, 0);

  return NextResponse.json({
    chapter: {
      ...chapter,
      todayStudy,
      todayWaste,
      timeByKind,
      totalTime,
    },
  });
}
