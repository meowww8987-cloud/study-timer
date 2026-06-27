"use client";

import { motion } from "framer-motion";
import { Check, Clock, Pause, Play, RotateCcw, RefreshCw, History, Square } from "lucide-react";
import { api, type ChapterDetail } from "@/lib/api";
import { useSession } from "./SessionProvider";
import { useStore } from "@/lib/store";
import { fmtClock, fmtDurationShort } from "@/lib/api";
import { toast } from "sonner";

export default function RevisionTracker({
  chapter,
  color,
  refetch,
}: {
  chapter: ChapterDetail;
  color: string;
  refetch: () => void;
}) {
  const count = chapter.revisions[0]?.count ?? 0;
  const lastAt = chapter.revisions[0]?.lastAt;
  const revTime = chapter.timeByKind?.revision || 0;
  const { startItem, isActive, stopActive, doneActive } = useSession();
  const activeItem = useStore((s) => s.study.activeItem);
  const studySeconds = useStore((s) => s.study.studySeconds);

  const revItemId = `rev:${chapter.id}`;
  const active = isActive("revision", revItemId);

  async function reset() {
    if (!confirm("Reset revision count to 0?")) return;
    await api.track({ action: "reset_revision", chapterId: chapter.id });
    refetch();
  }

  function startRevision() {
    startItem({
      kind: "revision",
      id: revItemId,
      title: `Revision · ${chapter.name}`,
      chapterId: chapter.id,
      chapterName: chapter.name,
      subjectId: chapter.subjectId,
      subjectName: chapter.subject.name,
    });
  }

  return (
    <div className="glass-strong relative flex flex-col items-center overflow-hidden rounded-2xl p-6">
      <div
        className="absolute -right-8 -top-8 h-32 w-32 rounded-full blur-3xl"
        style={{ backgroundColor: color, opacity: 0.18 }}
      />
      <div className="flex w-full items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ backgroundColor: `${color}22`, border: `1px solid ${color}44` }}>
            <RefreshCw className="h-4 w-4" style={{ color }} />
          </div>
          <h3 className="text-sm font-bold uppercase tracking-wider">Revisions</h3>
        </div>
        {count > 0 && (
          <button
            onClick={reset}
            className="text-muted-foreground transition-colors hover:text-rose-400"
            title="Reset count"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {revTime > 0 && (
        <div className="mb-1 flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-400">
          <Clock className="h-2.5 w-2.5" /> {fmtDurationShort(revTime)} total
        </div>
      )}

      <motion.div
        key={count}
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 16 }}
        className="my-4 font-mono text-7xl font-black tabular-nums"
        style={{ color }}
      >
        {count}
      </motion.div>

      {active ? (
        <div className="w-full">
          <div className="mb-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-center">
            <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-300/80">
              Timing this revision
            </div>
            <div className="font-mono text-2xl font-black tabular-nums text-emerald-300">
              {fmtClock(studySeconds)}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => doneActive()}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2.5 text-sm font-bold text-emerald-950 transition-transform hover:scale-[1.02]"
            >
              <Check className="h-4 w-4" strokeWidth={3} /> Log Revision
            </button>
            <button
              onClick={stopActive}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 px-3 py-2.5 text-sm font-bold text-white transition-colors hover:bg-white/10"
              title="Stop & save (do not log revision)"
            >
              <Square className="h-4 w-4 fill-current" /> Stop
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={startRevision}
          className="flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold transition-transform hover:scale-[1.02]"
          style={{ background: `linear-gradient(90deg, ${color}, ${color}cc)`, color: "#0a0e14" }}
        >
          <Play className="h-4 w-4 fill-current" /> Start Revision
        </button>
      )}

      <div className="mt-3 text-center text-xs text-muted-foreground">
        {count === 0
          ? "No revisions yet."
          : `Revised ${count} time${count > 1 ? "s" : ""}.`}
      </div>

      {lastAt && (
        <div className="mt-2 flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 text-[11px] text-muted-foreground">
          <History className="h-3 w-3" />
          Last: {new Date(lastAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
        </div>
      )}
    </div>
  );
}
