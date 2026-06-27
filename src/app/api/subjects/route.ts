import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/subjects?exam=NEET
export async function GET(req: NextRequest) {
  const exam = req.nextUrl.searchParams.get("exam") || "";
  const where: { exam?: string } = {};
  if (exam) where.exam = exam;

  const subjects = await db.subject.findMany({
    where,
    orderBy: { order: "asc" },
  });

  // attach progress meta per subject
  const subjectsWithProgress = await Promise.all(
    subjects.map(async (s) => {
      const chapters = await db.chapter.findMany({
        where: { subjectId: s.id },
        include: {
          lectures: { select: { completed: true } },
          dpps: { select: { status: true } },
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
      return {
        id: s.id,
        exam: s.exam,
        name: s.name,
        slug: s.slug,
        icon: s.icon,
        color: s.color,
        order: s.order,
        chapterCount: chapters.length,
        totalLecs,
        doneLecs,
        totalDpps,
        doneDpps,
      };
    })
  );

  return NextResponse.json({ subjects: subjectsWithProgress });
}
