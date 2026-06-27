import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/practice — list recent practice sessions (history)
export async function GET(req: NextRequest) {
  const sessions = await db.practice.findMany({
    orderBy: { startedAt: "desc" },
    take: 50,
    include: { questions: { orderBy: { order: "asc" } } },
  });
  return NextResponse.json({ sessions });
}

// POST /api/practice — create a new practice session
// body: { type, subjectId?, subjectName?, chapterIds[], chapterNames[], totalQuestions, perQuestionTime, extraTime }
export async function POST(req: NextRequest) {
  const body = await req.json();
  const type = String(body.type || "chapter");
  const totalQuestions = Math.max(1, Number(body.totalQuestions || 10));
  const perQuestionTime = Math.max(5, Number(body.perQuestionTime || 60));
  const extraTime = Math.max(0, Number(body.extraTime || 30));
  const totalDuration = totalQuestions * perQuestionTime;

  // abandon any currently active practice
  await db.practice.updateMany({
    where: { status: "active" },
    data: { status: "abandoned", endedAt: new Date() },
  });

  const date = new Date().toISOString().slice(0, 10);
  const practice = await db.practice.create({
    data: {
      type,
      subjectId: body.subjectId || null,
      subjectName: body.subjectName || null,
      chapterIds: Array.isArray(body.chapterIds) ? body.chapterIds.join(",") : String(body.chapterIds || ""),
      chapterNames: Array.isArray(body.chapterNames) ? body.chapterNames.join(",") : String(body.chapterNames || ""),
      totalQuestions,
      totalDuration,
      perQuestionTime,
      extraTime,
      status: "active",
      date,
    },
    include: { questions: true },
  });

  // create question slots
  const questions = [];
  for (let i = 1; i <= totalQuestions; i++) {
    const q = await db.practiceQuestion.create({
      data: { practiceId: practice.id, order: i, status: "pending", timeTaken: 0, extraAdded: 0 },
    });
    questions.push(q);
  }

  return NextResponse.json({ practice: { ...practice, questions } });
}
