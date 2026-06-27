import { NextResponse } from "next/server";
import { db } from "@/lib/db";

// POST /api/reset-db — wipe ALL user data (profile, sessions, tests, practices, targets, revision schedule)
// Keeps the seeded syllabus (subjects, chapters, lectures, dpps, revisions).
export async function POST() {
  // reset all lectures to incomplete
  await db.lecture.updateMany({ data: { completed: false, completedAt: null } });
  // reset all dpps to pending
  await db.dpp.updateMany({ data: { status: "pending", doneAt: null } });
  // reset all revision counts
  await db.revision.updateMany({ data: { count: 0, lastAt: null } });
  // delete user data
  await db.studySession.deleteMany();
  await db.test.deleteMany();
  await db.practiceQuestion.deleteMany();
  await db.practice.deleteMany();
  await db.targetItem.deleteMany();
  await db.target.deleteMany();
  await db.revisionSchedule.deleteMany();
  await db.profile.deleteMany();

  return NextResponse.json({ ok: true, message: "Database reset. All user data cleared." });
}
