---
Task ID: 1
Agent: main (Z.ai Code)
Task: Build a 3D, animated, interactive study tracker website (StudyForge) for NEET/JEE aspirants with onboarding (exam → subject → chapter → dashboard), live exam countdown, study session timer with red "waste time" danger mode, lecture/DPP/revision/test trackers, and analytics.

Work Log:
- Defined Prisma schema (Profile, Subject, Chapter, Lecture, Dpp, Revision, Test, StudySession) and pushed to SQLite.
- Created `src/lib/exam-data.ts` with full NCERT syllabus for NEET (Physics/Chemistry/Biology), JEE Main & Advanced (Physics/Chemistry/Maths), Foundation — 337 chapters total.
- Wrote `prisma/seed.ts` to seed subjects, chapters, 8 lecture slots + 5 DPP slots + revision counter per chapter (2696 lectures, 1685 DPPs).
- Built API routes: `/api/profile`, `/api/subjects`, `/api/chapters`, `/api/chapter`, `/api/session`, `/api/track`, `/api/tests`, `/api/stats`.
- Built Zustand store (`src/lib/store.ts`) for screen state machine + persistent study-session timer (study/waste seconds, mode).
- Updated `globals.css` with a deep "command-center" dark palette, 3D utilities (perspective, preserve-3d, glass), and keyframe animations (float, pulse-danger, danger-vignette, grid-pan, shimmer, twinkle).
- Built shared components: StarfieldBackground (canvas), TiltCard (pointer-tilt 3D), AnimatedCounter (rAF), SubjectIcon.
- Built Onboarding (3D exam cards → date picker → launch), SubjectSelect (3D progress cards), ChapterSelect (grid with mini-stats), Dashboard.
- Dashboard: ExamCountdown (live flip-clock, turns red when ≤30 days), StudyTimer (dual productive/waste counters), WasteOverlay (full-screen red pulsing danger mode with "GET BACK TO STUDY"), LectureTracker, DppTracker, RevisionTracker, TestPanel (chapter/subject/full-syllabus), Analytics (7-day bar chart, subject pie, test counts, efficiency), ChapterSummary ring.
- Fixed React 19 lint rule (no synchronous setState in effects) using derived loading flags + async-only setState.
- Fixed AnimatedCounter reliability (replaced framer-motion spring with bulletproof rAF).
- Verified end-to-end with Agent Browser: onboarding → NEET → subjects → Physics → chapter → start study → waste mode (red overlay) → back to study → toggle lecture → log revision → log test (85/100) → stop & save (session persisted) → analytics updated (efficiency 88%) → reload (data persisted). Mobile + desktop responsive. No console/runtime errors.

Stage Summary:
- Production-ready single-page app on `/` (state-driven screens).
- All requested features implemented: daily study time, subject/chapter tracking, waste-time detection with red danger UI, lecture completion, DPP to-do, revision counter, total time, chapter/subject/full-syllabus tests, exam countdown timer.
- Very interactive: 3D tilt cards, canvas starfield, framer-motion transitions, animated counters, live ticking timers, pulsing red danger overlay.
- Database reset to fresh state so the user experiences onboarding first-hand.
