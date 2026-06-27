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

---
Task ID: 3
Agent: main (Z.ai Code)
Task: Major upgrades — (1) reorganize dashboard (Lec→DPP→Revision→Practice order; move Chapter Status + How-to-use into a collapsible side drawer, with Status having priority); (2) full CRUD for subjects (add/edit/delete with color+icon picker) and chapters (add/rename/delete with auto-seeded lectures+DPPs+revision); (3) new Practice feature — interactive config popup (questions, type: single/combined/subject/full-syllabus, per-question time, extra time), immersive 3D practice page with per-question countdown ring, keyboard shortcuts (Space=done, →=skip, ←=previous, ↑=extra time), fullscreen mode, Web Audio warning sounds (question timeout, practice timeout, done, skip, extra-time, complete), auto-skip on timeout, completion modal with stats; (4) practice analytics in the Analytics page.

Work Log:
- Added Practice + PracticeQuestion models to Prisma schema, pushed to DB, regenerated client.
- Added `complete_lecture`, `complete_dpp`, `rename_lecture`, `rename_dpp` actions to `/api/track`.
- Extended `/api/subjects` with POST (add), PATCH (edit), DELETE. Extended `/api/chapters` with POST (add + auto-seed 4 lectures, 3 DPPs, 1 revision), PATCH (rename), DELETE.
- Built practice API: `/api/practice` (POST create, GET history), `/api/practice/active` (GET active session), `/api/practice/[id]` (GET, PATCH mark_question/complete/abandon).
- Extended `/api/analytics` with practiceHistory + practiceTotals (sessions, questions, done, skipped, totalTime).
- Built `src/lib/sound.ts` — Web Audio API sound generator (no files): soundDone, soundSkip, soundQuestionWarning (5s beep), soundQuestionTimeout (triple beep), soundPracticeWarning (30s rising alarm), soundComplete (triumphant chime), soundExtraTime. unlockAudio() called on user gesture.
- Reworked Dashboard: tracker order now Lectures → DPPs → Revisions → Practice (2×2 grid). Chapter Status + How-to-use moved into a right-side slide-in drawer (toggled by "Status" button), with Chapter Status shown first (priority). Added "How it works" guide with 4 steps including Practice.
- Built PracticeTracker card — shows a "Start Practice" button that opens the config dialog; includes a recent-history popover.
- Built PracticeConfigDialog — type selection (Single Chapter / Combined 2-3 / Full Subject / Full Syllabus), chapter multi-select, numeric steppers for questions / sec-per-question / extra-sec, total time summary, keyboard shortcut legend, launches PracticeScreen.
- Built PracticeScreen — immersive 3D page: big question number with 3D flip transition, SVG countdown ring per question (turns red at ≤5s), total practice timer (turns red at ≤30s), accuracy display, progress strip (emerald=done, rose=skipped, violet=current), 4 action buttons (Done/Skip/Previous/+ExtraTime) with keyboard shortcut labels, fullscreen toggle, quit/abandon. Keyboard: Space=done+next, →=skip+next, ←=previous, ↑=add extra time. Auto-skips on question timeout, auto-completes on practice timeout. Completion modal with solved/skipped/accuracy stats + links to Analytics or Dashboard.
- Added practice CRUD to store (practiceRev, bumpPractice) and "practice" screen to page.tsx state machine.
- Added Subject CRUD UI: "Add Subject" button → dialog with name input, color picker (6 colors), icon picker (4 icons). Edit (pencil) and delete (trash) buttons appear on hover over subject cards. Delete confirms with warning about cascading deletion.
- Added Chapter CRUD UI: "Add Chapter" button → dialog with name input. New chapters auto-seeded with 4 lectures + 3 DPPs + revision counter. Rename (pencil) and delete (trash) on hover.
- Added Practice Analytics section to AnalyticsScreen: 4 stat tiles (Sessions, Questions, Solved, Avg Accuracy) + scrollable history list (subject, questions, done/skip, accuracy, total time).
- Fixed React 19 lint rules: converted warnedQuestion/warnedPractice to refs (don't need re-render), deferred timeout-triggered handleAction/finishPractice via queueMicrotask to avoid synchronous setState in effects.
- Verified end-to-end with Agent Browser: onboarding → dismiss hourglass → Physics → chapter → dashboard shows Lec/DPP/Rev/Practice order + Status button → open Status drawer (Chapter Status + How to use) → Start Practice → config (3Q, 10s, 15s extra) → Launch → Practice screen with countdown ring ticking → Space to mark done → auto-advance → completion → Analytics page shows Practice Analytics (1 session, 3Q, 33% accuracy). Subject CRUD: Add Subject "Test Subject" → appears in grid. Chapter CRUD: Add Chapter "Test Chapter" → appears with auto-seeded 4 lec + 3 DPP. No console errors, lint clean.

Stage Summary:
- Dashboard reorganized: Lec→DPP→Revision→Practice order; Chapter Status + How-to-use in collapsible right drawer (Status has priority).
- Full CRUD: subjects (add/edit/delete with color+icon) and chapters (add/rename/delete with auto-seeded content).
- Practice feature: config popup → immersive 3D practice page with per-question countdown, keyboard shortcuts (Space/←/→/↑), fullscreen, Web Audio warning sounds, auto-skip/complete, completion stats.
- Practice analytics integrated into the dedicated Analytics page.

---
Task ID: 4
Agent: main (Z.ai Code)
Task: Major practice + tracker upgrades — (1) replace "Full Syllabus" with "Multiple Subject" option (choose subjects + chapters + per-subject question count + drag reorder + color-coded questions); (2) fix practice history + add practice detail analysis page (per-question time, skipped/marked/done, per-subject breakdown, accuracy, avg, remarks); (3) practice end: don't auto-exit — show timeout screen with detail link; (4) add total-time-per-kind to each tracker card (lecture/DPP/revision/test); (5) waste mode: non-blocking (user can still work — corner badge instead of full-screen overlay); (6) targets panel on subject page (today/week/next) with expected time, start-from-panel, sync completion with tracker; (7) practice time added to study time.

Work Log:
- Schema: added Practice.subjectsConfig (JSON), PracticeQuestion.subjectId/subjectName/subjectColor/chapterName/remark + "marked" status, StudySession.itemKind/itemId, Target + TargetItem models. Pushed DB.
- Practice API: rewrote POST to accept `subjects[]` array (multi-subject), distributes questions per subject in order with color. Added remark PATCH action. Added practice time logging as a StudySession (itemKind="practice") on completion so it counts in study time.
- Targets API: full CRUD (GET/POST/PATCH/DELETE) with toggle_item, remove_item, update_title actions.
- Track API: complete_lecture/complete_dpp now sync TargetItems (mark completed automatically — "complete sync").
- Chapter API: returns timeByKind (total seconds per lecture/dpp/revision/test/practice) + totalTime.
- PracticeConfigDialog: replaced "Full Syllabus" with "Multi Subject" — subject slot rows with dropdown (pick subject), per-slot question count, ↑↓ reorder buttons, chapter multi-select, color-coded preview. Supports chapter/combined/subject/multi_subject types.
- PracticeScreen: questions color-coded by subject (badge + ring + number color), subject badge shows current subject+chapter, progress strip colored per subject, added "Later" (M key) mark-for-later action, 5-button grid (Done/Skip/Later/Prev/+ExtraTime), finish modal does NOT auto-exit — shows "Time's Up!" or "Complete" with "View Detailed Analysis" + Analytics + Dashboard buttons.
- PracticeDetail: dedicated page with summary header (accuracy, solved/skipped/marked/total/avg), per-subject breakdown (done/skipped/marked/time/accuracy with mini stacked bar), question-by-question list (subject-colored number, status icon+label, time bar, extra-time badge, clickable "+ Add remark" inline editor).
- PracticeTracker: history now clickable → opens PracticeDetail page.
- AnalyticsScreen: practice history rows clickable → PracticeDetail.
- WasteOverlay: rewritten to be NON-BLOCKING — pointer-events-none red vignette border + corner badge with waste timer + "Back to Study" button. User can continue clicking/working while wasting time.
- LectureTracker/DppTracker/RevisionTracker/TestPanel: each header now shows total time spent on that kind (e.g. "10s" for lectures) using chapter.timeByKind.
- TargetsPanel: side panel on SubjectSelect with Today/This Week/Next tabs, add dialog (select lectures/DPPs + total expected time), items list with checkbox/start/remove, "Start now" button navigates to dashboard + auto-starts the item timer. Completion syncs from tracker (marking a lecture done in the dashboard auto-marks the target item done).
- Store: added practiceRev, targetRev, activePracticeId, bumpTargets, setActivePracticeId, "practiceDetail" screen.
- page.tsx: wired PracticeDetail screen.
- Fixed React 19 lint rules (async-only setState in effects, ref updates in effects).
- Verified end-to-end with Agent Browser: multi-subject practice (2 Physics + 1 Chemistry + 1 Biology) → color-coded questions → Space to solve → completion modal (not auto-exit) → "View Detailed Analysis" → PracticeDetail page with per-subject breakdown + question-by-question. Targets: add 2 lectures to Today → "Start now" → dashboard + auto-timer → Done → back to subjects → target shows 1/2 done (sync works). Waste mode: Ctrl+Space → red corner badge (non-blocking) → can still click lectures → "Back to Study". Lint clean, no console errors.

Stage Summary:
- Multi-subject practice with color-coded questions, drag-reorder, per-subject question counts.
- Practice detail analysis page (per-question, per-subject, remarks) accessible from history + analytics.
- Practice no longer auto-exits — shows timeout/complete modal with detail link.
- Total time per tracker block (lecture/DPP/revision/test) shown in each card.
- Waste mode is non-blocking — user can work while wasting time (corner badge + red border, no full-screen overlay).
- Targets panel (today/week/next) with expected time, start-from-panel, and complete sync with the tracker.
- Practice time counts as study time in analytics.
