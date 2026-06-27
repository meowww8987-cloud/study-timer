"use client";

import { create } from "zustand";
import type { Profile, SubjectMeta, ChapterMeta } from "./api";

export type Screen = "loading" | "onboarding" | "subjects" | "chapters" | "dashboard" | "analytics" | "practice" | "practiceDetail" | "tools" | "streak" | "pomodoro" | "revision" | "leaderboard" | "export" | "plan";
export type TimerMode = "study" | "waste";
export type ItemKind = "lecture" | "dpp" | "test" | "revision";

export interface ActiveItem {
  kind: ItemKind;
  id: string;          // lecture/dpp id, or a generated id for revision/test
  title: string;
  chapterId: string;
  chapterName: string;
  subjectId: string;
  subjectName: string;
  // for tests
  testType?: string;
  testTitle?: string;
}

interface StudyState {
  running: boolean;
  mode: TimerMode;
  studySeconds: number;
  wasteSeconds: number;
  sessionStartISO: string | null;
  activeItem: ActiveItem | null;
}

export type PomoPhase = "focus" | "break" | "longBreak" | "idle";

interface PomodoroState {
  active: boolean;          // is the pomodoro widget visible/running
  running: boolean;         // is the timer counting down
  phase: PomoPhase;
  secondsLeft: number;      // seconds remaining in current phase
  focusDuration: number;    // seconds
  breakDuration: number;    // seconds
  longBreakDuration: number;
  longBreakEvery: number;   // after N focus sessions
  completedFocus: number;   // count of focus sessions completed
  expanded: boolean;
}

interface StoreState {
  screen: Screen;
  profile: Profile | null;
  selectedSubject: SubjectMeta | null;
  selectedChapter: ChapterMeta | null;
  subjectRev: number;
  chapterRev: number;
  statsRev: number;
  practiceRev: number;
  targetRev: number;
  activePracticeId: string | null;
  highlightItemId: string | null;
  hourglassDismissed: boolean;

  study: StudyState;
  pomodoro: PomodoroState;

  setScreen: (s: Screen) => void;
  setProfile: (p: Profile | null) => void;
  setSelectedSubject: (s: SubjectMeta | null) => void;
  setSelectedChapter: (c: ChapterMeta | null) => void;
  bumpSubjects: () => void;
  bumpChapters: () => void;
  bumpStats: () => void;
  bumpPractice: () => void;
  bumpTargets: () => void;
  setActivePracticeId: (id: string | null) => void;
  setHighlightItemId: (id: string | null) => void;
  dismissHourglass: () => void;

  // session controls (pure state; async save handled by SessionProvider)
  beginItem: (item: ActiveItem) => void;
  setMode: (m: TimerMode) => void;
  toggleMode: () => void;
  tick: () => void;
  resetSession: () => void;

  // pomodoro controls (global, persists across pages)
  pomoStart: (focusMin: number, breakMin: number) => void;
  pomoPause: () => void;
  pomoResume: () => void;
  pomoSkip: () => void;
  pomoReset: () => void;
  pomoTick: () => void;
  pomoDismiss: () => void;
  pomoExpand: (v: boolean) => void;
}

const emptyStudy: StudyState = {
  running: false,
  mode: "study",
  studySeconds: 0,
  wasteSeconds: 0,
  sessionStartISO: null,
  activeItem: null,
};

const defaultPomo: PomodoroState = {
  active: false,
  running: false,
  phase: "idle",
  secondsLeft: 25 * 60,
  focusDuration: 25 * 60,
  breakDuration: 5 * 60,
  longBreakDuration: 15 * 60,
  longBreakEvery: 4,
  completedFocus: 0,
  expanded: false,
};

