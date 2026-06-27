import { getDB, getAll, getByKey, put, del, clearStore, seedLocalDB } from "./local-db";
import { EXAMS } from "./exam-data";
import type { Profile, SubjectMeta, ChapterMeta } from "./api";

function uid(): string {
  return `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

// ===== Profile =====
async function getProfile(): Promise<{ profile: Profile | null }> {
  await seedLocalDB();
  const db = await getDB();
  const profile = await db.get("profile", "me");
  return { profile: profile || null };
}

async function saveProfile(data: { exam: string; examName: string; examDate: string }): Promise<{ profile: Profile }> {
  const profile: Profile = {
    id: "me", exam: data.exam, examName: data.examName, examDate: data.examDate,
  };
  await put("profile", profile);
  return { profile };
}

async function resetProfile(): Promise<any> {
  await del("profile", "me");
  return { ok: true };
}

// ===== Subjects =====
async function getSubjects(exam: string): Promise<{ subjects: SubjectMeta[] }> {
  await seedLocalDB();
  const all = await getAll<any>("subjects");
  const filtered = all.filter((s) => s.exam === exam).sort((a, b) => a.order - b.order);
  const subjects: SubjectMeta[] = [];
  for (const s of filtered) {
    const chapters = await getAll<any>("chapters");
    const myChapters = chapters.filter((c) => c.subjectId === s.id);
    const lecIds = myChapters.map((c) => c.id);
    const allLecs = await getAll<any>("lectures");
    const myLecs = allLecs.filter((l) => lecIds.includes(l.chapterId));
    const allDpps = await getAll<any>("dpps");
    const myDpps = allDpps.filter((d) => lecIds.includes(d.chapterId));
    subjects.push({
      id: s.id, exam: s.exam, name: s.name, slug: s.slug, icon: s.icon, color: s.color, order: s.order,
      chapterCount: myChapters.length,
      totalLecs: myLecs.length, doneLecs: myLecs.filter((l) => l.completed).length,
      totalDpps: myDpps.length, doneDpps: myDpps.filter((d) => d.status === "done").length,
    });
  }
  return { subjects };
}

// ===== Chapters =====
async function getChapters(subjectId: string): Promise<{ chapters: ChapterMeta[] }> {
  const all = await getAll<any>("chapters");
  const filtered = all.filter((c) => c.subjectId === subjectId).sort((a, b) => a.order - b.order);
  const allLecs = await getAll<any>("lectures");
  const allDpps = await getAll<any>("dpps");
  const allRevs = await getAll<any>("revisions");
  const allTests = await getAll<any>("tests");
  const allSessions = await getAll<any>("sessions");
  const today = todayStr();

  const chapters: ChapterMeta[] = filtered.map((c) => {
    const lecs = allLecs.filter((l) => l.chapterId === c.id).sort((a, b) => a.order - b.order);
    const dpps = allDpps.filter((d) => d.chapterId === c.id).sort((a, b) => a.order - b.order);
    const rev = allRevs.find((r) => r.chapterId === c.id);
    const chTests = allTests.filter((t) => t.type === "chapter" && t.chapterId === c.id);
    const todaySess = allSessions.filter((s) => s.chapterId === c.id && s.date === today);
    return {
      id: c.id, name: c.name, order: c.order, subjectId: c.subjectId,
      lectures: lecs.map((l) => ({ id: l.id, completed: l.completed })),
      dpps: dpps.map((d) => ({ id: d.id, status: d.status })),
      totalLecs: lecs.length, doneLecs: lecs.filter((l) => l.completed).length,
      totalDpps: dpps.length, doneDpps: dpps.filter((d) => d.status === "done").length,
      revisions: rev?.count ?? 0, lastRevisionAt: rev?.lastAt ?? null,
      chapterTests: chTests.length,
      todayStudy: todaySess.reduce((a, s) => a + s.duration, 0),
      todayWaste: todaySess.reduce((a, s) => a + s.wastedTime, 0),
    };
  });
  return { chapters };
}

// ===== Chapter detail =====
async function getChapter(id: string): Promise<{ chapter: any }> {
  const c = await getByKey<any>("chapters", id);
  if (!c) throw new Error("not found");
  const subject = await getByKey<any>("subjects", c.subjectId);
  const allLecs = await getAll<any>("lectures");
  const allDpps = await getAll<any>("dpps");
  const allRevs = await getAll<any>("revisions");
  const allTests = await getAll<any>("tests");
  const allSessions = await getAll<any>("sessions");
  const lecs = allLecs.filter((l) => l.chapterId === id).sort((a, b) => a.order - b.order);
  const dpps = allDpps.filter((d) => d.chapterId === id).sort((a, b) => a.order - b.order);
  const rev = allRevs.find((r) => r.chapterId === id);
  const tests = allTests.filter((t) => t.chapterId === id).sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime());
  const today = todayStr();
  const todaySess = allSessions.filter((s) => s.chapterId === id && s.date === today);
  const allChapSess = allSessions.filter((s) => s.chapterId === id);
  const timeByKind: Record<string, number> = {};
  for (const s of allChapSess) {
    const k = s.itemKind || "other";
    timeByKind[k] = (timeByKind[k] || 0) + s.duration;
  }
  return {
    chapter: {
      ...c,
      subject: subject ? { name: subject.name, color: subject.color, icon: subject.icon, exam: subject.exam, id: subject.id } : null,
      lectures: lecs, dpps, revisions: rev ? [rev] : [], tests,
      todayStudy: todaySess.reduce((a, s) => a + s.duration, 0),
      todayWaste: todaySess.reduce((a, s) => a + s.wastedTime, 0),
      timeByKind, totalTime: allChapSess.reduce((a, s) => a + s.duration, 0),
    },
  };
}

// ===== Subject CRUD =====
async function addSubject(data: { exam: string; name: string; color: string; icon: string }): Promise<{ subject: any }> {
  const all = await getAll<any>("subjects");
  const count = all.filter((s) => s.exam === data.exam).length;
  const subject = { id: uid(), exam: data.exam, name: data.name, slug: data.name.toLowerCase(), icon: data.icon, color: data.color, order: count };
  await put("subjects", subject);
  return { subject };
}

async function updateSubject(id: string, data: any): Promise<{ subject: any }> {
  const s = await getByKey<any>("subjects", id);
  if (!s) throw new Error("not found");
  const updated = { ...s, ...data };
  await put("subjects", updated);
  return { subject: updated };
}

async function deleteSubject(id: string): Promise<any> {
  const chapters = await getAll<any>("chapters");
  const myChapters = chapters.filter((c) => c.subjectId === id);
  for (const c of myChapters) {
    await del("chapters", c.id);
    const lecs = await getAll<any>("lectures");
    for (const l of lecs.filter((l) => l.chapterId === c.id)) await del("lectures", l.id);
    const dpps = await getAll<any>("dpps");
    for (const d of dpps.filter((d) => d.chapterId === c.id)) await del("dpps", d.id);
    const revs = await getAll<any>("revisions");
    for (const r of revs.filter((r) => r.chapterId === c.id)) await del("revisions", r.id);
  }
  await del("subjects", id);
  return { ok: true };
}

// ===== Chapter CRUD =====
async function addChapter(data: { subjectId: string; name: string }): Promise<{ chapter: any }> {
  const all = await getAll<any>("chapters");
  const count = all.filter((c) => c.subjectId === data.subjectId).length;
  const chapter = { id: uid(), subjectId: data.subjectId, name: data.name, order: count };
  await put("chapters", chapter);
  for (let i = 1; i <= 4; i++) {
    await put("lectures", { id: uid(), chapterId: chapter.id, title: `Lecture ${i}`, order: i, completed: false, completedAt: null });
  }
  for (let i = 1; i <= 3; i++) {
    await put("dpps", { id: uid(), chapterId: chapter.id, title: `DPP ${i}`, order: i, status: "pending", doneAt: null });
  }
  await put("revisions", { id: uid(), chapterId: chapter.id, count: 0, lastAt: null });
  return { chapter };
}

async function updateChapter(id: string, name: string): Promise<{ chapter: any }> {
  const c = await getByKey<any>("chapters", id);
  if (!c) throw new Error("not found");
  const updated = { ...c, name };
  await put("chapters", updated);
  return { chapter: updated };
}

async function deleteChapter(id: string): Promise<any> {
  await del("chapters", id);
  const lecs = await getAll<any>("lectures");
  for (const l of lecs.filter((l) => l.chapterId === id)) await del("lectures", l.id);
  const dpps = await getAll<any>("dpps");
  for (const d of dpps.filter((d) => d.chapterId === id)) await del("dpps", d.id);
  const revs = await getAll<any>("revisions");
  for (const r of revs.filter((r) => r.chapterId === id)) await del("revisions", r.id);
  return { ok: true };
}

// ===== Track (lectures, dpps, revisions) =====
async function track(data: any): Promise<any> {
  const action = data.action;
  if (action === "toggle_lecture") {
    const lec = await getByKey<any>("lectures", data.id);
    if (!lec) throw new Error("not found");
    const completed = !lec.completed;
    const updated = { ...lec, completed, completedAt: completed ? new Date().toISOString() : null };
    await put("lectures", updated);
    await syncTargetItem("lecture", data.id, completed);
    return { lecture: updated };
  }
  if (action === "complete_lecture") {
    const lec = await getByKey<any>("lectures", data.id);
    if (!lec) throw new Error("not found");
    const updated = { ...lec, completed: true, completedAt: new Date().toISOString() };
    await put("lectures", updated);
    await syncTargetItem("lecture", data.id, true);
    return { lecture: updated };
  }
  if (action === "toggle_dpp") {
    const dpp = await getByKey<any>("dpps", data.id);
    if (!dpp) throw new Error("not found");
    const status = dpp.status === "done" ? "pending" : "done";
    const updated = { ...dpp, status, doneAt: status === "done" ? new Date().toISOString() : null };
    await put("dpps", updated);
    await syncTargetItem("dpp", data.id, status === "done");
    return { dpp: updated };
  }
  if (action === "complete_dpp") {
    const dpp = await getByKey<any>("dpps", data.id);
    if (!dpp) throw new Error("not found");
    const updated = { ...dpp, status: "done", doneAt: new Date().toISOString() };
    await put("dpps", updated);
    await syncTargetItem("dpp", data.id, true);
    return { dpp: updated };
  }
  if (action === "add_revision" || action === "reset_revision") {
    const allRevs = await getAll<any>("revisions");
    let rev = allRevs.find((r) => r.chapterId === data.chapterId);
    if (!rev) { rev = { id: uid(), chapterId: data.chapterId, count: 0, lastAt: null }; }
    if (action === "reset_revision") {
      rev = { ...rev, count: 0, lastAt: null };
    } else {
      rev = { ...rev, count: rev.count + 1, lastAt: new Date().toISOString() };
    }
    await put("revisions", rev);
    return { revision: rev };
  }
  if (action === "add_lecture") {
    const all = await getAll<any>("lectures");
    const count = all.filter((l) => l.chapterId === data.chapterId).length;
    const created = { id: uid(), chapterId: data.chapterId, title: data.title || "New Lecture", order: count + 1, completed: false, completedAt: null };
    await put("lectures", created);
    return { lecture: created };
  }
  if (action === "add_dpp") {
    const all = await getAll<any>("dpps");
    const count = all.filter((d) => d.chapterId === data.chapterId).length;
    const created = { id: uid(), chapterId: data.chapterId, title: data.title || "New DPP", order: count + 1, status: "pending", doneAt: null };
    await put("dpps", created);
    return { dpp: created };
  }
  if (action === "delete_lecture") { await del("lectures", data.id); return { ok: true }; }
  if (action === "delete_dpp") { await del("dpps", data.id); return { ok: true }; }
  if (action === "rename_lecture") {
    const lec = await getByKey<any>("lectures", data.id);
    if (!lec) throw new Error("not found");
    const updated = { ...lec, title: data.title };
    await put("lectures", updated);
    return { lecture: updated };
  }
  if (action === "rename_dpp") {
    const dpp = await getByKey<any>("dpps", data.id);
    if (!dpp) throw new Error("not found");
    const updated = { ...dpp, title: data.title };
    await put("dpps", updated);
    return { dpp: updated };
  }
  throw new Error("unknown action");
}

async function syncTargetItem(kind: string, itemId: string, completed: boolean) {
  const allItems = await getAll<any>("targetItems");
  const matches = allItems.filter((it) => it.kind === kind && it.itemId === itemId);
  for (const it of matches) {
    const updated = { ...it, completed, completedAt: completed ? new Date().toISOString() : null };
    await put("targetItems", updated);
  }
}

// ===== Sessions =====
async function logSession(data: any): Promise<{ session: any }> {
  const session = {
    id: uid(), ...data,
    startTime: data.startTime, endTime: data.endTime || new Date().toISOString(),
    date: data.startTime ? new Date(data.startTime).toISOString().slice(0, 10) : todayStr(),
  };
  await put("sessions", session);
  return { session };
}

async function getSessions(days = 7): Promise<{ sessions: any[] }> {
  const since = new Date();
  since.setDate(since.getDate() - (days - 1));
  const all = await getAll<any>("sessions");
  return { sessions: all.filter((s) => new Date(s.startTime) >= since).sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()) };
}

// ===== Tests =====
async function getTests(type?: string): Promise<{ tests: any[] }> {
  const all = await getAll<any>("tests");
  const filtered = type ? all.filter((t) => t.type === type) : all;
  return { tests: filtered.sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime()) };
}

async function addTest(data: any): Promise<{ test: any }> {
  const test = { id: uid(), ...data, takenAt: data.takenAt || new Date().toISOString() };
  await put("tests", test);
  return { test };
}

async function deleteTest(id: string): Promise<any> { await del("tests", id); return { ok: true }; }

// ===== Stats =====
async function getStats(): Promise<any> {
  const profile = await getByKey<any>("profile", "me");
  const allSessions = await getAll<any>("sessions");
  const today = todayStr();
  const todaySess = allSessions.filter((s) => s.date === today);
  const todayStudy = todaySess.reduce((a, s) => a + s.duration, 0);
  const todayWaste = todaySess.reduce((a, s) => a + s.wastedTime, 0);
  const totalStudy = allSessions.reduce((a, s) => a + s.duration, 0);
  const totalWaste = allSessions.reduce((a, s) => a + s.wastedTime, 0);
  const days: any[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const dayS = allSessions.filter((s) => s.date === key);
    days.push({ date: key, study: dayS.reduce((a, s) => a + s.duration, 0), waste: dayS.reduce((a, s) => a + s.wastedTime, 0) });
  }
  const subjectMap = new Map<string, number>();
  for (const s of allSessions) {
    const key = s.subjectName || "General";
    subjectMap.set(key, (subjectMap.get(key) || 0) + s.duration);
  }
  const subjectDistribution = Array.from(subjectMap.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  const tests = await getAll<any>("tests");
  const testCounts = {
    chapter: tests.filter((t) => t.type === "chapter").length,
    subject: tests.filter((t) => t.type === "subject").length,
    full_syllabus: tests.filter((t) => t.type === "full_syllabus").length,
  };
  return { profile, todayStudy, todayWaste, totalStudy, totalWaste, days, subjectDistribution, testCounts, sessionCount: allSessions.length };
}

// ===== Analytics =====
async function getAnalytics(range: string): Promise<any> {
  const profile = await getByKey<any>("profile", "me");
  const days = range === "month" ? 30 : range === "all" ? 120 : 7;
  const since = new Date(); since.setDate(since.getDate() - (days - 1));
  const allSessions = await getAll<any>("sessions");
  const sessions = allSessions.filter((s) => new Date(s.startTime) >= since);
  const totalStudy = allSessions.reduce((a, s) => a + s.duration, 0);
  const totalWaste = allSessions.reduce((a, s) => a + s.wastedTime, 0);
  const dayBuckets: any[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const dayS = allSessions.filter((s) => s.date === key);
    dayBuckets.push({ date: key, study: dayS.reduce((a, s) => a + s.duration, 0), waste: dayS.reduce((a, s) => a + s.wastedTime, 0) });
  }
  const weekBuckets: any[] = [];
  for (let i = 7; i >= 0; i--) {
    const end = new Date(); end.setDate(end.getDate() - i * 7);
    const start = new Date(end); start.setDate(start.getDate() - 6);
    const ws = allSessions.filter((s) => s.date >= start.toISOString().slice(0, 10) && s.date <= end.toISOString().slice(0, 10));
    weekBuckets.push({ week: start.toLocaleDateString(undefined, { month: "short", day: "numeric" }), study: ws.reduce((a, s) => a + s.duration, 0), waste: ws.reduce((a, s) => a + s.wastedTime, 0) });
  }
  const subjectMap = new Map<string, { study: number; waste: number }>();
  for (const s of allSessions) {
    const key = s.subjectName || "General";
    const cur = subjectMap.get(key) || { study: 0, waste: 0 };
    cur.study += s.duration; cur.waste += s.wastedTime;
    subjectMap.set(key, cur);
  }
  const subjectDistribution = Array.from(subjectMap.entries()).map(([name, v]) => ({ name, ...v }));
  // subject status
  const subjects = profile ? (await getAll<any>("subjects")).filter((s) => s.exam === profile.exam).sort((a, b) => a.order - b.order) : [];
  const subjectStatus: any[] = [];
  const chapterStatus: any[] = [];
  for (const sub of subjects) {
    const chapters = (await getAll<any>("chapters")).filter((c) => c.subjectId === sub.id).sort((a, b) => a.order - b.order);
    let totalLecs = 0, doneLecs = 0, totalDpps = 0, doneDpps = 0, revisions = 0;
    for (const c of chapters) {
      const lecs = (await getAll<any>("lectures")).filter((l) => l.chapterId === c.id);
      const dpps = (await getAll<any>("dpps")).filter((d) => d.chapterId === c.id);
      const rev = (await getAll<any>("revisions")).find((r) => r.chapterId === c.id);
      totalLecs += lecs.length; doneLecs += lecs.filter((l) => l.completed).length;
      totalDpps += dpps.length; doneDpps += dpps.filter((d) => d.status === "done").length;
      revisions += rev?.count ?? 0;
      chapterStatus.push({
        id: c.id, name: c.name, subjectName: sub.name, subjectColor: sub.color, order: c.order,
        totalLecs: lecs.length, doneLecs: lecs.filter((l) => l.completed).length,
        totalDpps: dpps.length, doneDpps: dpps.filter((d) => d.status === "done").length,
        revisions: rev?.count ?? 0,
      });
    }
    subjectStatus.push({ id: sub.id, name: sub.name, color: sub.color, icon: sub.icon, chapterCount: chapters.length, totalLecs, doneLecs, totalDpps, doneDpps, revisions });
  }
  const tests = await getAll<any>("tests");
  const practices = (await getAll<any>("practices")).filter((p) => p.status === "completed").sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime());
  const allPQs = await getAll<any>("practiceQuestions");
  const practiceHistory = practices.map((p) => {
    const qs = allPQs.filter((q) => q.practiceId === p.id);
    const done = qs.filter((q) => q.status === "done").length;
    const skipped = qs.filter((q) => q.status === "skipped").length;
    const totalTime = qs.reduce((a, q) => a + (q.timeTaken || 0), 0);
    return { id: p.id, type: p.type, subjectName: p.subjectName, chapterNames: p.chapterNames, totalQuestions: p.totalQuestions, done, skipped, accuracy: p.totalQuestions ? Math.round((done / p.totalQuestions) * 100) : 0, totalTime, perQuestionTime: p.perQuestionTime, startedAt: p.startedAt };
  });
  const practiceTotals = { sessions: practices.length, questions: practices.reduce((a, p) => a + p.totalQuestions, 0), done: practices.reduce((a, p) => a + allPQs.filter((q) => q.practiceId === p.id && q.status === "done").length, 0), skipped: practices.reduce((a, p) => a + allPQs.filter((q) => q.practiceId === p.id && q.status === "skipped").length, 0), totalTime: practices.reduce((a, p) => a + allPQs.filter((q) => q.practiceId === p.id).reduce((x, q) => x + (q.timeTaken || 0), 0), 0) };
  return {
    profile, range, days: dayBuckets.length, dayBuckets, weekBuckets, subjectDistribution,
    subjectStatus, chapterStatus, totalStudy, totalWaste, sessionCount: allSessions.length,
    testCounts: { chapter: tests.filter((t) => t.type === "chapter").length, subject: tests.filter((t) => t.type === "subject").length, full_syllabus: tests.filter((t) => t.type === "full_syllabus").length },
    tests: tests.sort((a, b) => new Date(b.takenAt).getTime() - new Date(a.takenAt).getTime()).slice(0, 50),
    practiceHistory, practiceTotals,
  };
}

// ===== Practice =====
async function createPractice(data: any): Promise<{ practice: any }> {
  const subjects = data.subjects || [];
  let totalQuestions = 0;
  const subjectsConfig = subjects.map((s: any) => { totalQuestions += Math.max(0, s.questionCount); return s; });
  if (totalQuestions === 0) throw new Error("no questions");
  const totalDuration = totalQuestions * data.perQuestionTime;
  const practiceId = uid();
  const practice = {
    id: practiceId, type: data.type, subjectId: subjects[0]?.subjectId || null,
    subjectName: subjects.map((s: any) => s.subjectName).filter(Boolean).join(", ") || null,
    subjectsConfig: JSON.stringify(subjectsConfig),
    chapterIds: subjects.flatMap((s: any) => s.chapterIds).join(","),
    chapterNames: subjects.flatMap((s: any) => s.chapterNames).join(","),
    totalQuestions, totalDuration, perQuestionTime: data.perQuestionTime, extraTime: data.extraTime,
    status: "active", startedAt: new Date().toISOString(), endedAt: null, date: todayStr(),
  };
  await put("practices", practice);
  const questions: any[] = [];
  let order = 1;
  for (const sub of subjectsConfig) {
    for (let i = 0; i < sub.questionCount; i++) {
      const q = { id: uid(), practiceId, order: order++, status: "pending", timeTaken: 0, extraAdded: 0, subjectId: sub.subjectId || null, subjectName: sub.subjectName || null, subjectColor: sub.color || null, chapterName: sub.chapterNames?.join(", ") || null, remark: null };
      await put("practiceQuestions", q);
      questions.push(q);
    }
  }
  return { practice: { ...practice, questions } };
}

async function getActivePractice(): Promise<{ practice: any | null }> {
  const all = await getAll<any>("practices");
  const active = all.filter((p) => p.status === "active").sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())[0];
  if (!active) return { practice: null };
  const allQs = await getAll<any>("practiceQuestions");
  return { practice: { ...active, questions: allQs.filter((q) => q.practiceId === active.id).sort((a, b) => a.order - b.order) } };
}

async function getPractice(id: string): Promise<{ practice: any }> {
  const p = await getByKey<any>("practices", id);
  if (!p) throw new Error("not found");
  const allQs = await getAll<any>("practiceQuestions");
  return { practice: { ...p, questions: allQs.filter((q) => q.practiceId === id).sort((a, b) => a.order - b.order) } };
}

async function getPracticeHistory(): Promise<{ sessions: any[] }> {
  const all = await getAll<any>("practices");
  const allQs = await getAll<any>("practiceQuestions");
  return { sessions: all.sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime()).map((p) => ({ ...p, questions: allQs.filter((q) => q.practiceId === p.id).sort((a, b) => a.order - b.order) })) };
}

async function markPracticeQuestion(id: string, data: any): Promise<any> {
  const q = await getByKey<any>("practiceQuestions", data.questionId);
  if (!q) throw new Error("not found");
  const updated = { ...q, status: data.status, timeTaken: data.timeTaken, extraAdded: data.extraAdded };
  await put("practiceQuestions", updated);
  return { question: updated };
}

async function remarkPracticeQuestion(id: string, questionId: string, remark: string): Promise<any> {
  const q = await getByKey<any>("practiceQuestions", questionId);
  if (!q) throw new Error("not found");
  const updated = { ...q, remark };
  await put("practiceQuestions", updated);
  return { question: updated };
}

async function completePractice(id: string): Promise<any> {
  const p = await getByKey<any>("practices", id);
  if (!p) throw new Error("not found");
  const updated = { ...p, status: "completed", endedAt: new Date().toISOString() };
  await put("practices", updated);
  return { practice: updated };
}

async function abandonPractice(id: string): Promise<any> {
  const p = await getByKey<any>("practices", id);
  if (!p) throw new Error("not found");
  const updated = { ...p, status: "abandoned", endedAt: new Date().toISOString() };
  await put("practices", updated);
  return { practice: updated };
}

// ===== Targets =====
async function getTargets(exam: string, type?: string): Promise<{ targets: any[] }> {
  const all = await getAll<any>("targets");
  let filtered = all.filter((t) => t.exam === exam);
  if (type) filtered = filtered.filter((t) => t.type === type);
  const allItems = await getAll<any>("targetItems");
  return { targets: filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map((t) => ({ ...t, items: allItems.filter((it) => it.targetId === t.id).sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || "")) })) };
}

async function createTarget(data: any): Promise<{ target: any }> {
  const targetId = uid();
  const target = { id: targetId, type: data.type, exam: data.exam, title: data.title || "", expectedTime: data.expectedTime || 0, targetDate: data.targetDate || null, createdAt: new Date().toISOString() };
  await put("targets", target);
  for (const it of (data.items || [])) {
    const item = { id: uid(), targetId, kind: it.kind, itemId: it.itemId || null, chapterId: it.chapterId || null, chapterName: it.chapterName || null, subjectId: it.subjectId || null, subjectName: it.subjectName || null, subjectColor: it.subjectColor || null, title: it.title || "Item", expectedTime: it.expectedTime || 0, completed: false, completedAt: null, createdAt: new Date().toISOString() };
    await put("targetItems", item);
  }
  return { target: { ...target, items: (data.items || []).map((it: any) => ({ ...it, targetId, id: uid(), completed: false })) } };
}

async function deleteTarget(id: string): Promise<any> {
  await del("targets", id);
  const allItems = await getAll<any>("targetItems");
  for (const it of allItems.filter((i) => i.targetId === id)) await del("targetItems", it.id);
  return { ok: true };
}

async function patchTarget(id: string, data: any): Promise<any> {
  if (data.action === "toggle_item") {
    const item = await getByKey<any>("targetItems", data.itemId);
    if (!item) throw new Error("not found");
    const completed = !item.completed;
    const updated = { ...item, completed, completedAt: completed ? new Date().toISOString() : null };
    await put("targetItems", updated);
    return { item: updated };
  }
  if (data.action === "remove_item") { await del("targetItems", data.itemId); return { ok: true }; }
  if (data.action === "update_title") {
    const t = await getByKey<any>("targets", id);
    if (!t) throw new Error("not found");
    const updated: any = { ...t };
    if (data.title !== undefined) updated.title = data.title;
    if (data.expectedTime !== undefined) updated.expectedTime = data.expectedTime;
    if (data.targetDate !== undefined) updated.targetDate = data.targetDate || null;
    await put("targets", updated);
    return { target: updated };
  }
  throw new Error("unknown action");
}

// ===== Streak =====
async function getStreak(): Promise<any> {
  const all = await getAll<any>("sessions");
  const dayMap = new Map<string, number>();
  for (const s of all) dayMap.set(s.date, (dayMap.get(s.date) || 0) + s.duration);
  const studyDays = [...dayMap.keys()].sort();
  let currentStreak = 0;
  const today = todayStr();
  const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
  const yKey = yesterday.toISOString().slice(0, 10);
  if (dayMap.has(today)) currentStreak = 1;
  else if (dayMap.has(yKey)) currentStreak = 1;
  else currentStreak = 0;
  let checkDate = dayMap.has(today) ? today : yKey;
  while (dayMap.has(checkDate)) {
    const d = new Date(checkDate); d.setDate(d.getDate() - 1);
    const prevKey = d.toISOString().slice(0, 10);
    if (dayMap.has(prevKey)) { currentStreak++; checkDate = prevKey; }
    else break;
  }
  let longestStreak = 0, tempStreak = 0;
  let prevDate: string | null = null;
  for (const day of studyDays) {
    if (prevDate) {
      const d = new Date(prevDate); d.setDate(d.getDate() + 1);
      if (d.toISOString().slice(0, 10) === day) tempStreak++;
      else tempStreak = 1;
    } else tempStreak = 1;
    longestStreak = Math.max(longestStreak, tempStreak);
    prevDate = day;
  }
  const last30: any[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    last30.push({ date: key, studySeconds: dayMap.get(key) || 0, hasStudied: (dayMap.get(key) || 0) > 0 });
  }
  return { currentStreak, longestStreak, totalStudyDays: studyDays.length, totalSessions: all.length, last30 };
}

// ===== Leaderboard =====
async function getLeaderboard(): Promise<any> {
  const sessions = await getAll<any>("sessions");
  const tests = await getAll<any>("tests");
  const practices = (await getAll<any>("practices")).filter((p) => p.status === "completed");
  const allPQs = await getAll<any>("practiceQuestions");
  const lectures = await getAll<any>("lectures");
  const dpps = await getAll<any>("dpps");
  const weeks: any[] = [];
  for (let i = 7; i >= 0; i--) {
    const end = new Date(); end.setDate(end.getDate() - i * 7);
    const start = new Date(end); start.setDate(start.getDate() - 6);
    const ws = sessions.filter((s) => s.date >= start.toISOString().slice(0, 10) && s.date <= end.toISOString().slice(0, 10));
    weeks.push({ weekLabel: `${start.toLocaleDateString(undefined, { month: "short", day: "numeric" })}–${end.toLocaleDateString(undefined, { month: "short", day: "numeric" })}`, study: ws.reduce((a, s) => a + s.duration, 0), waste: ws.reduce((a, s) => a + s.wastedTime, 0), isCurrent: i === 0 });
  }
  const longestSession = sessions.reduce((max, s) => Math.max(max, s.duration), 0);
  const dailyTotals = new Map<string, number>();
  for (const s of sessions) dailyTotals.set(s.date, (dailyTotals.get(s.date) || 0) + s.duration);
  const bestDayTime = Math.max(0, ...dailyTotals.values());
  const totalStudy = sessions.reduce((a, s) => a + s.duration, 0);
  const totalWaste = sessions.reduce((a, s) => a + s.wastedTime, 0);
  const bestEfficiency = totalStudy + totalWaste > 0 ? Math.round((totalStudy / (totalStudy + totalWaste)) * 100) : 0;
  const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7);
  const testsThisWeek = tests.filter((t) => new Date(t.takenAt) >= weekAgo).length;
  const practiceQsThisWeek = practices.filter((p) => new Date(p.startedAt) >= weekAgo).reduce((a, p) => a + allPQs.filter((q) => q.practiceId === p.id && q.status === "done").length, 0);
  const thisWeekStudy = weeks[7]?.study || 0;
  const lastWeekStudy = weeks[6]?.study || 0;
  const weekChange = lastWeekStudy > 0 ? Math.round(((thisWeekStudy - lastWeekStudy) / lastWeekStudy) * 100) : 0;
  const doneLectures = lectures.filter((l) => l.completed).length;
  const doneDpps = dpps.filter((d) => d.status === "done").length;
  const bestWeek = weeks.reduce((max, w) => (w.study > max.study ? w : max), weeks[0]);
  const achievements = [
    { id: "10h", label: "10 Hour Club", icon: "⏱️", unlocked: totalStudy >= 36000, color: "#34d399" },
    { id: "50h", label: "50 Hour Club", icon: "🏆", unlocked: totalStudy >= 180000, color: "#f59e0b" },
    { id: "100lec", label: "100 Lectures Done", icon: "📚", unlocked: doneLectures >= 100, color: "#22d3ee" },
    { id: "50lec", label: "50 Lectures Done", icon: "📖", unlocked: doneLectures >= 50, color: "#34d399" },
    { id: "50dpp", label: "50 DPPs Done", icon: "✏️", unlocked: doneDpps >= 50, color: "#a78bfa" },
    { id: "50test", label: "50 Tests Taken", icon: "🧪", unlocked: tests.length >= 50, color: "#fb7185" },
    { id: "100prac", label: "100 Questions Solved", icon: "🧠", unlocked: practices.reduce((a, p) => a + allPQs.filter((q) => q.practiceId === p.id && q.status === "done").length, 0) >= 100, color: "#84cc16" },
    { id: "7streak", label: "7-Day Streak", icon: "🔥", unlocked: false, color: "#f59e0b" },
  ];
  return { weeks, bestWeek, personalBests: { longestSession, bestDayTime, bestEfficiency, testsThisWeek, practiceQsThisWeek }, weekChange, thisWeekStudy, lastWeekStudy, achievements, totals: { study: totalStudy, waste: totalWaste, sessions: sessions.length, tests: tests.length, practices: practices.length, doneLectures, doneDpps } };
}

// ===== Study Plan =====
async function getStudyPlan(): Promise<any> {
  const { profile } = await getProfile();
  if (!profile) throw new Error("no profile");
  const examDate = new Date(profile.examDate);
  const now = new Date();
  const daysLeft = Math.max(1, Math.ceil((examDate.getTime() - now.getTime()) / 86400000));
  const subjects = (await getAll<any>("subjects")).filter((s) => s.exam === profile.exam).sort((a, b) => a.order - b.order);
  const subjectWork: any[] = [];
  for (const s of subjects) {
    const chapters = (await getAll<any>("chapters")).filter((c) => c.subjectId === s.id);
    const allLecs = (await getAll<any>("lectures")).filter((l) => chapters.some((c) => c.id === l.chapterId));
    const allDpps = (await getAll<any>("dpps")).filter((d) => chapters.some((c) => c.id === d.chapterId));
    const remainingLecs = allLecs.filter((l) => !l.completed).length;
    const remainingDpps = allDpps.filter((d) => d.status !== "done").length;
    subjectWork.push({ subjectId: s.id, subjectName: s.name, color: s.color, icon: s.icon, totalLecs: allLecs.length, doneLecs: allLecs.filter((l) => l.completed).length, totalDpps: allDpps.length, doneDpps: allDpps.filter((d) => d.status === "done").length, remainingLecs, remainingDpps, estTime: remainingLecs * 1800 + remainingDpps * 1200, chapterCount: chapters.length });
  }
  const totalRemainingLecs = subjectWork.reduce((a, s) => a + s.remainingLecs, 0);
  const totalRemainingDpps = subjectWork.reduce((a, s) => a + s.remainingDpps, 0);
  const totalEstTime = subjectWork.reduce((a, s) => a + s.estTime, 0);
  const since = new Date(); since.setDate(since.getDate() - 14);
  const recentSessions = (await getAll<any>("sessions")).filter((s) => new Date(s.startTime) >= since);
  const dayMap = new Map<string, number>();
  for (const s of recentSessions) dayMap.set(s.date, (dayMap.get(s.date) || 0) + s.duration);
  const avgDailySeconds = Math.max(3600, Math.round([...dayMap.values()].reduce((a, b) => a + b, 0) / (dayMap.size || 1)));
  const lecsPerDay = Math.max(1, Math.floor(avgDailySeconds / 1800));
  const dppsPerDay = Math.max(1, Math.floor(avgDailySeconds / 1200));
  const plan: any[] = [];
  // build subject queues with async fetches
  const allChaps = await getAll<any>("chapters");
  const allLecs = await getAll<any>("lectures");
  const allDpps = await getAll<any>("dpps");
  const subjectQueues: any[] = [];
  for (const s of subjects) {
    const chapters = allChaps.filter((c) => c.subjectId === s.id).sort((a, b) => a.order - b.order).map((c) => ({
      id: c.id, name: c.name,
      remainingLecs: allLecs.filter((l) => l.chapterId === c.id && !l.completed).length,
      remainingDpps: allDpps.filter((d) => d.chapterId === c.id && d.status !== "done").length,
    }));
    subjectQueues.push({ subjectId: s.id, subjectName: s.name, color: s.color, chapters, chapterIdx: 0 });
  }
  for (let d = 0; d < Math.min(daysLeft, 90); d++) {
    const date = new Date(); date.setDate(date.getDate() + d);
    const dateStr = date.toISOString().slice(0, 10);
    const dayLabel = date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
    const tasks: any[] = [];
    let dayEstTime = 0, lecsDone = 0, dppsDone = 0;
    let attempts = 0;
    while ((lecsDone < lecsPerDay || dppsDone < dppsPerDay) && attempts < subjectQueues.length * 3) {
      for (const sq of subjectQueues) {
        if (lecsDone >= lecsPerDay && dppsDone >= dppsPerDay) break;
        while (sq.chapterIdx < sq.chapters.length && sq.chapters[sq.chapterIdx].remainingLecs === 0 && sq.chapters[sq.chapterIdx].remainingDpps === 0) sq.chapterIdx++;
        if (sq.chapterIdx >= sq.chapters.length) { attempts++; continue; }
        const ch = sq.chapters[sq.chapterIdx];
        const taskItems: any[] = [];
        if (ch.remainingLecs > 0 && lecsDone < lecsPerDay) { const doLecs = Math.min(ch.remainingLecs, Math.max(1, lecsPerDay - lecsDone)); ch.remainingLecs -= doLecs; lecsDone += doLecs; dayEstTime += doLecs * 1800; taskItems.push({ kind: "Lectures", count: doLecs }); }
        if (ch.remainingDpps > 0 && dppsDone < dppsPerDay) { const doDpps = Math.min(ch.remainingDpps, Math.max(1, dppsPerDay - dppsDone)); ch.remainingDpps -= doDpps; dppsDone += doDpps; dayEstTime += doDpps * 1200; taskItems.push({ kind: "DPPs", count: doDpps }); }
        if (taskItems.length > 0) tasks.push({ subjectName: sq.subjectName, subjectColor: sq.color, chapterName: ch.name, items: taskItems });
        if (ch.remainingLecs === 0 && ch.remainingDpps === 0) sq.chapterIdx++;
      }
      attempts++;
    }
    if (tasks.length === 0 && d > 0) break;
    plan.push({ day: d + 1, date: dateStr, dayLabel, tasks, estTime: dayEstTime });
  }
  const planDays = plan.length;
  const onTrack = planDays <= daysLeft;
  const dailyTarget = Math.round(totalEstTime / daysLeft);
  return { profile, daysLeft, avgDailySeconds, avgDailyLabel: `${Math.floor(avgDailySeconds / 3600)}h ${Math.round((avgDailySeconds % 3600) / 60)}m`, subjectWork, totalRemainingLecs, totalRemainingDpps, totalEstTime, dailyTarget, dailyTargetLabel: `${Math.floor(dailyTarget / 3600)}h ${Math.round((dailyTarget % 3600) / 60)}m`, plan, planDays, onTrack, surplus: daysLeft - planDays };
}

// ===== Export / Import =====
async function exportData(): Promise<any> {
  const profile = await getByKey<any>("profile", "me");
  const subjects = await getAll<any>("subjects");
  const sessions = await getAll<any>("sessions");
  const tests = await getAll<any>("tests");
  const practices = await getAll<any>("practices");
  const targets = await getAll<any>("targets");
  return {
    exportedAt: new Date().toISOString(), profile, subjects, sessions, tests, practices, targets,
    summary: { subjects: subjects.length, sessions: sessions.length, tests: tests.length, practices: practices.length, targets: targets.length },
  };
}

async function importData(data: any): Promise<any> {
  await clearStore("sessions"); await clearStore("tests"); await clearStore("practiceQuestions"); await clearStore("practices"); await clearStore("targetItems"); await clearStore("targets"); await clearStore("revisionSchedule"); await clearStore("profile");
  if (data.profile) await put("profile", { id: "me", ...data.profile });
  if (data.sessions) for (const s of data.sessions) await put("sessions", { id: uid(), ...s });
  if (data.tests) for (const t of data.tests) await put("tests", { id: uid(), ...t });
  return { ok: true, imported: { sessions: data.sessions?.length || 0, tests: data.tests?.length || 0, practices: data.practices?.length || 0 } };
}

async function resetDB(): Promise<any> {
  await clearStore("sessions"); await clearStore("tests"); await clearStore("practiceQuestions"); await clearStore("practices"); await clearStore("targetItems"); await clearStore("targets"); await clearStore("revisionSchedule"); await clearStore("profile");
  const lecs = await getAll<any>("lectures");
  for (const l of lecs) await put("lectures", { ...l, completed: false, completedAt: null });
  const dpps = await getAll<any>("dpps");
  for (const d of dpps) await put("dpps", { ...d, status: "pending", doneAt: null });
  const revs = await getAll<any>("revisions");
  for (const r of revs) await put("revisions", { ...r, count: 0, lastAt: null });
  return { ok: true };
}

// ===== Export the local API object =====
export const localApi = {
  getProfile, saveProfile, resetProfile,
  getSubjects, getChapters, getChapter,
  addSubject, updateSubject, deleteSubject,
  addChapter, updateChapter, deleteChapter,
  track, logSession, getSessions,
  getTests, addTest, deleteTest,
  getStats, getAnalytics,
  createPractice, getActivePractice, getPractice, getPracticeHistory,
  markPracticeQuestion, remarkPracticeQuestion, completePractice, abandonPractice,
  getTargets, createTarget, deleteTarget, patchTarget,
  toggleTargetItem: (targetId: string, itemId: string) => patchTarget(targetId, { action: "toggle_item", itemId }),
  removeTargetItem: (targetId: string, itemId: string) => patchTarget(targetId, { action: "remove_item", itemId }),
  updateTarget: (id: string, data: any) => patchTarget(id, { action: "update_title", ...data }),
  getStreak, getLeaderboard, getStudyPlan,
  exportData, importData, resetDB,
};
