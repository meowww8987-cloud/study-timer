import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/practice/[id] — fetch a practice session with questions
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const practice = await db.practice.findUnique({
    where: { id },
    include: { questions: { orderBy: { order: "asc" } } },
  });
  if (!practice) return NextResponse.json({ error: "not found" }, { status: 404 });
  return NextResponse.json({ practice });
}

// PATCH /api/practice/[id]
// body: { action: "mark_question", questionId, status, timeTaken, extraAdded }
//    or { action: "complete" }
//    or { action: "abandon" }
//    or { action: "remark", questionId, remark }
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const action = String(body.action || "");

  if (action === "mark_question") {
    const updated = await db.practiceQuestion.update({
      where: { id: String(body.questionId) },
      data: {
        status: String(body.status || "done"),
        timeTaken: Number(body.timeTaken || 0),
        extraAdded: Number(body.extraAdded || 0),
      },
    });
    return NextResponse.json({ question: updated });
  }

  if (action === "remark") {
    const updated = await db.practiceQuestion.update({
      where: { id: String(body.questionId) },
      data: { remark: String(body.remark || "") },
    });
    return NextResponse.json({ question: updated });
  }

  if (action === "complete") {
    const practice = await db.practice.update({
      where: { id },
      data: { status: "completed", endedAt: new Date() },
    });
    return NextResponse.json({ practice });
  }

  if (action === "abandon") {
    const practice = await db.practice.update({
      where: { id },
      data: { status: "abandoned", endedAt: new Date() },
    });
    return NextResponse.json({ practice });
  }

  return NextResponse.json({ error: "unknown action" }, { status: 400 });
}