export const useStore = create<StoreState>((set, get) => ({
  screen: "loading",
  profile: null,
  selectedSubject: null,
  selectedChapter: null,
  subjectRev: 0,
  chapterRev: 0,
  statsRev: 0,
  practiceRev: 0,
  targetRev: 0,
  activePracticeId: null,
  highlightItemId: null,
  hourglassDismissed: false,
  study: { ...emptyStudy },
  pomodoro: { ...defaultPomo },

  setScreen: (s) => set({ screen: s }),
  setProfile: (p) => set({ profile: p }),
  setSelectedSubject: (s) => set({ selectedSubject: s }),
  setSelectedChapter: (c) => set({ selectedChapter: c }),
  bumpSubjects: () => set((st) => ({ subjectRev: st.subjectRev + 1 })),
  bumpChapters: () => set((st) => ({ chapterRev: st.chapterRev + 1 })),
  bumpStats: () => set((st) => ({ statsRev: st.statsRev + 1 })),
  bumpPractice: () => set((st) => ({ practiceRev: st.practiceRev + 1 })),
  bumpTargets: () => set((st) => ({ targetRev: st.targetRev + 1 })),
  setActivePracticeId: (id) => set({ activePracticeId: id }),
  setHighlightItemId: (id) => set({ highlightItemId: id }),
  dismissHourglass: () => set({ hourglassDismissed: true }),

  beginItem: (item) =>
    set({
      study: {
        running: true,
        mode: "study",
        studySeconds: 0,
        wasteSeconds: 0,
        sessionStartISO: new Date().toISOString(),
        activeItem: item,
      },
    }),

  setMode: (m) => set((st) => ({ study: { ...st.study, mode: m } })),
  toggleMode: () =>
    set((st) => ({
      study: {
        ...st.study,
        mode: st.study.mode === "study" ? "waste" : "study",
      },
    })),

  tick: () =>
    set((st) => {
      if (!st.study.running) return {};
      return {
        study: {
          ...st.study,
          studySeconds:
            st.study.mode === "study" ? st.study.studySeconds + 1 : st.study.studySeconds,
          wasteSeconds:
            st.study.mode === "waste" ? st.study.wasteSeconds + 1 : st.study.wasteSeconds,
        },
      };
    }),

  resetSession: () => set({ study: { ...emptyStudy } }),

  // ===== Pomodoro (global, persists across pages) =====
  pomoStart: (focusMin: number, breakMin: number) =>
    set((st) => ({
      pomodoro: {
        ...st.pomodoro,
        active: true,
        running: true,
        phase: "focus",
        secondsLeft: focusMin * 60,
        focusDuration: focusMin * 60,
        breakDuration: breakMin * 60,
        completedFocus: 0,
        expanded: false,
      },
    })),

  pomoPause: () => set((st) => ({ pomodoro: { ...st.pomodoro, running: false } })),
  pomoResume: () => set((st) => ({ pomodoro: { ...st.pomodoro, running: true } })),

  pomoSkip: () =>
    set((st) => {
      const p = st.pomodoro;
      if (p.phase === "focus") {
        const newCompleted = p.completedFocus + 1;
        const isLong = newCompleted % p.longBreakEvery === 0;
        const nextPhase = isLong ? "longBreak" : "break";
        const nextDuration = isLong ? p.longBreakDuration : p.breakDuration;
        return {
          pomodoro: { ...p, phase: nextPhase, secondsLeft: nextDuration, completedFocus: newCompleted, running: true },
        };
      } else {
        return { pomodoro: { ...p, phase: "focus", secondsLeft: p.focusDuration, running: true } };
      }
    }),

  pomoReset: () =>
    set((st) => ({
      pomodoro: { ...defaultPomo, active: st.pomodoro.active, focusDuration: st.pomodoro.focusDuration, breakDuration: st.pomodoro.breakDuration, longBreakDuration: st.pomodoro.longBreakDuration, longBreakEvery: st.pomodoro.longBreakEvery },
    })),

  pomoTick: () =>
    set((st) => {
      const p = st.pomodoro;
      if (!p.running || !p.active) return {};
      const newSeconds = p.secondsLeft - 1;
      if (newSeconds > 0) {
        return { pomodoro: { ...p, secondsLeft: newSeconds } };
      }
      // phase ended
      if (p.phase === "focus") {
        const newCompleted = p.completedFocus + 1;
        const isLong = newCompleted % p.longBreakEvery === 0;
        const nextPhase = isLong ? "longBreak" : "break";
        const nextDuration = isLong ? p.longBreakDuration : p.breakDuration;
        return {
          pomodoro: { ...p, phase: nextPhase, secondsLeft: nextDuration, completedFocus: newCompleted, running: true },
        };
      } else {
        return { pomodoro: { ...p, phase: "focus", secondsLeft: p.focusDuration, running: true } };
      }
    }),

  pomoDismiss: () => set((st) => ({ pomodoro: { ...defaultPomo } })),
  pomoExpand: (v: boolean) => set((st) => ({ pomodoro: { ...st.pomodoro, expanded: v } })),
}));
