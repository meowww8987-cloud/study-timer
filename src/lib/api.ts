// Typed fetch helpers for the study tracker API.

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
}

export interface StudySession {
  id: string;
  subjectName: string | null;
  chapterName: string | null;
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

export const api = {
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
};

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
