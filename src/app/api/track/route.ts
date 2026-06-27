import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// POST /api/track — update a tracker item
// actions: toggle_lecture, toggle_dpp, add_revision, reset_revision, add_lecture, add_dpp, delete_lecture, delete_dpp
export async function POST(req: NextRequest) {
  const body = await req.json();
  const action = String(body.action || "");

  if (action === "toggle_lecture") {
    const lec = await db.lecture.findUnique({ where: { id: body.id } });
    if (!lec) return NextResponse.json({ error: "not found" }, { status: 404 });
    const completed = !lec.completed;
    const updated = await db.lecture.update({
      where: { id: body.id },
      data: { completed, completedAt: completed ? new Date() : null },
    });
    return NextResponse.json({ lecture: updated });
  }

  if (action === "complete_lecture") {
    const updated = await db.lecture.update({
      where: { id: body.id },
      data: { completed: true, completedAt: new Date() },
    });
    // sync targets
    await db.targetItem.updateMany({
      where: { kind: "lecture", itemId: body.id },
      data: { completed: true, completedAt: new Date() },
    });
    return NextResponse.json({ lecture: updated });
  }

  if (action === "toggle_dpp") {
    const dpp = await db.dpp.findUnique({ where: { id: body.id } });
    if (!dpp) return NextResponse.json({ error: "not found" }, { status: 404 });
    const status = dpp.status === "done" ? "pending" : "done";
    const updated = await db.dpp.update({
      where: { id: body.id },
      data: { status, doneAt: status === "done" ? new Date() : null },
    });
    return NextResponse.json({ dpp: updated });
  }

  if (action === "complete_dpp") {
    const updated = await db.dpp.update({
      where: { id: body.id },
      data: { status: "done", doneAt: new Date() },
    });
    // sync targets
    await db.targetItem.updateMany({
      where: { kind: "dpp", itemId: body.id },
      data: { completed: true, completedAt: new Date() },
    });
    return NextResponse.json({ dpp: updated });
  }

  if (action === "add_revision" || action === "reset_revision") {
    const chapterId = String(body.chapterId);
    let rev = await db.revision.findFirst({ where: { chapterId } });
    if (!rev) {
      rev = await db.revision.create({ data: { chapterId, count: 0 } });
    }
    if (action === "reset_revision") {
      const updated = await db.revision.update({
        where: { id: rev.id },
        data: { count: 0, lastAt: null },
      });
      return NextResponse.json({ revision: updated });
    }
    const updated = await db.revision.update({
      where: { id: rev.id },
      data: { count: { increment: 1 }, lastAt: new Date() },
    });
    return NextResponse.json({ revision: updated });
  }

  if (action === "add_lecture") {
    const chapterId = String(body.chapterId);
    const title = String(body.title || "New Lecture");
    const count = await db.lecture.count({ where: { chapterId } });
    const created = await db.lecture.create({
      data: { chapterId, title, order: count + 1, completed: false },
    });
    return NextResponse.json({ lecture: created });
  }

  if (action === "add_dpp") {
    const chapterId = String(body.chapterId);
    const title = String(body.title || "New DPP");
    const count = await db.dpp.count({ where: { chapterId } });
    const created = await db.dpp.create({
      data: { chapterId, title, order: count + 1, status: "pending" },
    });
    return NextResponse.json({ dpp: created });
  }

  if (action === "delete_lecture") {
    await db.lecture.delete({ where: { id: body.id } });
    return NextResponse.json({ ok: true });
  }

  if (action === "delete_dpp") {
    await db.dpp.delete({ where: { id: body.id } });
    return NextResponse.json({ ok: true });
  }

  if (action === "rename_lecture") {
    const updated = await db.lecture.update({
      where: { id: body.id },
      data: { title: String(body.title || "Lecture") },
    });
    return NextResponse.json({ lecture: updated });
  }

  if (action === "rename_dpp") {
    const updated = await db.dpp.update({
      where: { id: body.id },
      data: { title: String(body.title || "DPP") },
    });
    return NextResponse.json({ dpp: updated });
  }

  return NextResponse.json({ error: "unknown action" }, { status: 400 });
}
