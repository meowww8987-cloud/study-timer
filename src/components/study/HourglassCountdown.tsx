"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlarmClock, Flame, X } from "lucide-react";
import { useStore } from "@/lib/store";

function diff(target: number) {
  const now = Date.now();
  let d = Math.max(0, target - now);
  const days = Math.floor(d / 86400000);
  d -= days * 86400000;
  const hours = Math.floor(d / 3600000);
  d -= hours * 3600000;
  const mins = Math.floor(d / 60000);
  d -= mins * 60000;
  const secs = Math.floor(d / 1000);
  return { days, hours, mins, secs };
}

export default function HourglassCountdown() {
  const profile = useStore((s) => s.profile);
  const dismissed = useStore((s) => s.hourglassDismissed);
  const dismiss = useStore((s) => s.dismissHourglass);
  const [t, setT] = useState(() =>
    profile ? diff(new Date(profile.examDate).getTime()) : { days: 0, hours: 0, mins: 0, secs: 0 }
  );
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (profile && !dismissed) {
      const id = setTimeout(() => setVisible(true), 350);
      return () => clearTimeout(id);
    }
  }, [profile, dismissed]);

  useEffect(() => {
    if (!profile) return;
    const target = new Date(profile.examDate).getTime();
    setT(diff(target));
    const id = setInterval(() => setT(diff(target)), 1000);
    return () => clearInterval(id);
  }, [profile]);

  const close = () => {
    setVisible(false);
    setTimeout(dismiss, 200);
  };

  const target = profile ? new Date(profile.examDate).getTime() : 0;
  const urgent = t.days <= 30;
  const totalDays = Math.max(1, Math.ceil((target - Date.now()) / 86400000));
  // sand flow: top bulb fraction remaining = days/totalDays (clamped)
  const topFrac = Math.min(1, Math.max(0, t.days / Math.max(totalDays, 1)));

  return (
    <AnimatePresence>
      {visible && profile && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={close}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ scale: 0.7, rotateX: -25, y: 30, opacity: 0 }}
            animate={{ scale: 1, rotateX: 0, y: 0, opacity: 1 }}
            exit={{ scale: 0.8, opacity: 0, y: 20 }}
            transition={{ type: "spring", stiffness: 200, damping: 18 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md perspective-2000"
            style={{ transformStyle: "preserve-3d" }}
          >
            <div
              className={`relative overflow-hidden rounded-3xl border p-8 text-center backdrop-blur-2xl ${
                urgent
                  ? "border-rose-500/50 bg-gradient-to-b from-rose-950/90 to-red-950/90"
                  : "border-emerald-500/40 bg-gradient-to-b from-emerald-950/90 to-teal-950/90"
              }`}
            >
              <button
                onClick={close}
                className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-muted-foreground transition-colors hover:bg-white/10 hover:text-white"
                aria-label="Dismiss"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="mb-2 flex items-center justify-center gap-2">
                <AlarmClock className={`h-5 w-5 ${urgent ? "text-rose-400" : "text-emerald-400"}`} />
                <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  Time until {profile.examName}
                </span>
              </div>

              {/* ===== 3D Hourglass ===== */}
              <div className="my-6 flex justify-center">
                <Hourglass topFrac={topFrac} urgent={urgent} seconds={t.secs} />
              </div>

              {/* big number */}
              <div className="mb-1">
                <span
                  className={`font-mono text-6xl font-black tabular-nums ${
                    urgent ? "text-rose-300 text-glow-danger" : "text-emerald-300 text-glow"
                  }`}
                >
                  {t.days}
                </span>
                <span className="ml-2 text-xl font-bold text-muted-foreground">days</span>
              </div>
              <div className="font-mono text-lg font-semibold text-white">
                {String(t.hours).padStart(2, "0")}h{" "}
                {String(t.mins).padStart(2, "0")}m{" "}
                {String(t.secs).padStart(2, "0")}s
              </div>

              {urgent && (
                <div className="mt-4 flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-bold text-rose-300">
                  <Flame className="h-3.5 w-3.5 anim-float-sm" /> EXAM IS CLOSE — every hour counts
                </div>
              )}

              <div className="mt-5 text-center text-[11px] text-muted-foreground">
                Tap anywhere outside to dismiss. You can restart the timer from the top bar anytime.
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Hourglass({
  topFrac,
  urgent,
  seconds,
}: {
  topFrac: number;
  urgent: boolean;
  seconds: number;
}) {
  const sandColor = urgent ? "#fb7185" : "#34d399";
  // animated falling particle keyed on seconds so it restarts each second
  return (
    <div className="relative h-44 w-32 anim-float-sm">
      {/* glass frame */}
      <div className="absolute inset-0">
        {/* top bulb */}
        <div className="absolute left-1/2 top-0 h-16 w-24 -translate-x-1/2 overflow-hidden rounded-b-[3rem] rounded-t-xl border-x-2 border-t-2 border-white/30 bg-white/5">
          {/* sand in top bulb (depletes) */}
          <motion.div
            className="absolute bottom-0 left-0 right-0"
            style={{ background: `linear-gradient(180deg, ${sandColor}cc, ${sandColor})` }}
            animate={{ height: `${topFrac * 100}%` }}
            transition={{ duration: 1, ease: "easeOut" }}
          />
        </div>
        {/* neck */}
        <div className="absolute left-1/2 top-14 h-6 w-2 -translate-x-1/2 bg-white/10">
          {/* falling stream */}
          <motion.div
            key={seconds}
            className="absolute left-1/2 top-0 h-6 w-[3px] -translate-x-1/2"
            style={{ background: sandColor }}
            initial={{ opacity: 0, scaleY: 0 }}
            animate={{ opacity: 1, scaleY: 1 }}
            transition={{ duration: 0.9 }}
          />
        </div>
        {/* bottom bulb */}
        <div className="absolute left-1/2 top-[5.5rem] h-16 w-24 -translate-x-1/2 overflow-hidden rounded-t-[3rem] rounded-b-xl border-x-2 border-b-2 border-white/30 bg-white/5">
          {/* sand pile in bottom (grows) */}
          <motion.div
            className="absolute bottom-0 left-0 right-0"
            style={{
              background: `linear-gradient(180deg, ${sandColor}cc, ${sandColor})`,
              borderRadius: "50% 50% 0 0 / 30% 30% 0 0",
            }}
            animate={{ height: `${(1 - topFrac) * 100}%` }}
            transition={{ duration: 1, ease: "easeOut" }}
          />
        </div>
        {/* stands */}
        <div className="absolute left-0 right-0 top-[7.5rem] h-[3px] bg-white/30" />
        <div className="absolute left-0 top-0 h-[3px] w-full bg-white/30" />
      </div>
    </div>
  );
}
