import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

// POST /api/import — import a JSON backup
// body: { profile, subjects, sessions, tests, practices, targets, revisionSchedule }
// This will REPLACE all existing data with the imported data (after wiping).
export async function POST(req: NextRequest) {
  const body = await req.json();

  // wipe existing data (except seeded syllabus — we only wipe user-generated data)
  await db.studySession.deleteMany();
  await db.test.deleteMany();
  await db.practiceQuestion.deleteMany();
  await db.practice.deleteMany();
  await db.targetItem.deleteMany();
  await db.target.deleteMany();
  await db.revisionSchedule.deleteMany();
  await db.profile.deleteMany();

  // restore profile
  if (body.profile) {
    await db.profile.upsert({
      where: { id: "me" },
      create: {
        id: "me",
        exam: body.profile.exam || "NEET",
        examName: body.profile.examName || body.profile.exam,
        examDate: body.profile.examDate ? new Date(body.profile.examDate) : new Date(),
      },
      update: {
        exam: body.profile.exam || "NEET",
        examName: body.profile.examName || body.profile.exam,
        examDate: body.profile.examDate ? new Date(body.profile.examDate) : new Date(),
      },
    });
  }

  // restore study sessions
  if (Array.isArray(body.sessions)) {
    for (const s of body.sessions) {
      try {
        await db.studySession.create({
          data: {
            subjectId: s.subjectId || null,
            subjectName: s.subjectName || null,
            chapterId: s.chapterId || null,
            chapterName: s.chapterName || null,
            itemKind: s.itemKind || null,
            itemId: s.itemId || null,
            startTime: new Date(s.startTime),
            endTime: s.endTime ? new Date(s.endTime) : null,
            duration: s.duration || 0,
            wastedTime: s.wastedTime || 0,
            date: s.date || new Date(s.startTime).toISOString().slice(0, 10),
          },
        });
      } catch (e) { console.error("session import failed", e); }
    }
  }

  // restore tests
  if (Array.isArray(body.tests)) {
    for (const t of body.tests) {
      try {
        await db.test.create({
          data: {
            type: t.type || "chapter",
            chapterId: null, // don't link to chapter (ids may differ)
            subjectName: t.subjectName || null,
            chapterName: t.chapterName || null,
            title: t.title || "Test",
            score: t.score ?? null,
            totalMarks: t.totalMarks ?? null,
            takenAt: t.takenAt ? new Date(t.takenAt) : new Date(),
          },
        });
      } catch (e) { console.error("test import failed", e); }
    }
  }

  // restore practices (without questions for simplicity)
  if (Array.isArray(body.practices)) {
    for (const p of body.practices) {
      try {
        const created = await db.practice.create({
          data: {
            type: p.type || "chapter",
            subjectName: p.subjectName || null,
            subjectsConfig: p.subjectsConfig || "[]",
            chapterIds: p.chapterIds || "",
            chapterNames: p.chapterNames || "",
            totalQuestions: p.totalQuestions || 0,
            totalDuration: p.totalDuration || 0,
            perQuestionTime: p.perQuestionTime || 60,
            extraTime: p.extraTime || 30,
            status: p.status || "completed",
            startedAt: p.startedAt ? new Date(p.startedAt) : new Date(),
            endedAt: p.endedAt ? new Date(p.endedAt) : null,
            date: p.date || new Date(p.startedAt || new Date()).toISOString().slice(0, 10),
          },
        });
        // restore questions
        if (Array.isArray(p.questions)) {
          for (const q of p.questions) {
            try {
              await db.practiceQuestion.create({
                data: {
                  practiceId: created.id,
                  order: q.order || 0,
                  status: q.status || "pending",
                  timeTaken: q.timeTaken || 0,
                  extraAdded: q.extraAdded || 0,
                  subjectName: q.subjectName || null,
                  subjectColor: q.subjectColor || null,
                  chapterName: q.chapterName || null,
                  remark: q.remark || null,
                },
              });
            } catch (e) { console.error("question import failed", e); }
          }
        }
      } catch (e) { console.error("practice import failed", e); }
    }
  }

  return NextResponse.json({ ok: true, imported: { sessions: body.sessions?.length || 0, tests: body.tests?.length || 0, practices: body.practices?.length || 0 } });
}
