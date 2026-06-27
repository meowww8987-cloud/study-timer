"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { AlarmClock, Flame } from "lucide-react";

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
  return { days, hours, mins, secs, done: target - now <= 0 };
}

function FlipUnit({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex flex-col items-center">
      <div className="relative flex h-16 w-14 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-black/40 shadow-inner sm:h-20 sm:w-20">
        <div className="absolute inset-x-0 top-1/2 h-px bg-black/60" />
        <motion.span
          key={value}
          initial={{ y: "-60%", opacity: 0, rotateX: -40 }}
          animate={{ y: 0, opacity: 1, rotateX: 0 }}
          transition={{ type: "spring", stiffness: 280, damping: 20 }}
          className="font-mono text-3xl font-black tabular-nums text-emerald-300 sm:text-4xl"
        >
          {String(value).padStart(2, "0")}
        </motion.span>
      </div>
      <span className="mt-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </span>
    </div>
  );
}

export default function ExamCountdown({
  examDate,
  examName,
}: {
  examDate: string;
  examName: string;
}) {
  const target = new Date(examDate).getTime();
  const [t, setT] = useState(() => diff(target));

  useEffect(() => {
    const id = setInterval(() => setT(diff(target)), 1000);
    return () => clearInterval(id);
  }, [target]);

  const urgent = t.days <= 30;

  return (
    <div
      className={`glass-strong relative overflow-hidden rounded-2xl p-5 sm:p-6 ${
        urgent ? "border-rose-500/40" : "border-emerald-500/30"
      }`}
    >
      <div
        className={`absolute -right-10 -top-10 h-32 w-32 rounded-full blur-3xl ${
          urgent ? "bg-rose-500/30" : "bg-emerald-500/20"
        }`}
      />
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlarmClock
            className={`h-5 w-5 ${urgent ? "text-rose-400 anim-float-sm" : "text-emerald-400"}`}
          />
          <span className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
            Time left · {examName}
          </span>
        </div>
        {urgent && (
          <span className="flex items-center gap-1 rounded-full bg-rose-500/20 px-3 py-1 text-xs font-bold text-rose-300">
            <Flame className="h-3 w-3" /> URGENT
          </span>
        )}
      </div>
      <div className="flex items-center justify-center gap-2 sm:gap-4">
        <FlipUnit value={t.days} label="Days" />
        <span className="-mt-6 font-mono text-2xl text-muted-foreground/40">:</span>
        <FlipUnit value={t.hours} label="Hours" />
        <span className="-mt-6 font-mono text-2xl text-muted-foreground/40">:</span>
        <FlipUnit value={t.mins} label="Mins" />
        <span className="-mt-6 font-mono text-2xl text-muted-foreground/40">:</span>
        <FlipUnit value={t.secs} label="Secs" />
      </div>
      {t.done && (
        <div className="mt-4 text-center text-sm font-bold text-emerald-300">
          It&apos;s exam day. Give it everything. 🚀
        </div>
      )}
    </div>
  );
}
