// Typed fetch helpers for the study tracker API.
// Uses server API when available, falls back to IndexedDB local storage for offline/Capacitor.

import { shouldUseLocalDB } from "./local-db";
import { localApi } from "./api-local";

export interface Profile {
  id: string;
  exam: string;
  examName: string;
  examDate: string;
}

export interface SubjectMeta {
  id: string;
  exam: string;
  name: string;
  slug: string;
  icon: string;
  color: string;
  order: number;
  chapterCount: number;
  totalLecs: number;
  doneLecs: number;
  totalDpps: number;
  doneDpps: number;
}

export interface ChapterMeta {
  id: string;
  name: string;
  order: number;
  subjectId: string;
  lectures: { id: string; completed: boolean }[];
  dpps: { id: string; status: string }[];
  totalLecs: number;
  doneLecs: number;
  totalDpps: number;
  doneDpps: number;
  revisions: number;
  lastRevisionAt: string | null;
  chapterTests: number;
  todayStudy: number;
  todayWaste: number;
}

export interface ChapterDetail {
  id: string;
  name: string;
  order: number;
  subjectId: string;
  subject: { name: string; color: string; icon: string; exam: string; id: string };
  lectures: { id: string; title: string; order: number; completed: boolean; completedAt: string | null }[];
  dpps: { id: string; title: string; order: number; status: string; doneAt: string | null }[];
  revisions: { id: string; count: number; lastAt: string | null }[];
  tests: {
    id: string;
    type: string;
    title: string;
    score: number | null;
    totalMarks: number | null;
    takenAt: string;
  }[];
  todayStudy: number;
  todayWaste: number;
  timeByKind: Record<string, number>;
  totalTime: number;
}

export interface StudySession {
  id: string;
  subjectId?: string | null;
  subjectName: string | null;
  chapterId?: string | null;
  chapterName: string | null;
  itemKind?: string | null;
  itemId?: string | null;
  startTime: string;
  endTime: string | null;
  duration: number;
  wastedTime: number;
  date: string;
}

export interface Stats {
  profile: Profile | null;
  todayStudy: number;
  todayWaste: number;
  totalStudy: number;
  totalWaste: number;
  days: { date: string; study: number; waste: number }[];
  subjectDistribution: { name: string; value: number }[];
  testCounts: { chapter: number; subject: number; full_syllabus: number };
  sessionCount: number;
}

