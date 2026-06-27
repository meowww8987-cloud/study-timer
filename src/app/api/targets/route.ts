import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/targets?exam=NEET&type=today
export async function GET(req: NextRequest) {
  const exam = req.nextUrl.searchParams.get("exam") || "";
  const type = req.nextUrl.searchParams.get("type") || "";
  const where: { exam?: string; type?: string } = {};
  if (exam) where.exam = exam;
  if (type) where.type = type;
  const targets = await db.target.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: { items: true },
  });
  return NextResponse.json({ targets });
}

// POST /api/targets — create a target with items
// body: { type, exam, title?, expectedTime?, targetDate?, items: [...] }
export async function POST(req: NextRequest) {
  const body = await req.json();
  const type = String(body.type || "today");
  const exam = String(body.exam || "");
  const title = String(body.title || "");
  const expectedTime = Number(body.expectedTime || 0);
  const items = Array.isArray(body.items) ? body.items : [];
  const targetDate = body.targetDate ? new Date(body.targetDate) : null;

  const target = await db.target.create({
    data: {
      type,
      exam,
      title,
      expectedTime,
      targetDate,
      items: {
        create: items.map((it: any) => ({
          kind: String(it.kind || "lecture"),
          itemId: it.itemId || null,
          chapterId: it.chapterId || null,
          chapterName: it.chapterName || null,
          subjectId: it.subjectId || null,
          subjectName: it.subjectName || null,
          subjectColor: it.subjectColor || null,
          title: String(it.title || "Item"),
          expectedTime: Number(it.expectedTime || 0),
          completed: false,
        })),
      },
    },
    include: { items: true },
  });
  return NextResponse.json({ target });
}

// DELETE /api/targets?id=...
export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") || "";
  await db.target.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

// PATCH /api/targets?id=...  { action: "toggle_item", itemId } | { action: "remove_item", itemId }
export async function PATCH(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") || "";
  const body = await req.json();
  const action = String(body.action || "");

  if (action === "toggle_item") {
    const item = await db.targetItem.findUnique({ where: { id: String(body.itemId) } });
    if (!item) return NextResponse.json({ error: "not found" }, { status: 404 });
    const completed = !item.completed;
    const updated = await db.targetItem.update({
      where: { id: item.id },
      data: { completed, completedAt: completed ? new Date() : null },
    });
    return NextResponse.json({ item: updated });
  }

  if (action === "remove_item") {
    await db.targetItem.delete({ where: { id: String(body.itemId) } });
    return NextResponse.json({ ok: true });
  }

  if (action === "update_title") {
    const data: { title?: string; expectedTime?: number; targetDate?: Date | null } = {};
    if (body.title !== undefined) data.title = String(body.title);
    if (body.expectedTime !== undefined) data.expectedTime = Number(body.expectedTime);
    if (body.targetDate !== undefined) data.targetDate = body.targetDate ? new Date(body.targetDate) : null;
    const target = await db.target.update({ where: { id }, data });
    return NextResponse.json({ target });
  }

  return NextResponse.json({ error: "unknown action" }, { status: 400 });
}
