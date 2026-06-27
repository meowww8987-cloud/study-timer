import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/practice/active — get the active practice session (or null)
export async function GET() {
  const practice = await db.practice.findFirst({
    where: { status: "active" },
    orderBy: { startedAt: "desc" },
    include: { questions: { orderBy: { order: "asc" } } },
  });
  return NextResponse.json({ practice });
}
