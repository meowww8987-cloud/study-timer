import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/session?days=7  — recent sessions for charts
export async function GET(req: NextRequest) {
  const days = Number(req.nextUrl.searchParams.get("days") || "7");
  const since = new Date();
  since.setDate(since.getDate() - (days - 1));
  since.setHours(0, 0, 0, 0);

  const sessions = await db.studySession.findMany({
    where: { startTime: { gte: since } },
    orderBy: { startTime: "desc" },
  });

  return NextResponse.json({ sessions });
}

// POST /api/session — log a finished study session
// body: { subjectId?, subjectName?, chapterId?, chapterName?, startTime, endTime?, duration, wastedTime }
export async function POST(req: NextRequest) {
  const body = await req.json();
  const startTime = new Date(body.startTime);
  const endTime = body.endTime ? new Date(body.endTime) : new Date();
  const duration = Math.max(0, Number(body.duration || 0));
  const wastedTime = Math.max(0, Number(body.wastedTime || 0));
  const date = startTime.toISOString().slice(0, 10);

  const session = await db.studySession.create({
    data: {
      subjectId: body.subjectId || null,
      subjectName: body.subjectName || null,
      chapterId: body.chapterId || null,
      chapterName: body.chapterName || null,
      itemKind: body.itemKind || null,
      itemId: body.itemId || null,
      startTime,
      endTime,
      duration,
      wastedTime,
      date,
    },
  });

  return NextResponse.json({ session });
}
