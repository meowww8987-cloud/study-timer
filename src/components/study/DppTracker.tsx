"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, ClipboardList, Clock, Plus, Play, Square, Trash2 } from "lucide-react";
import { api, fmtDurationShort, type ChapterDetail } from "@/lib/api";
import { useSession } from "./SessionProvider";
import { useStore } from "@/lib/store";
import { toast } from "sonner";

export default function DppTracker({
  chapter,
  color,
  refetch,
}: {
  chapter: ChapterDetail;
  color: string;
  refetch: () => void;
}) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const { startItem, isActive, stopActive, doneActive } = useSession();
  const highlightItemId = useStore((s) => s.highlightItemId);
  const setHighlightItemId = useStore((s) => s.setHighlightItemId);

  async function toggle(id: string) {
    setBusy(true);
    try {
      await api.track({ action: "toggle_dpp", id });
      refetch();
    } finally {
      setBusy(false);
    }
  }

  async function add() {
    if (!title.trim()) return;
    setBusy(true);
    try {
      await api.track({ action: "add_dpp", chapterId: chapter.id, title: title.trim() });
      setTitle("");
      setAdding(false);
      refetch();
      toast.success("DPP added");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    try {
      await api.track({ action: "delete_dpp", id });
      refetch();
    } finally {
      setBusy(false);
    }
  }

  const done = chapter.dpps.filter((d) => d.status === "done").length;
  const total = chapter.dpps.length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  function startDpp(d: { id: string; title: string }) {
    startItem({
      kind: "dpp",
      id: d.id,
      title: d.title,
      chapterId: chapter.id,
      chapterName: chapter.name,
      subjectId: chapter.subjectId,
      subjectName: chapter.subject.name,
    });
  }

  const dppTime = chapter.timeByKind?.dpp || 0;

  return (
    <div className="glass-strong flex h-full flex-col rounded-2xl p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ backgroundColor: `${color}22`, border: `1px solid ${color}44` }}>
            <ClipboardList className="h-4 w-4" style={{ color }} />
          </div>
          <h3 className="text-sm font-bold uppercase tracking-wider">DPPs</h3>
        </div>
        <div className="flex items-center gap-2 text-xs">
          {dppTime > 0 && (
            <span className="flex items-center gap-1 rounded-full bg-cyan-500/10 px-2 py-0.5 font-mono font-bold text-cyan-400">
              <Clock className="h-2.5 w-2.5" /> {fmtDurationShort(dppTime)}
            </span>
          )}
          <span className="font-mono font-semibold text-muted-foreground">
            {done}/{total} · {pct}%
          </span>
        </div>
      </div>

      <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-white/8">
        <motion.div
          className="h-full rounded-full"
          style={{ background: `linear-gradient(90deg, ${color}, ${color}aa)` }}
          animate={{ width: `${pct}%` }}
        />
      </div>

      <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
        <AnimatePresence initial={false}>
          {chapter.dpps.map((d) => {
            const active = isActive("dpp", d.id);
            const highlighted = highlightItemId === d.id;
            return (
              <motion.div
                key={d.id}
                layout
                initial={highlighted ? { opacity: 0, scale: 0.9 } : { opacity: 0, x: -10 }}
                animate={highlighted
                  ? { opacity: 1, scale: [1, 1.02, 1], boxShadow: ["0 0 0 0 rgba(34,211,238,0)", "0 0 24px 4px rgba(34,211,238,0.5)", "0 0 16px 2px rgba(34,211,238,0.3)"] }
                  : { opacity: 1, x: 0 }}
                transition={highlighted ? { duration: 1.5, repeat: Infinity, repeatType: "reverse" } : {}}
                exit={{ opacity: 0, x: 10 }}
                onAnimationComplete={() => {
                  if (highlighted) setTimeout(() => setHighlightItemId(null), 6000);
                }}
                className={`group rounded-lg border px-3 py-2 transition-colors ${
                  active && highlighted
                    ? "border-cyan-500 bg-cyan-500/20 ring-2 ring-cyan-500 anim-glow"
                    : active
                    ? "border-emerald-500/60 bg-emerald-500/10 ring-1 ring-emerald-500/30"
                    : highlighted
                    ? "border-cyan-500 bg-cyan-500/20 ring-2 ring-cyan-500 anim-glow"
                    : d.status === "done"
                    ? "border-emerald-500/25 bg-emerald-500/8"
                    : "border-white/8 bg-white/3 hover:border-white/15"
                }`}
                ref={(el) => { if (el && highlighted) el.scrollIntoView({ behavior: "smooth", block: "center" }); }}
              >
                <div className="flex items-center gap-2">
                  <button
                    disabled={busy}
                    onClick={() => toggle(d.id)}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all ${
                      d.status === "done" ? "border-emerald-500 bg-emerald-500 text-emerald-950" : "border-white/20 hover:border-white/40"
                    }`}
                  >
                    {d.status === "done" && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                  </button>
                  <span className={`flex-1 truncate text-sm ${d.status === "done" ? "text-muted-foreground line-through" : "font-medium"}`}>
                    {d.title}
                  </span>
                  <button
                    onClick={() => remove(d.id)}
                    className="text-muted-foreground/0 transition-colors group-hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {active ? (
                  <div className="mt-2 flex gap-1.5">
                    <button
                      onClick={() => doneActive()}
                      className="flex flex-1 items-center justify-center gap-1 rounded-md bg-emerald-500 px-2 py-1.5 text-[11px] font-bold text-emerald-950 transition-transform hover:scale-[1.02]"
                    >
                      <Check className="h-3 w-3" strokeWidth={3} /> Done
                    </button>
                    <button
                      onClick={stopActive}
                      className="flex items-center justify-center gap-1 rounded-md border border-white/15 px-2 py-1.5 text-[11px] font-bold text-white transition-colors hover:bg-white/10"
                    >
                      <Square className="h-3 w-3 fill-current" /> Stop
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => startDpp(d)}
                    className="mt-2 flex w-full items-center justify-center gap-1 rounded-md border border-dashed border-white/15 py-1 text-[10px] font-semibold text-muted-foreground transition-colors hover:border-emerald-400/50 hover:text-emerald-300"
                  >
                    <Play className="h-2.5 w-2.5 fill-current" /> Start timing
                  </button>
                )}
              </motion.div>
            );
          })}
        </AnimatePresence>
        {chapter.dpps.length === 0 && (
          <div className="py-6 text-center text-xs text-muted-foreground">No DPPs yet.</div>
        )}
      </div>

      {adding ? (
        <div className="mt-3 flex gap-2">
          <input
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
            placeholder="DPP title"
            className="flex-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm outline-none focus:border-emerald-400/60"
          />
          <button onClick={add} className="rounded-lg bg-emerald-500 px-3 py-2 text-sm font-bold text-emerald-950">
            Add
          </button>
        </div>
      ) : (
        <button
          onClick={() => setAdding(true)}
          className="mt-3 flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-white/15 py-2 text-xs font-semibold text-muted-foreground transition-colors hover:border-white/30 hover:text-white"
        >
          <Plus className="h-3.5 w-3.5" /> Add DPP
        </button>
      )}
    </div>
  );
}
