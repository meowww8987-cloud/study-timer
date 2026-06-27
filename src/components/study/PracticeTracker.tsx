"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Brain, ChevronRight, Clock, History, Play, Target } from "lucide-react";
import { api, fmtDurationShort, type PracticeSession } from "@/lib/api";
import { useStore } from "@/lib/store";
import { toast } from "sonner";
import PracticeConfigDialog from "./PracticeConfigDialog";

export default function PracticeTracker({
  chapter,
  color,
}: {
  chapter: { id: string; name: string; subjectId: string; subject: { name: string } };
  color: string;
}) {
  const [configOpen, setConfigOpen] = useState(false);
  const [history, setHistory] = useState<PracticeSession[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const setScreen = useStore((s) => s.setScreen);

  // fetch all chapters of this subject for the config dialog
  const [allChapters, setAllChapters] = useState<{ id: string; name: string }[]>([]);

  async function openConfig() {
    try {
      const { chapters } = await api.getChapters(chapter.subjectId);
      setAllChapters(chapters);
      setConfigOpen(true);
    } catch {
      toast.error("Could not load chapters");
    }
  }

  async function loadHistory() {
    try {
      const { sessions } = await api.getPracticeHistory();
      setHistory(sessions.slice(0, 5));
      setShowHistory(true);
    } catch {
      toast.error("Could not load history");
    }
  }

  function resumeActive() {
    setScreen("practice");
  }

  return (
    <div className="glass-strong relative flex h-full flex-col overflow-hidden rounded-2xl p-5">
      <div
        className="absolute -right-8 -top-8 h-32 w-32 rounded-full blur-3xl"
        style={{ backgroundColor: "#a78bfa", opacity: 0.18 }}
      />
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-violet-500/40 bg-violet-500/15">
            <Brain className="h-4 w-4 text-violet-300" />
          </div>
          <h3 className="text-sm font-bold uppercase tracking-wider">Practice</h3>
        </div>
        <button
          onClick={loadHistory}
          className="flex items-center gap-1 text-[10px] font-semibold text-muted-foreground transition-colors hover:text-white"
        >
          <History className="h-3 w-3" /> History
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-center py-4">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="mb-4 text-center"
        >
          <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-fuchsia-500 shadow-lg shadow-violet-500/30 anim-float-sm">
            <Target className="h-7 w-7 text-white" />
          </div>
          <div className="text-sm font-bold text-white">Timed Question Practice</div>
          <div className="mt-1 text-xs text-muted-foreground">
            Solve questions against a per-question countdown with sound warnings.
          </div>
        </motion.div>

        <button
          onClick={openConfig}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-5 py-3 text-sm font-bold text-white shadow-lg shadow-violet-500/20 transition-transform hover:scale-[1.02]"
        >
          <Play className="h-4 w-4 fill-current" /> Start Practice
          <ChevronRight className="h-4 w-4" />
        </button>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
          <span><kbd className="rounded bg-white/10 px-1 font-mono">Space</kbd> done</span>
          <span><kbd className="rounded bg-white/10 px-1 font-mono">→</kbd> skip</span>
          <span><kbd className="rounded bg-white/10 px-1 font-mono">↑</kbd> +time</span>
        </div>
      </div>

      {/* history popover */}
      {showHistory && (
        <div className="mt-3 border-t border-white/8 pt-3">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
            Recent sessions
          </div>
          <div className="max-h-32 space-y-1 overflow-y-auto pr-1">
            {history.length === 0 && (
              <div className="py-3 text-center text-[11px] text-muted-foreground">No practice yet.</div>
            )}
            {history.map((p) => {
              const done = p.questions.filter((q) => q.status === "done").length;
              const total = p.totalQuestions;
              const acc = total ? Math.round((done / total) * 100) : 0;
              return (
                <div key={p.id} className="flex items-center gap-2 rounded-lg bg-white/3 px-2 py-1.5 text-[11px]">
                  <Clock className="h-3 w-3 text-violet-400" />
                  <span className="flex-1 truncate">
                    {p.subjectName} · {total}Q
                  </span>
                  <span className="font-mono font-bold text-emerald-400">{acc}%</span>
                  <span className="font-mono text-muted-foreground">{fmtDurationShort(p.questions.reduce((a, q) => a + q.timeTaken, 0))}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <PracticeConfigDialog
        open={configOpen}
        onOpenChange={setConfigOpen}
        chapters={allChapters}
        subjectName={chapter.subject.name}
      />
    </div>
  );
}
