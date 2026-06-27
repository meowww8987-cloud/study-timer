import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/chapters?subjectId=...
export async function GET(req: NextRequest) {
  const subjectId = req.nextUrl.searchParams.get("subjectId") || "";

  const chapters = await db.chapter.findMany({
    where: subjectId ? { subjectId } : undefined,
    orderBy: { order: "asc" },
    include: {
      lectures: { select: { id: true, completed: true }, orderBy: { order: "asc" } },
      dpps: { select: { id: true, status: true }, orderBy: { order: "asc" } },
      revisions: { select: { count: true, lastAt: true } },
      tests: { select: { type: true, score: true, totalMarks: true } },
    },
  });

  const today = new Date().toISOString().slice(0, 10);

  const result = await Promise.all(
    chapters.map(async (c) => {
      const totalLecs = c.lectures.length;
      const doneLecs = c.lectures.filter((l) => l.completed).length;
      const totalDpps = c.dpps.length;
      const doneDpps = c.dpps.filter((d) => d.status === "done").length;
      const revisions = c.revisions[0]?.count ?? 0;
      const lastRevisionAt = c.revisions[0]?.lastAt ?? null;
      const chapterTests = c.tests.filter((t) => t.type === "chapter").length;

      const sessions = await db.studySession.findMany({
        where: { chapterId: c.id, date: today },
        select: { duration: true, wastedTime: true },
      });
      const todayStudy = sessions.reduce((a, s) => a + s.duration, 0);
      const todayWaste = sessions.reduce((a, s) => a + s.wastedTime, 0);

      return {
        id: c.id,
        name: c.name,
        order: c.order,
        subjectId: c.subjectId,
        lectures: c.lectures,
        dpps: c.dpps,
        totalLecs,
        doneLecs,
        totalDpps,
        doneDpps,
        revisions,
        lastRevisionAt,
        chapterTests,
        todayStudy,
        todayWaste,
      };
    })
  );

  return NextResponse.json({ chapters: result });
}

// POST /api/chapters — add a chapter to a subject (with default lectures+dpps)
export async function POST(req: NextRequest) {
  const body = await req.json();
  const subjectId = String(body.subjectId || "");
  const name = String(body.name || "").trim();
  if (!subjectId || !name) {
    return NextResponse.json({ error: "subjectId and name required" }, { status: 400 });
  }
  const count = await db.chapter.count({ where: { subjectId } });
  const chapter = await db.chapter.create({
    data: { subjectId, name, order: count },
  });
  // seed a couple of lectures + dpps + revision counter for convenience
  for (let i = 1; i <= 4; i++) {
    await db.lecture.create({ data: { chapterId: chapter.id, title: `Lecture ${i}`, order: i } });
  }
  for (let i = 1; i <= 3; i++) {
    await db.dpp.create({ data: { chapterId: chapter.id, title: `DPP ${i}`, order: i } });
  }
  await db.revision.create({ data: { chapterId: chapter.id, count: 0 } });
  return NextResponse.json({ chapter });
}

// PATCH /api/chapters?id=... — rename
export async function PATCH(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") || "";
  const body = await req.json();
  const chapter = await db.chapter.update({
    where: { id },
    data: { name: String(body.name || "Chapter") },
  });
  return NextResponse.json({ chapter });
}

// DELETE /api/chapters?id=...
export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") || "";
  await db.chapter.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
