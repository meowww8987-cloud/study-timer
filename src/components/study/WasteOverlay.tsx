"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Minimize2, Play } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtClock } from "@/lib/api";

/**
 * Non-blocking waste indicator.
 * Instead of a full-screen overlay that blocks all interaction, this shows:
 *  - A pulsing red vignette border around the screen (pointer-events: none)
 *  - A compact floating badge in the corner with a "Back to Study" button
 * The user can continue clicking/working while wasting time — they just see the
 * persistent red warning and can switch back anytime.
 */
export default function WasteOverlay() {
  const running = useStore((s) => s.study.running);
  const mode = useStore((s) => s.study.mode);
  const wasteSeconds = useStore((s) => s.study.wasteSeconds);
  const activeItem = useStore((s) => s.study.activeItem);
  const setMode = useStore((s) => s.setMode);

  const active = running && mode === "waste";

  return (
    <AnimatePresence>
      {active && (
        <>
          {/* non-blocking red vignette border — pointer-events none so user can still click */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="pointer-events-none fixed inset-0 z-[70]"
          >
            {/* pulsing red border frame */}
            <div className="absolute inset-0 anim-danger-vignette" />
            {/* subtle red tint at edges */}
            <div className="absolute inset-0 bg-gradient-to-b from-rose-950/30 via-transparent to-rose-950/30" />
          </motion.div>

          {/* compact corner badge — interactive so user can switch back */}
          <motion.div
            initial={{ x: 120, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 120, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 24 }}
            className="fixed bottom-20 right-4 z-[75] sm:bottom-4"
          >
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-rose-500/60 bg-rose-950/90 p-3 shadow-2xl shadow-rose-500/30 backdrop-blur-xl">
              <div className="flex items-center gap-2">
                <motion.div
                  animate={{ rotate: [0, -8, 8, -8, 0], scale: [1, 1.1, 1] }}
                  transition={{ duration: 1.4, repeat: Infinity }}
                  className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-rose-500 bg-rose-500/20"
                >
                  <AlertTriangle className="h-4 w-4 text-rose-300" />
                </motion.div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-rose-300/80">Wasting</div>
                  <div className="font-mono text-lg font-black tabular-nums text-rose-300 text-glow-danger">
                    {fmtClock(wasteSeconds)}
                  </div>
                </div>
              </div>
              {activeItem && (
                <div className="max-w-[10rem] truncate text-center text-[10px] text-rose-200/60">
                  {activeItem.title}
                </div>
              )}
              <button
                onClick={() => setMode("study")}
                className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-1.5 text-xs font-bold text-emerald-950 shadow-lg transition-transform hover:scale-105"
              >
                <Play className="h-3 w-3 fill-current" /> Back to Study
              </button>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
