import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/chapter?id=... — full chapter detail (lectures+dpps+revision+tests+subject)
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

  // today's study/waste for this chapter
  const today = new Date().toISOString().slice(0, 10);
  const sessions = await db.studySession.findMany({
    where: { chapterId: chapter.id, date: today },
    select: { duration: true, wastedTime: true },
  });
  const todayStudy = sessions.reduce((a, s) => a + s.duration, 0);
  const todayWaste = sessions.reduce((a, s) => a + s.wastedTime, 0);

  return NextResponse.json({ chapter: { ...chapter, todayStudy, todayWaste } });
}