async function jfetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Request failed (${res.status}): ${text}`);
  }
  return res.json() as Promise<T>;
}

export const _api = {
  getProfile: () => jfetch<{ profile: Profile | null }>("/api/profile"),
  saveProfile: (data: { exam: string; examName: string; examDate: string }) =>
    jfetch<{ profile: Profile }>("/api/profile", { method: "POST", body: JSON.stringify(data) }),
  resetProfile: () => jfetch("/api/profile", { method: "DELETE" }),

  getSubjects: (exam: string) =>
    jfetch<{ subjects: SubjectMeta[] }>(`/api/subjects?exam=${encodeURIComponent(exam)}`),
  getChapters: (subjectId: string) =>
    jfetch<{ chapters: ChapterMeta[] }>(`/api/chapters?subjectId=${encodeURIComponent(subjectId)}`),
  getChapter: (id: string) =>
    jfetch<{ chapter: ChapterDetail }>(`/api/chapter?id=${encodeURIComponent(id)}`),

  logSession: (data: {
    subjectId?: string;
    subjectName?: string;
    chapterId?: string;
    chapterName?: string;
    itemKind?: string;
    itemId?: string;
    startTime: string;
    endTime?: string;
    duration: number;
    wastedTime: number;
  }) => jfetch<{ session: StudySession }>("/api/session", { method: "POST", body: JSON.stringify(data) }),
  getSessions: (days = 7) => jfetch<{ sessions: StudySession[] }>(`/api/session?days=${days}`),

  track: (data: { action: string; id?: string; chapterId?: string; title?: string }) =>
    jfetch("/api/track", { method: "POST", body: JSON.stringify(data) }),

  getTests: (type?: string) =>
    jfetch<{ tests: any[] }>(`/api/tests${type ? `?type=${type}` : ""}`),
  addTest: (data: {
    type: string;
    chapterId?: string;
    subjectId?: string;
    subjectName?: string;
    chapterName?: string;
    title: string;
    score?: number;
    totalMarks?: number;
  }) => jfetch<{ test: any }>("/api/tests", { method: "POST", body: JSON.stringify(data) }),
  deleteTest: (id: string) => jfetch(`/api/tests?id=${id}`, { method: "DELETE" }),

  getStats: () => jfetch<Stats>("/api/stats"),
  getAnalytics: (range: "week" | "month" | "all" = "week") =>
    jfetch<AnalyticsData>(`/api/analytics?range=${range}`),
  getStreak: () => jfetch<StreakData>("/api/streak"),

  // subject CRUD
  addSubject: (data: { exam: string; name: string; color: string; icon: string }) =>
    jfetch<{ subject: any }>("/api/subjects", { method: "POST", body: JSON.stringify(data) }),
  updateSubject: (id: string, data: { name?: string; color?: string; icon?: string }) =>
    jfetch(`/api/subjects?id=${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteSubject: (id: string) => jfetch(`/api/subjects?id=${id}`, { method: "DELETE" }),

  // chapter CRUD
  addChapter: (data: { subjectId: string; name: string }) =>
    jfetch<{ chapter: any }>("/api/chapters", { method: "POST", body: JSON.stringify(data) }),
  updateChapter: (id: string, name: string) =>
    jfetch(`/api/chapters?id=${id}`, { method: "PATCH", body: JSON.stringify({ name }) }),
  deleteChapter: (id: string) => jfetch(`/api/chapters?id=${id}`, { method: "DELETE" }),

  // practice
  createPractice: (data: {
    type: string;
    subjectId?: string;
    subjectName?: string;
    chapterIds: string[];
    chapterNames: string[];
    totalQuestions: number;
    perQuestionTime: number;
    extraTime: number;
  }) => jfetch<{ practice: PracticeSession }>("/api/practice", { method: "POST", body: JSON.stringify(data) }),
  getActivePractice: () => jfetch<{ practice: PracticeSession | null }>("/api/practice/active"),
  getPractice: (id: string) => jfetch<{ practice: PracticeSession }>(`/api/practice/${id}`),
  getPracticeHistory: () => jfetch<{ sessions: PracticeSession[] }>("/api/practice"),
  markPracticeQuestion: (
    id: string,
    data: { questionId: string; status: string; timeTaken: number; extraAdded: number }
  ) => jfetch(`/api/practice/${id}`, { method: "PATCH", body: JSON.stringify({ action: "mark_question", ...data }) }),
  remarkPracticeQuestion: (id: string, questionId: string, remark: string) =>
    jfetch(`/api/practice/${id}`, { method: "PATCH", body: JSON.stringify({ action: "remark", questionId, remark }) }),
  completePractice: (id: string) =>
    jfetch(`/api/practice/${id}`, { method: "PATCH", body: JSON.stringify({ action: "complete" }) }),
  abandonPractice: (id: string) =>
    jfetch(`/api/practice/${id}`, { method: "PATCH", body: JSON.stringify({ action: "abandon" }) }),

  // targets
  getTargets: (exam: string, type?: string) =>
    jfetch<{ targets: any[] }>(`/api/targets?exam=${encodeURIComponent(exam)}${type ? `&type=${type}` : ""}`),
  createTarget: (data: {
    type: string;
    exam: string;
    title?: string;
    expectedTime?: number;
    targetDate?: string;
    items: any[];
  }) => jfetch<{ target: any }>("/api/targets", { method: "POST", body: JSON.stringify(data) }),
  deleteTarget: (id: string) => jfetch(`/api/targets?id=${id}`, { method: "DELETE" }),
  toggleTargetItem: (targetId: string, itemId: string) =>
    jfetch(`/api/targets?id=${targetId}`, { method: "PATCH", body: JSON.stringify({ action: "toggle_item", itemId }) }),
  removeTargetItem: (targetId: string, itemId: string) =>
    jfetch(`/api/targets?id=${targetId}`, { method: "PATCH", body: JSON.stringify({ action: "remove_item", itemId }) }),
  updateTarget: (id: string, data: { title?: string; expectedTime?: number; targetDate?: string | null }) =>
    jfetch(`/api/targets?id=${id}`, { method: "PATCH", body: JSON.stringify({ action: "update_title", ...data }) }),

  // leaderboard
  getLeaderboard: () => jfetch<LeaderboardData>("/api/leaderboard"),

  // export / backup
  exportJson: () => "/api/export",
  exportCsv: () => "/api/export?format=csv",

  // revision scheduler (simplified SM-2 spaced repetition)
  getRevisionSchedule: () =>
    jfetch<{ schedule: RevisionScheduleItem[] }>("/api/revision-scheduler"),
  addRevisionSchedule: (data: {
    chapterId: string;
    chapterName: string;
    subjectName?: string;
    subjectColor?: string;
  }) => jfetch<{ schedule: RevisionScheduleItem }>("/api/revision-scheduler", {
    method: "POST",
    body: JSON.stringify(data),
  }),
  reviewChapter: (chapterId: string, quality: number) =>
    jfetch<{ schedule: RevisionScheduleItem }>("/api/revision-scheduler", {
      method: "PATCH",
      body: JSON.stringify({ chapterId, quality }),
    }),
  removeRevisionSchedule: (chapterId: string) =>
    jfetch(`/api/revision-scheduler?chapterId=${encodeURIComponent(chapterId)}`, {
      method: "DELETE",
    }),
};

