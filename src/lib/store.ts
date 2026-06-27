"use client";

import { create } from "zustand";
import type { Profile, SubjectMeta, ChapterMeta } from "./api";

export type Screen = "loading" | "onboarding" | "subjects" | "chapters" | "dashboard" | "analytics" | "practice" | "practiceDetail" | "tools" | "streak" | "pomodoro" | "revision" | "leaderboard" | "export";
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
  hourglassDismissed: boolean;

  study: StudyState;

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
  dismissHourglass: () => void;

  // session controls (pure state; async save handled by SessionProvider)
  beginItem: (item: ActiveItem) => void;   // resets counters + starts running for item
  setMode: (m: TimerMode) => void;
  toggleMode: () => void;
  tick: () => void;
  resetSession: () => void;                 // clear without saving (used after save)
}

const emptyStudy: StudyState = {
  running: false,
  mode: "study",
  studySeconds: 0,
  wasteSeconds: 0,
  sessionStartISO: null,
  activeItem: null,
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
  hourglassDismissed: false,
  study: { ...emptyStudy },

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
}));
