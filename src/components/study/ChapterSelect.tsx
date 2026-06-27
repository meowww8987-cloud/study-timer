"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  BookText,
  ChevronRight,
  ClipboardList,
  Loader2,
  RefreshCw,
  TestTube2,
} from "lucide-react";
import { api, type ChapterMeta } from "@/lib/api";
import { useStore } from "@/lib/store";
import TiltCard from "./TiltCard";
import TopBar from "./TopBar";

export default function ChapterSelect() {
  const subject = useStore((s) => s.selectedSubject);
  const setScreen = useStore((s) => s.setScreen);
  const setSelectedChapter = useStore((s) => s.setSelectedChapter);
  const chapterRev = useStore((s) => s.chapterRev);

  const [chapters, setChapters] = useState<ChapterMeta[] | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);

  useEffect(() => {
    if (!subject) return;
    let active = true;
    api
      .getChapters(subject.id)
      .then((r) => {
        if (!active) return;
        setChapters(r.chapters);
        setLoadedFor(subject.id);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [subject, chapterRev]);

  const loading = !chapters || (subject != null && loadedFor !== subject.id);

  function open(c: ChapterMeta) {
    setSelectedChapter(c);
    setScreen("dashboard");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar
        onBack={() => setScreen("subjects")}
        crumbs={[
          { label: "Subjects", onClick: () => setScreen("subjects") },
          { label: subject?.name ?? "Subject" },
        ]}
      />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <div
            className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest"
            style={{ color: subject?.color }}
          >
            <BookText className="h-4 w-4" /> {subject?.name} · Chapters
          </div>
          <h1 className="mt-2 text-3xl font-black sm:text-4xl">
            Pick a chapter to <span style={{ color: subject?.color }}>track</span>
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Each chapter has its own lecture list, DPPs, revision counter and tests.
          </p>
        </motion.div>

        {loading ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {(chapters ?? []).map((c, i) => {
              const lecPct = c.totalLecs ? Math.round((c.doneLecs / c.totalLecs) * 100) : 0;
              const dppPct = c.totalDpps ? Math.round((c.doneDpps / c.totalDpps) * 100) : 0;
              const allDone = lecPct === 100 && dppPct === 100;
              return (
                <motion.button
                  key={c.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i * 0.03, 0.4) }}
                  whileHover={{ y: -4 }}
                  onClick={() => open(c)}
                  className="group glass relative flex flex-col gap-3 overflow-hidden rounded-2xl p-5 text-left transition-colors hover:border-white/20"
                >
                  <div
                    className="absolute -right-8 -top-8 h-24 w-24 rounded-full blur-2xl transition-opacity group-hover:opacity-70"
                    style={{
                      backgroundColor: allDone ? "#34d399" : subject?.color,
                      opacity: allDone ? 0.25 : 0.12,
                    }}
                  />
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-mono text-xs text-muted-foreground">
                      Ch {c.order + 1}
                    </span>
                    {allDone && (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        ✓ DONE
                      </span>
                    )}
                  </div>
                  <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug">
                    {c.name}
                  </h3>

                  {/* mini stats */}
                  <div className="grid grid-cols-2 gap-2 text-[11px]">
                    <MiniStat icon={<BookText className="h-3 w-3" />} label="Lec" value={`${c.doneLecs}/${c.totalLecs}`} pct={lecPct} />
                    <MiniStat icon={<ClipboardList className="h-3 w-3" />} label="DPP" value={`${c.doneDpps}/${c.totalDpps}`} pct={dppPct} />
                    <MiniStat icon={<RefreshCw className="h-3 w-3" />} label="Rev" value={`${c.revisions}`} pct={null} />
                    <MiniStat icon={<TestTube2 className="h-3 w-3" />} label="Test" value={`${c.chapterTests}`} pct={null} />
                  </div>

                  {(c.todayStudy > 0 || c.todayWaste > 0) && (
                    <div className="flex items-center gap-2 border-t border-white/5 pt-2 text-[10px]">
                      {c.todayStudy > 0 && (
                        <span className="font-mono text-emerald-400">
                          +{Math.round(c.todayStudy / 60)}m today
                        </span>
                      )}
                      {c.todayWaste > 0 && (
                        <span className="font-mono text-rose-400">
                          −{Math.round(c.todayWaste / 60)}m wasted
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-end pt-1">
                    <ChevronRight
                      className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1"
                      style={{ color: subject?.color }}
                    />
                  </div>
                </motion.button>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

function MiniStat({
  icon,
  label,
  value,
  pct,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  pct: number | null;
}) {
  return (
    <div className="rounded-lg bg-white/5 px-2 py-1.5">
      <div className="flex items-center gap-1 text-muted-foreground">
        {icon}
        <span>{label}</span>
      </div>
      <div className="mt-0.5 flex items-center justify-between">
        <span className="font-mono font-semibold">{value}</span>
        {pct != null && (
          <span className="text-[9px] text-muted-foreground">{pct}%</span>
        )}
      </div>
    </div>
  );
}
