import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/chapters?subjectId=...
// Returns chapters with lecture/dpp/revision/test progress + today's study time per chapter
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
