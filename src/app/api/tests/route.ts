import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/tests?type=chapter|subject|full_syllabus  or all
export async function GET(req: NextRequest) {
  const type = req.nextUrl.searchParams.get("type") || "";
  const tests = await db.test.findMany({
    where: type ? { type } : undefined,
    orderBy: { takenAt: "desc" },
    take: 100,
  });
  return NextResponse.json({ tests });
}

// POST /api/tests — log a test
// body: { type, chapterId?, subjectId?, subjectName?, chapterName?, title, score?, totalMarks? }
export async function POST(req: NextRequest) {
  const body = await req.json();
  const test = await db.test.create({
    data: {
      type: String(body.type || "chapter"),
      chapterId: body.chapterId || null,
      subjectId: body.subjectId || null,
      subjectName: body.subjectName || null,
      chapterName: body.chapterName || null,
      title: String(body.title || "Test"),
      score: body.score != null ? Number(body.score) : null,
      totalMarks: body.totalMarks != null ? Number(body.totalMarks) : null,
      takenAt: body.takenAt ? new Date(body.takenAt) : new Date(),
    },
  });
  return NextResponse.json({ test });
}

// DELETE /api/tests?id=...
export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") || "";
  await db.test.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
