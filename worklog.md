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

---
Task ID: 2
Agent: main (Z.ai Code)
Task: Major modifications — (1) exam countdown as a one-time 3D hourglass widget that dismisses on outside click; (2) per-item play/pause timers (each lecture/DPP/test/revision gets Start + Study/Waste toggle + Stop + Done), single toggle button auto-switches study/waste, Ctrl+Space global shortcut, Done marks complete + saves time, Stop only saves time; (3) main study timer auto-syncs when starting any item and persists as a floating mini-popup that keeps running even when leaving the tracking page (fixed the bug where timer stopped on Back); (4) dedicated analytics page with day/week/month graphs, chapter-wise lecture status, subject status, and all analysis.

Work Log:
- Added `complete_lecture` and `complete_dpp` actions to `/api/track` (set done regardless of current state) so the Done button reliably marks items complete.
- Built new `/api/analytics?range=week|month|all` returning daily buckets, weekly buckets (8 weeks), subject distribution, per-subject status (lec/dpp/rev progress), per-chapter status, totals, and test history — powers the dedicated analytics screen.
- Reworked Zustand store: replaced the single global StudyTimer with a per-item `activeItem` model (kind: lecture/dpp/test/revision + chapter/subject context). Added `beginItem`, `toggleMode`, `tick`, `resetSession`. Added `hourglassDismissed` flag and new `analytics` screen.
- Built `SessionProvider` (React context) that: runs the global 1s tick interval at the app root (so it NEVER stops when navigating between screens), saves the active session to the DB on switch/stop/done via `flushAndSave`, exposes `startItem`/`togglePlayWaste`/`stopActive`/`doneActive`/`isActive` actions, and registers a global Ctrl+Space keydown listener that toggles study⇄waste. This fixes the critical "timer stops on Back" bug — the tick now lives at the root, not inside a screen component.
- Built `FloatingTimer` — a bottom-center mini-popup (glassmorphic, emerald when studying / red when wasting) that renders at app root and persists across ALL screens while a session is running. Shows the active item title, dual study/waste clocks, and Study⇄Waste + Stop + Done buttons + a Ctrl+Space hint. Collapsible.
- Built `HourglassCountdown` — a 3D overlay shown once per app mount (when profile first loads) featuring an animated CSS hourglass with depleting top-bulb sand, a falling stream keyed to seconds, and a growing bottom-bulb sand pile. Turns red when ≤30 days. Dismisses on X button or clicking outside the widget. After dismiss it doesn't reappear until next reload.
- Reworked `LectureTracker` & `DppTracker`: each row now has a "Start timing" button; when active it shows an emerald ring + Done (mark complete + save) + Stop (save only) buttons. Kept the direct checkbox for quick completion.
- Reworked `RevisionTracker`: "Start Revision" begins a timed session; while active shows the live clock + "Log Revision" (Done → increments count + saves) + Stop.
- Reworked `TestPanel`: "Start" begins a timed test session (type-locked while active); "Done & Log" logs the test with optional score/total + saves the session; "Log Test" logs without timing.
- Updated `Dashboard`: removed the old standalone StudyTimer (per-item timers + FloatingTimer replace it), added a "How it works" guide card, a Ctrl+Space hint banner, and a "Full Analytics" button. Kept ChapterSummary ring.
- Updated `TopBar`: removed the always-visible countdown chip (now handled by the one-time hourglass) and added an "Analytics" button reachable from every screen.
- Built `AnalyticsScreen` — dedicated analytics page with: range toggle (Last Week / Last Month / All time), 4 stat tiles (Total Study, Total Wasted, Efficiency %, Tests Taken), daily bar chart (study vs waste), weekly trend line chart, subject time-split pie, subject status table with per-subject lecture/DPP progress bars, a scrollable chapter-wise status table (all chapters with lec/dpp/rev counts + progress bar + done checkmark), and a test history list.
- Removed obsolete `StudyTimer.tsx`, `ExamCountdown.tsx`, `Analytics.tsx`.
- Wired `page.tsx`: wrapped app in `SessionProvider`, rendered `HourglassCountdown` + `FloatingTimer` at root, added `analytics` screen to the AnimatePresence state machine.
- Verified end-to-end with Agent Browser: onboarding → hourglass overlay appears once (364 days, dismissed via X) → subjects → chapter → Start timing on Lecture 1 → floating timer appears & ticks → navigate Back to chapters → timer PERSISTS and KEEPS TICKING (00:01:12 → 00:01:16, +4s across navigation — bug fixed) → Ctrl+Space → red "WASTING TIME" overlay → GET BACK TO STUDY → Done button → toast "Lecture done" + chapter shows "Lec 1/8 13%" + "+2m today −1m wasted" → Analytics screen → Last Month view → all charts + chapter-wise table render with correct data. No console/runtime errors.

Stage Summary:
- Per-item timed study: every lecture/DPP/test/revision has its own Start + (Study⇄Waste toggle) + Stop + Done. Done marks complete AND saves the accumulated time; Stop saves time without marking done.
- Ctrl+Space globally flips between studying and wasting; the whole site turns red via the WasteOverlay when wasting.
- The session timer survives navigation: the global tick runs at the app root and the FloatingTimer popup stays visible and keeps counting on every screen until the user Stops or Dones.
- One-time 3D hourglass countdown overlay on each load, dismissible by clicking outside.
- Dedicated Analytics page (reachable from TopBar + Dashboard) with day/week/month ranges, chapter-wise & subject status tables, daily/weekly charts, and test history.
