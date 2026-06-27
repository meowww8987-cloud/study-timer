import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

interface SubjectConfig {
  subjectId: string;
  subjectName: string;
  color: string;
  questionCount: number;
  chapterIds: string[];
  chapterNames: string[];
}

// GET /api/practice — list recent practice sessions (history)
export async function GET(req: NextRequest) {
  const sessions = await db.practice.findMany({
    orderBy: { startedAt: "desc" },
    take: 50,
    include: { questions: { orderBy: { order: "asc" } } },
  });
  return NextResponse.json({ sessions });
}

// POST /api/practice — create a new practice session
// body: { type, subjects: [{subjectId, subjectName, color, questionCount, chapterIds[], chapterNames[]}], perQuestionTime, extraTime }
//       OR legacy: { type, subjectId, subjectName, chapterIds[], chapterNames[], totalQuestions, perQuestionTime, extraTime }
export async function POST(req: NextRequest) {
  const body = await req.json();
  const type = String(body.type || "chapter");
  const perQuestionTime = Math.max(5, Number(body.perQuestionTime || 60));
  const extraTime = Math.max(0, Number(body.extraTime || 30));

  // abandon any currently active practice
  await db.practice.updateMany({
    where: { status: "active" },
    data: { status: "abandoned", endedAt: new Date() },
  });

  let subjectsConfig: SubjectConfig[] = [];
  let totalQuestions = 0;

  if (Array.isArray(body.subjects) && body.subjects.length > 0) {
    subjectsConfig = body.subjects as SubjectConfig[];
    totalQuestions = subjectsConfig.reduce((a, s) => a + Math.max(0, s.questionCount), 0);
  } else {
    // legacy single-subject
    subjectsConfig = [
      {
        subjectId: String(body.subjectId || ""),
        subjectName: String(body.subjectName || ""),
        color: String(body.color || "#34d399"),
        questionCount: Number(body.totalQuestions || 10),
        chapterIds: Array.isArray(body.chapterIds) ? body.chapterIds : [],
        chapterNames: Array.isArray(body.chapterNames) ? body.chapterNames : [],
      },
    ];
    totalQuestions = subjectsConfig[0].questionCount;
  }

  if (totalQuestions === 0) {
    return NextResponse.json({ error: "no questions" }, { status: 400 });
  }

  const totalDuration = totalQuestions * perQuestionTime;
  const date = new Date().toISOString().slice(0, 10);
  const firstSub = subjectsConfig[0];

  const practice = await db.practice.create({
    data: {
      type,
      subjectId: firstSub?.subjectId || null,
      subjectName: subjectsConfig.map((s) => s.subjectName).filter(Boolean).join(", ") || null,
      subjectsConfig: JSON.stringify(subjectsConfig),
      chapterIds: subjectsConfig.flatMap((s) => s.chapterIds).join(","),
      chapterNames: subjectsConfig.flatMap((s) => s.chapterNames).join(","),
      totalQuestions,
      totalDuration,
      perQuestionTime,
      extraTime,
      status: "active",
      date,
    },
  });

  // create question slots, distributed across subjects in order
  const questions = [];
  let order = 1;
  for (const sub of subjectsConfig) {
    for (let i = 0; i < sub.questionCount; i++) {
      const q = await db.practiceQuestion.create({
        data: {
          practiceId: practice.id,
          order: order++,
          status: "pending",
          timeTaken: 0,
          extraAdded: 0,
          subjectId: sub.subjectId || null,
          subjectName: sub.subjectName || null,
          subjectColor: sub.color || null,
          chapterName: sub.chapterNames.join(", ") || null,
        },
      });
      questions.push(q);
    }
  }

  return NextResponse.json({ practice: { ...practice, questions } });
}
