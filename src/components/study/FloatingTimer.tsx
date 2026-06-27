"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, ChevronDown, ChevronUp, Pause, Play, Square } from "lucide-react";
import { useStore } from "@/lib/store";
import { useSession } from "./SessionProvider";
import { fmtClock } from "@/lib/api";
import { SubjectIcon } from "./SubjectIcon";

export default function FloatingTimer() {
  const running = useStore((s) => s.study.running);
  const mode = useStore((s) => s.study.mode);
  const studySeconds = useStore((s) => s.study.studySeconds);
  const wasteSeconds = useStore((s) => s.study.wasteSeconds);
  const activeItem = useStore((s) => s.study.activeItem);
  const { togglePlayWaste, stopActive, doneActive } = useSession();
  const [expanded, setExpanded] = useState(true);

  const wasting = mode === "waste";

  return (
    <AnimatePresence>
      {running && activeItem && (
        <motion.div
          initial={{ y: 120, opacity: 0, scale: 0.9 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 120, opacity: 0, scale: 0.9 }}
          transition={{ type: "spring", stiffness: 260, damping: 24 }}
          className={`fixed bottom-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 overflow-hidden rounded-2xl border shadow-2xl backdrop-blur-xl ${
            wasting
              ? "border-rose-500/60 bg-rose-950/80"
              : "border-emerald-500/40 bg-emerald-950/70"
          }`}
        >
          {/* glow */}
          <div
            className={`pointer-events-none absolute -top-10 left-1/2 h-24 w-40 -translate-x-1/2 rounded-full blur-3xl ${
              wasting ? "bg-rose-500/40" : "bg-emerald-500/30"
            }`}
          />

          <div className="relative flex items-center gap-3 p-3">
            {/* subject icon */}
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${
                wasting ? "border-rose-500/50 bg-rose-500/10" : "border-emerald-500/40 bg-emerald-500/10"
              }`}
            >
              <SubjectIcon name="atom" className={`h-5 w-5 ${wasting ? "text-rose-300" : "text-emerald-300"}`} />
            </div>

            {/* title + clock */}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className={`h-1.5 w-1.5 animate-pulse rounded-full ${
                    wasting ? "bg-rose-400" : "bg-emerald-400"
                  }`}
                />
                <span className="truncate text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {wasting ? "Wasting" : activeItem.kind}
                </span>
              </div>
              <div className="truncate text-xs font-semibold text-white">
                {activeItem.title}
              </div>
            </div>

            <button
              onClick={() => setExpanded((v) => !v)}
              className="text-muted-foreground hover:text-white"
              aria-label={expanded ? "Collapse" : "Expand"}
            >
              {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
            </button>
          </div>

          <AnimatePresence initial={false}>
            {expanded && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="px-3 pb-3">
                  {/* dual counters */}
                  <div className="mb-3 grid grid-cols-2 gap-2">
                    <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2">
                      <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-300/80">
                        Study
                      </div>
                      <div className="font-mono text-lg font-black tabular-nums text-emerald-300">
                        {fmtClock(studySeconds)}
                      </div>
                    </div>
                    <div
                      className={`rounded-lg border px-3 py-2 ${
                        wasting
                          ? "border-rose-500/50 bg-rose-500/15"
                          : "border-white/10 bg-white/5"
                      }`}
                    >
                      <div className="text-[9px] font-bold uppercase tracking-wider text-rose-300/80">
                        Waste
                      </div>
                      <div
                        className={`font-mono text-lg font-black tabular-nums ${
                          wasting ? "text-rose-300" : "text-muted-foreground"
                        }`}
                      >
                        {fmtClock(wasteSeconds)}
                      </div>
                    </div>
                  </div>

                  {/* action buttons */}
                  <div className="flex gap-2">
                    <button
                      onClick={togglePlayWaste}
                      className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-bold transition-transform hover:scale-[1.02] ${
                        wasting
                          ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-emerald-950"
                          : "bg-gradient-to-r from-rose-500 to-red-600 text-white"
                      }`}
                    >
                      {wasting ? (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current" /> Study
                        </>
                      ) : (
                        <>
                          <Pause className="h-3.5 w-3.5 fill-current" /> Waste
                        </>
                      )}
                    </button>
                    <button
                      onClick={stopActive}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-white/15 px-3 py-2.5 text-xs font-bold text-white transition-colors hover:bg-white/10"
                      title="Stop & save (does not mark done)"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" /> Stop
                    </button>
                    <button
                      onClick={() => doneActive()}
                      className="flex items-center justify-center gap-1.5 rounded-lg bg-white px-3 py-2.5 text-xs font-bold text-black transition-transform hover:scale-[1.02]"
                      title="Mark done & save"
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={3} /> Done
                    </button>
                  </div>
                  <div className="mt-2 text-center text-[10px] text-muted-foreground">
                    Press <kbd className="rounded bg-white/10 px-1 font-mono">Ctrl+Space</kbd> to toggle study / waste
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
