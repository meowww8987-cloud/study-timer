"use client";

import { create } from "zustand";
import type { Profile, SubjectMeta, ChapterMeta } from "./api";

export type Screen = "loading" | "onboarding" | "subjects" | "chapters" | "dashboard";
export type TimerMode = "study" | "waste";

interface StudyState {
  running: boolean;
  mode: TimerMode;
  studySeconds: number;
  wasteSeconds: number;
  sessionStartISO: string | null;
  // chapter/subject the session is locked to
  sessionChapterId: string | null;
  sessionChapterName: string | null;
  sessionSubjectId: string | null;
  sessionSubjectName: string | null;
}

interface StoreState {
  screen: Screen;
  profile: Profile | null;
  selectedSubject: SubjectMeta | null;
  selectedChapter: ChapterMeta | null;
  // refresh tokens to trigger refetch
  subjectRev: number;
  chapterRev: number;
  statsRev: number;

  // study timer
  study: StudyState;

  setScreen: (s: Screen) => void;
  setProfile: (p: Profile | null) => void;
  setSelectedSubject: (s: SubjectMeta | null) => void;
  setSelectedChapter: (c: ChapterMeta | null) => void;
  bumpSubjects: () => void;
  bumpChapters: () => void;
  bumpStats: () => void;

  startSession: (ctx: {
    chapterId: string;
    chapterName: string;
    subjectId: string;
    subjectName: string;
  }) => void;
  toggleMode: () => void;
  setMode: (m: TimerMode) => void;
  tick: () => void;
  stopSession: () => StudyState; // returns snapshot for logging then resets
  resetSession: () => void;
}

export const useStore = create<StoreState>((set, get) => ({
  screen: "loading",
  profile: null,
  selectedSubject: null,
  selectedChapter: null,
  subjectRev: 0,
  chapterRev: 0,
  statsRev: 0,
  study: {
    running: false,
    mode: "study",
    studySeconds: 0,
    wasteSeconds: 0,
    sessionStartISO: null,
    sessionChapterId: null,
    sessionChapterName: null,
    sessionSubjectId: null,
    sessionSubjectName: null,
  },

  setScreen: (s) => set({ screen: s }),
  setProfile: (p) => set({ profile: p }),
  setSelectedSubject: (s) => set({ selectedSubject: s }),
  setSelectedChapter: (c) => set({ selectedChapter: c }),
  bumpSubjects: () => set((st) => ({ subjectRev: st.subjectRev + 1 })),
  bumpChapters: () => set((st) => ({ chapterRev: st.chapterRev + 1 })),
  bumpStats: () => set((st) => ({ statsRev: st.statsRev + 1 })),

  startSession: (ctx) =>
    set((st) => ({
      study: {
        running: true,
        mode: "study",
        studySeconds: 0,
        wasteSeconds: 0,
        sessionStartISO: new Date().toISOString(),
        sessionChapterId: ctx.chapterId,
        sessionChapterName: ctx.chapterName,
        sessionSubjectId: ctx.subjectId,
        sessionSubjectName: ctx.subjectName,
      },
    })),

  toggleMode: () =>
    set((st) => ({
      study: {
        ...st.study,
        mode: st.study.mode === "study" ? "waste" : "study",
      },
    })),

  setMode: (m) => set((st) => ({ study: { ...st.study, mode: m } })),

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

  stopSession: () => {
    const snap = get().study;
    set({
      study: {
        running: false,
        mode: "study",
        studySeconds: 0,
        wasteSeconds: 0,
        sessionStartISO: null,
        sessionChapterId: null,
        sessionChapterName: null,
        sessionSubjectId: null,
        sessionSubjectName: null,
      },
    });
    return snap;
  },

  resetSession: () =>
    set({
      study: {
        running: false,
        mode: "study",
        studySeconds: 0,
        wasteSeconds: 0,
        sessionStartISO: null,
        sessionChapterId: null,
        sessionChapterName: null,
        sessionSubjectId: null,
        sessionSubjectName: null,
      },
    }),
}));
