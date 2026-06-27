import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/revision-scheduler
// Returns all RevisionSchedule items for the user's exam (filtered via the
// chapter → subject → exam chain), sorted by nextReviewAt ascending (most
// urgent first). Each item is enriched with an `isDue` boolean.
export async function GET() {
  const profile = await db.profile.findUnique({ where: { id: "me" } });
  const exam = profile?.exam || "";

  // Collect chapter IDs that belong to the user's exam.
  let allowedChapterIds: string[] | null = null;
  if (exam) {
    const subjects = await db.subject.findMany({
      where: { exam },
      select: { id: true },
    });
    const subjectIds = subjects.map((s) => s.id);
    const chapters = await db.chapter.findMany({
      where: { subjectId: { in: subjectIds } },
      select: { id: true },
    });
    allowedChapterIds = chapters.map((c) => c.id);
  }

  const schedules = await db.revisionSchedule.findMany({
    where: allowedChapterIds ? { chapterId: { in: allowedChapterIds } } : undefined,
    orderBy: { nextReviewAt: "asc" },
  });

  const now = new Date();
  const enriched = schedules.map((s) => ({
    ...s,
    isDue: new Date(s.nextReviewAt).getTime() <= now.getTime(),
  }));

  return NextResponse.json({ schedule: enriched });
}

// POST /api/revision-scheduler
// Body: { chapterId, chapterName, subjectName?, subjectColor? }
// Creates or resets a schedule item for a chapter using SM-2 defaults.
export async function POST(req: NextRequest) {
  const body = await req.json();
  const chapterId = String(body.chapterId || "");
  const chapterName = String(body.chapterName || "");
  if (!chapterId || !chapterName) {
    return NextResponse.json(
      { error: "chapterId and chapterName required" },
      { status: 400 },
    );
  }
  const subjectName = body.subjectName ? String(body.subjectName) : null;
  const subjectColor = body.subjectColor ? String(body.subjectColor) : null;

  // Fresh SM-2 defaults. nextReviewAt = now (immediately due).
  const now = new Date();
  const schedule = await db.revisionSchedule.upsert({
    where: { chapterId },
    create: {
      chapterId,
      chapterName,
      subjectName,
      subjectColor,
      easeFactor: 2.5,
      interval: 1,
      repetitions: 0,
      lastReviewAt: null,
      nextReviewAt: now,
    },
    update: {
      chapterName,
      subjectName,
      subjectColor,
    },
  });

  return NextResponse.json({
    schedule: { ...schedule, isDue: new Date(schedule.nextReviewAt).getTime() <= now.getTime() },
  });
}

// PATCH /api/revision-scheduler
// Body: { chapterId, quality }   quality 0-5 (0=forgot, 3=hard, 4=good, 5=easy)
// Applies the simplified SM-2 algorithm.
export async function PATCH(req: NextRequest) {
  const body = await req.json();
  const chapterId = String(body.chapterId || "");
  const quality = Math.max(0, Math.min(5, Number(body.quality ?? 0)));

  if (!chapterId) {
    return NextResponse.json({ error: "chapterId required" }, { status: 400 });
  }

  const existing = await db.revisionSchedule.findUnique({ where: { chapterId } });
  if (!existing) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  // --- Simplified SM-2 ---
  let easeFactor = existing.easeFactor;
  let repetitions = existing.repetitions;
  let interval = existing.interval;

  if (quality < 3) {
    // Lapse: start over.
    repetitions = 0;
    interval = 1;
  } else {
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = 6;
    } else {
      interval = Math.max(1, Math.round(interval * easeFactor));
    }
    repetitions += 1;
  }

  // Update ease factor (only meaningful when quality is recorded).
  const q = quality;
  easeFactor = Math.max(
    1.3,
    easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)),
  );

  const now = new Date();
  const nextReviewAt = new Date(now.getTime() + interval * 24 * 60 * 60 * 1000);

  const updated = await db.revisionSchedule.update({
    where: { chapterId },
    data: {
      easeFactor,
      interval,
      repetitions,
      lastReviewAt: now,
      nextReviewAt,
    },
  });

  return NextResponse.json({
    schedule: { ...updated, isDue: new Date(updated.nextReviewAt).getTime() <= now.getTime() },
  });
}

// DELETE /api/revision-scheduler?chapterId=...
export async function DELETE(req: NextRequest) {
  const chapterId = req.nextUrl.searchParams.get("chapterId") || "";
  if (!chapterId) {
    return NextResponse.json({ error: "chapterId required" }, { status: 400 });
  }
  await db.revisionSchedule.deleteMany({ where: { chapterId } });
  return NextResponse.json({ ok: true });
}
