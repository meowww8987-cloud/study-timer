import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// GET /api/export — returns all user data as JSON
// GET /api/export?format=csv — returns study sessions as CSV
export async function GET(req: NextRequest) {
  const format = req.nextUrl.searchParams.get("format");

  const profile = await db.profile.findUnique({ where: { id: "me" } });

  const subjects = await db.subject.findMany({
    include: {
      chapters: {
        include: {
          lectures: true,
          dpps: true,
          revisions: true,
        },
      },
    },
  });

  const sessions = await db.studySession.findMany({ orderBy: { startTime: "desc" } });
  const tests = await db.test.findMany({ orderBy: { takenAt: "desc" } });
  const practices = await db.practice.findMany({
    include: { questions: true },
    orderBy: { startedAt: "desc" },
  });
  const targets = await db.target.findMany({ include: { items: true } });
  const revisionSchedule = await db.revisionSchedule.findMany();

  if (format === "csv") {
    const header = "Date,Subject,Chapter,ItemKind,Duration(s),Wasted(s),StartTime,EndTime\n";
    const rows = sessions.map((s) => {
      return [
        s.date,
        `"${s.subjectName || ""}"`,
        `"${s.chapterName || ""}"`,
        s.itemKind || "",
        s.duration,
        s.wastedTime,
        s.startTime.toISOString(),
        s.endTime?.toISOString() || "",
      ].join(",");
    });
    const csv = header + rows.join("\n");
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="studyforge-sessions-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  const data = {
    exportedAt: new Date().toISOString(),
    profile,
    subjects,
    sessions,
    tests,
    practices,
    targets,
    revisionSchedule,
    summary: {
      subjects: subjects.length,
      chapters: subjects.reduce((a, s) => a + s.chapters.length, 0),
      lectures: subjects.reduce((a, s) => a + s.chapters.reduce((b, c) => b + c.lectures.length, 0), 0),
      dpps: subjects.reduce((a, s) => a + s.chapters.reduce((b, c) => b + c.dpps.length, 0), 0),
      sessions: sessions.length,
      tests: tests.length,
      practices: practices.length,
      targets: targets.length,
    },
  };

  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="studyforge-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
