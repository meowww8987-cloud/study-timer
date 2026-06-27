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

// POST /api/subjects — create a new subject under the user's exam
export async function POST(req: NextRequest) {
  const body = await req.json();
  const exam = String(body.exam || "");
  const name = String(body.name || "").trim();
  const color = String(body.color || "#34d399");
  const icon = String(body.icon || "atom");
  if (!exam || !name) {
    return NextResponse.json({ error: "exam and name required" }, { status: 400 });
  }
  const count = await db.subject.count({ where: { exam } });
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `subj-${count}`;
  const subject = await db.subject.create({
    data: { exam, name, slug, icon, color, order: count },
  });
  return NextResponse.json({ subject });
}

// PATCH /api/subjects?id=... — rename / recolor
export async function PATCH(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") || "";
  const body = await req.json();
  const data: { name?: string; color?: string; icon?: string } = {};
  if (body.name) data.name = String(body.name);
  if (body.color) data.color = String(body.color);
  if (body.icon) data.icon = String(body.icon);
  const subject = await db.subject.update({ where: { id }, data });
  return NextResponse.json({ subject });
}

// DELETE /api/subjects?id=...
export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") || "";
  await db.subject.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
