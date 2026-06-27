import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/profile — returns the local user profile (or null)
export async function GET() {
  const profile = await db.profile.findUnique({ where: { id: "me" } });
  return NextResponse.json({ profile });
}

// POST /api/profile — create or update onboarding profile
export async function POST(req: NextRequest) {
  const body = await req.json();
  const exam = String(body.exam || "");
  const examName = String(body.examName || exam);
  const examDate = body.examDate ? new Date(body.examDate) : new Date();

  if (!exam) {
    return NextResponse.json({ error: "exam required" }, { status: 400 });
  }

  const profile = await db.profile.upsert({
    where: { id: "me" },
    update: { exam, examName, examDate },
    create: { id: "me", exam, examName, examDate },
  });

  return NextResponse.json({ profile });
}

// DELETE /api/profile — reset (start over)
export async function DELETE() {
  await db.profile.deleteMany();
  return NextResponse.json({ ok: true });
}
