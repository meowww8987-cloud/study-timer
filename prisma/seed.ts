// Seed script: populates subjects, chapters, lectures, dpps, revisions for all exams.
// Run with: bun run prisma/seed.ts
import { PrismaClient } from "@prisma/client";
import {
  EXAMS,
  LECTURES_PER_CHAPTER,
  DPPS_PER_CHAPTER,
} from "../src/lib/exam-data";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding study tracker syllabus...");

  // Wipe existing seeded data (keep Profile + StudySession + Test history? we clear all for clean seed)
  await prisma.studySession.deleteMany();
  await prisma.test.deleteMany();
  await prisma.lecture.deleteMany();
  await prisma.dpp.deleteMany();
  await prisma.revision.deleteMany();
  await prisma.chapter.deleteMany();
  await prisma.subject.deleteMany();

  let subjectOrder = 0;
  let chapterCount = 0;
  let lecCount = 0;
  let dppCount = 0;

  for (const exam of EXAMS) {
    subjectOrder = 0;
    for (const s of exam.subjects) {
      const subject = await prisma.subject.create({
        data: {
          exam: exam.key,
          name: s.name,
          slug: s.slug,
          icon: s.icon,
          color: s.color,
          order: subjectOrder++,
        },
      });

      let chOrder = 0;
      for (const chName of s.chapters) {
        const chapter = await prisma.chapter.create({
          data: {
            subjectId: subject.id,
            name: chName,
            order: chOrder++,
          },
        });
        chapterCount++;

        // Lectures
        for (let i = 1; i <= LECTURES_PER_CHAPTER; i++) {
          await prisma.lecture.create({
            data: {
              chapterId: chapter.id,
              title: `Lecture ${i}`,
              order: i,
              completed: false,
            },
          });
          lecCount++;
        }

        // DPPs
        for (let i = 1; i <= DPPS_PER_CHAPTER; i++) {
          await prisma.dpp.create({
            data: {
              chapterId: chapter.id,
              title: `DPP ${i}`,
              order: i,
              status: "pending",
            },
          });
          dppCount++;
        }

        // Revision counter
        await prisma.revision.create({
          data: { chapterId: chapter.id, count: 0 },
        });
      }
    }
    console.log(
      `  ✓ ${exam.key}: ${exam.subjects.length} subjects, ${exam.subjects.reduce(
        (a, s) => a + s.chapters.length,
        0
      )} chapters`
    );
  }

  console.log(
    `🌱 Done. Subjects seeded across all exams. Total chapters: ${chapterCount}, lectures: ${lecCount}, dpps: ${dppCount}`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