// ===== Hybrid API: use local IndexedDB when offline/Capacitor, server API otherwise =====
function hybrid<T extends Record<string, any>>(serverApi: T, localApiObj: any): T {
  return new Proxy(serverApi, {
    get(_target, prop: string) {
      const useLocal = shouldUseLocalDB();
      if (useLocal && prop in localApiObj) {
        return localApiObj[prop];
      }
      return (serverApi as any)[prop];
    },
  }) as T;
}

export const api = hybrid(_api, localApi);

export interface RevisionScheduleItem {
  id: string;
  chapterId: string;
  subjectName: string | null;
  subjectColor: string | null;
  chapterName: string;
  easeFactor: number;
  interval: number;
  repetitions: number;
  lastReviewAt: string | null;
  nextReviewAt: string;
  createdAt: string;
  isDue: boolean;
}

export interface PracticeQuestion {
  id: string;
  practiceId: string;
  order: number;
  status: string; // pending | done | skipped
  timeTaken: number;
  extraAdded: number;
}

export interface PracticeSession {
  id: string;
  type: string;
  subjectId: string | null;
  subjectName: string | null;
  chapterIds: string;
  chapterNames: string;
  totalQuestions: number;
  totalDuration: number;
  perQuestionTime: number;
  extraTime: number;
  status: string;
  startedAt: string;
  endedAt: string | null;
  date: string;
  questions: PracticeQuestion[];
}

export interface StreakDay {
  date: string; // YYYY-MM-DD
  studySeconds: number;
  hasStudied: boolean;
}

export interface StreakData {
  currentStreak: number;
  longestStreak: number;
  days: StreakDay[]; // last 30 days, oldest → newest
  totalStudyDays: number;
  totalSessions: number;
}

export interface AnalyticsData {
  profile: Profile | null;
  range: string;
  days: number;
  dayBuckets: { date: string; study: number; waste: number }[];
  weekBuckets: { week: string; study: number; waste: number }[];
  subjectDistribution: { name: string; study: number; waste: number }[];
  subjectStatus: {
    id: string;
    name: string;
    color: string;
    icon: string;
    chapterCount: number;
    totalLecs: number;
    doneLecs: number;
    totalDpps: number;
    doneDpps: number;
    revisions: number;
  }[];
  chapterStatus: {
    id: string;
    name: string;
    subjectName: string;
    subjectColor: string;
    order: number;
    totalLecs: number;
    doneLecs: number;
    totalDpps: number;
    doneDpps: number;
    revisions: number;
  }[];
  totalStudy: number;
  totalWaste: number;
  sessionCount: number;
  testCounts: { chapter: number; subject: number; full_syllabus: number };
  tests: any[];
  practiceHistory: {
    id: string;
    type: string;
    subjectName: string | null;
    chapterNames: string;
    totalQuestions: number;
    done: number;
    skipped: number;
    accuracy: number;
    totalTime: number;
    perQuestionTime: number;
    startedAt: string;
  }[];
  practiceTotals: {
    sessions: number;
    questions: number;
    done: number;
    skipped: number;
    totalTime: number;
  };
}

export function fmtHMS(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${m}m ${sec}s`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

export function fmtClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function fmtDurationShort(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${s}s`;
}

// --- Leaderboard data types ---
export interface WeeklyRecord {
  weekIndex: number; // 0 = oldest of the 8, 7 = current week
  weekStart: string; // ISO date (Mon)
  weekEnd: string;   // ISO date (Sun)
  label: string;     // e.g. "Aug 4 – Aug 10"
  studySeconds: number;
  wasteSeconds: number;
  testCount: number;
  practiceQuestionCount: number;
  sessionCount: number;
  isCurrent: boolean;
  isBest: boolean;
}

export interface PersonalBests {
  longestSession: {
    duration: number;
    subjectName: string | null;
    chapterName: string | null;
    date: string | null;
  };
  bestDay: {
    date: string;
    studySeconds: number;
  };
  bestEfficiency: {
    efficiency: number; // 0..100
    studySeconds: number;
    wasteSeconds: number;
    date: string | null;
  };
  mostTestsInWeek: {
    count: number;
    weekStart: string;
  };
  mostPracticeInWeek: {
    count: number;
    weekStart: string;
  };
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  icon: string;       // emoji
  color: string;      // hex
  unlocked: boolean;
  progress?: number;  // 0..100 if not unlocked
  metric?: string;    // e.g. "7h / 10h"
}

export interface LeaderboardData {
  weeklyRecords: WeeklyRecord[];
  personalBests: PersonalBests;
  badges: AchievementBadge[];
  progressVsLastWeek: {
    thisWeekSeconds: number;
    lastWeekSeconds: number;
    deltaSeconds: number;
    deltaPercent: number; // signed
    direction: "up" | "down" | "flat";
  } | null;
  totals: {
    totalStudy: number;
    totalWaste: number;
    totalSessions: number;
    totalTests: number;
    totalPracticeQuestions: number;
    streakDays: number;
  };
}
