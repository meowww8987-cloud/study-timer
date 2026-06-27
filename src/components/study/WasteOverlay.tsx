"use client";

import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Play } from "lucide-react";
import { useStore } from "@/lib/store";
import { fmtClock } from "@/lib/api";

export default function WasteOverlay() {
  const running = useStore((s) => s.study.running);
  const mode = useStore((s) => s.study.mode);
  const wasteSeconds = useStore((s) => s.study.wasteSeconds);
  const setMode = useStore((s) => s.setMode);

  const active = running && mode === "waste";

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-[80] flex flex-col items-center justify-center overflow-hidden"
        >
          {/* red layers */}
          <div className="absolute inset-0 bg-gradient-to-br from-rose-950/90 via-red-950/85 to-rose-950/90 backdrop-blur-sm" />
          <div className="absolute inset-0 anim-danger-vignette" />
          <div className="absolute inset-0 grid-bg anim-grid-pan opacity-30" />

          {/* pulsing rings */}
          <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="absolute left-1/2 top-1/2 h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-rose-500/50"
                animate={{ scale: [1, 2.4], opacity: [0.6, 0] }}
                transition={{ duration: 2, repeat: Infinity, delay: i * 0.66 }}
              />
            ))}
          </div>

          <motion.div
            initial={{ scale: 0.8, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            className="relative z-10 flex flex-col items-center px-6 text-center"
          >
            <motion.div
              animate={{ rotate: [0, -8, 8, -8, 0], scale: [1, 1.1, 1] }}
              transition={{ duration: 1.4, repeat: Infinity }}
              className="mb-6 flex h-24 w-24 items-center justify-center rounded-full border-4 border-rose-500 bg-rose-500/20 shadow-2xl shadow-rose-500/50"
            >
              <AlertTriangle className="h-12 w-12 text-rose-300" />
            </motion.div>

            <h2 className="text-glow-danger text-4xl font-black uppercase tracking-wider text-rose-300 sm:text-6xl">
              Wasting Time
            </h2>
            <p className="mt-3 max-w-md text-balance text-sm text-rose-200/80 sm:text-base">
              Your competition is studying right now. Every minute here is a chapter you won&apos;t
              revise. Get back to work.
            </p>

            <div className="mt-6 rounded-2xl border border-rose-500/40 bg-rose-950/50 px-8 py-4">
              <div className="text-[10px] font-bold uppercase tracking-widest text-rose-300/70">
                Time wasted this session
              </div>
              <div className="font-mono text-5xl font-black tabular-nums text-rose-300 text-glow-danger">
                {fmtClock(wasteSeconds)}
              </div>
            </div>

            <button
              onClick={() => setMode("study")}
              className="mt-8 flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 px-8 py-4 text-lg font-black text-emerald-950 shadow-2xl shadow-emerald-500/40 transition-transform hover:scale-105"
            >
              <Play className="h-5 w-5 fill-current" /> GET BACK TO STUDY
            </button>
            <p className="mt-3 text-xs text-rose-300/60">
              Tap the button to escape the danger zone
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
