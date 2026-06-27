"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BarChart3, BookOpen, Calendar, Clock, Layers } from "lucide-react";
import { api, type ChapterDetail, fmtDurationShort } from "@/lib/api";
import { useStore } from "@/lib/store";
import TopBar from "./TopBar";
import LectureTracker from "./LectureTracker";
import DppTracker from "./DppTracker";
import RevisionTracker from "./RevisionTracker";
import TestPanel from "./TestPanel";

export default function Dashboard() {
  const subject = useStore((s) => s.selectedSubject);
  const chapter = useStore((s) => s.selectedChapter);
  const setScreen = useStore((s) => s.setScreen);
  const chapterRev = useStore((s) => s.chapterRev);
  const bumpStats = useStore((s) => s.bumpStats);

  const [detail, setDetail] = useState<ChapterDetail | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  const refetch = useCallback(() => {
    if (!chapter) return;
    api
      .getChapter(chapter.id)
      .then((r) => {
        setDetail(r.chapter);
        setLoadedFor(chapter.id);
      })
      .catch(console.error);
    bumpStats();
  }, [chapter, bumpStats]);

  useEffect(() => {
    if (!chapter) return;
    let active = true;
    api
      .getChapter(chapter.id)
      .then((r) => {
        if (!active) return;
        setDetail(r.chapter);
        setLoadedFor(chapter.id);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [chapter, chapterRev]);

  const detailLoading = !detail || (chapter != null && loadedFor !== chapter.id);
  const color = subject?.color ?? "#34d399";

  if (!chapter || !subject) return null;

  const lecDone = detail?.lectures.filter((l) => l.completed).length ?? 0;
  const lecTotal = detail?.lectures.length ?? 0;
  const dppDone = detail?.dpps.filter((d) => d.status === "done").length ?? 0;
  const dppTotal = detail?.dpps.length ?? 0;
  const revCount = detail?.revisions[0]?.count ?? 0;
  const testCount = detail?.tests.length ?? 0;

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar
        onBack={() => setScreen("chapters")}
        crumbs={[
          { label: "Subjects", onClick: () => setScreen("subjects") },
          { label: subject.name, onClick: () => setScreen("chapters") },
          { label: chapter.name },
        ]}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-5 px-4 py-6">
        {/* chapter header */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest" style={{ color }}>
              <Layers className="h-3.5 w-3.5" /> {subject.name} · Chapter {chapter.order + 1}
            </div>
            <h1 className="mt-1 text-2xl font-black sm:text-3xl">{chapter.name}</h1>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Calendar className="h-3.5 w-3.5" />
              {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
            </div>
            <button
              onClick={() => setScreen("analytics")}
              className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-300 transition-colors hover:bg-emerald-500/20"
            >
              <BarChart3 className="h-3.5 w-3.5" /> Full Analytics
            </button>
          </div>
        </motion.div>

        {/* hint banner */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-white/8 bg-white/3 px-4 py-2.5 text-xs text-muted-foreground"
        >
          <span className="flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5 text-emerald-400" />
            Press <kbd className="rounded bg-white/10 px-1 font-mono text-[10px] text-white">Ctrl+Space</kbd> to toggle study ⇄ waste
          </span>
          <span className="hidden sm:inline text-muted-foreground/40">·</span>
          <span>Use <span className="font-semibold text-emerald-300">Start</span> on a lecture/DPP/test/revision — the floating timer keeps running even if you leave this page.</span>
        </motion.div>

        {/* top row: revision + summary + mini guide */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {!detailLoading && detail ? (
            <RevisionTracker chapter={detail} color={color} refetch={refetch} />
          ) : (
            <SkeletonCard />
          )}
          {detailLoading ? (
            <SkeletonCard />
          ) : (
            <ChapterSummary
              color={color}
              lecDone={lecDone}
              lecTotal={lecTotal}
              dppDone={dppDone}
              dppTotal={dppTotal}
              revCount={revCount}
              testCount={testCount}
              todayStudy={detail?.todayStudy ?? chapter.todayStudy}
              todayWaste={detail?.todayWaste ?? chapter.todayWaste}
            />
          )}
          <GuideCard />
        </div>

        {/* trackers row */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {!detailLoading && detail ? (
            <LectureTracker chapter={detail} color={color} refetch={refetch} />
          ) : (
            <SkeletonCard />
          )}
          {!detailLoading && detail ? (
            <DppTracker chapter={detail} color={color} refetch={refetch} />
          ) : (
            <SkeletonCard />
          )}
          {!detailLoading && detail ? (
            <TestPanel chapter={detail} subjectName={subject.name} color={color} refetch={refetch} />
          ) : (
            <SkeletonCard />
          )}
        </div>
      </main>

      <footer className="mt-auto border-t border-white/5 bg-background/50 py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 text-center text-xs text-muted-foreground sm:flex-row sm:text-left">
          <div className="flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
            StudyForge — every minute counts.
          </div>
          <div>Track · Lectures · DPPs · Revisions · Tests</div>
        </div>
      </footer>
    </div>
  );
}

function GuideCard() {
  const steps = [
    { n: "1", t: "Start", d: "Hit Start on the lecture/DPP/test/revision you're working on." },
    { n: "2", t: "Toggle", d: "Ctrl+Space (or the floating button) flips between study & waste." },
    { n: "3", t: "Done", d: "Done marks it complete & saves time. Stop just saves the time." },
  ];
  return (
    <div className="glass-strong rounded-2xl p-5">
      <div className="mb-3 flex items-center gap-2">
        <Clock className="h-4 w-4 text-emerald-400" />
        <h3 className="text-sm font-bold uppercase tracking-wider">How it works</h3>
      </div>
      <div className="space-y-3">
        {steps.map((s) => (
          <div key={s.n} className="flex gap-3">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 text-xs font-bold text-emerald-300">
              {s.n}
            </div>
            <div>
              <div className="text-sm font-semibold text-white">{s.t}</div>
              <div className="text-xs text-muted-foreground">{s.d}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ChapterSummary({
  color,
  lecDone,
  lecTotal,
  dppDone,
  dppTotal,
  revCount,
  testCount,
  todayStudy,
  todayWaste,
}: {
  color: string;
  lecDone: number;
  lecTotal: number;
  dppDone: number;
  dppTotal: number;
  revCount: number;
  testCount: number;
  todayStudy: number;
  todayWaste: number;
}) {
  const lecPct = lecTotal ? Math.round((lecDone / lecTotal) * 100) : 0;
  const dppPct = dppTotal ? Math.round((dppDone / dppTotal) * 100) : 0;
  const overall = Math.round((lecPct + dppPct) / 2);

  return (
    <div className="glass-strong relative flex flex-col overflow-hidden rounded-2xl p-5">
      <div className="absolute -right-8 -top-8 h-28 w-28 rounded-full blur-3xl" style={{ backgroundColor: color, opacity: 0.16 }} />
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Chapter Status</h3>
        <span className="font-mono text-2xl font-black" style={{ color }}>
          {overall}%
        </span>
      </div>

      <div className="mb-4 flex items-center justify-center">
        <div className="relative h-24 w-24">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
            <motion.circle
              cx="50"
              cy="50"
              r="42"
              fill="none"
              stroke={color}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 42}
              initial={{ strokeDashoffset: 2 * Math.PI * 42 }}
              animate={{ strokeDashoffset: 2 * Math.PI * 42 * (1 - overall / 100) }}
              transition={{ duration: 1, ease: "easeOut" }}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-xs font-bold text-muted-foreground">done</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 text-center">
        <Mini value={`${lecDone}/${lecTotal}`} label="Lectures" color="#34d399" />
        <Mini value={`${dppDone}/${dppTotal}`} label="DPPs" color="#22d3ee" />
        <Mini value={`${revCount}`} label="Revisions" color="#f59e0b" />
        <Mini value={`${testCount}`} label="Tests" color="#a78bfa" />
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-3 text-xs">
        <span className="flex items-center gap-1 text-emerald-400">
          <Clock className="h-3 w-3" /> {fmtDurationShort(todayStudy)} today
        </span>
        {todayWaste > 0 && (
          <span className="flex items-center gap-1 text-rose-400">
            <Clock className="h-3 w-3" /> {fmtDurationShort(todayWaste)} wasted
          </span>
        )}
      </div>
    </div>
  );
}

function Mini({ value, label, color }: { value: string; label: string; color: string }) {
  return (
    <div className="rounded-lg bg-white/5 px-2 py-2">
      <div className="font-mono text-lg font-black" style={{ color }}>
        {value}
      </div>
      <div className="text-[10px] text-muted-foreground">{label}</div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="glass-strong flex h-full min-h-[260px] animate-pulse flex-col rounded-2xl p-5">
      <div className="mb-4 h-4 w-24 rounded bg-white/8" />
      <div className="space-y-2">
        <div className="h-8 rounded bg-white/6" />
        <div className="h-8 rounded bg-white/6" />
        <div className="h-8 rounded bg-white/6" />
        <div className="h-8 rounded bg-white/6" />
      </div>
    </div>
  );
}
