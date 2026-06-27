"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ChevronRight, Layers, Loader2, PlayCircle } from "lucide-react";
import { api, type SubjectMeta } from "@/lib/api";
import { useStore } from "@/lib/store";
import TiltCard from "./TiltCard";
import TopBar from "./TopBar";
import { SubjectIcon } from "./SubjectIcon";

export default function SubjectSelect() {
  const profile = useStore((s) => s.profile);
  const setScreen = useStore((s) => s.setScreen);
  const setSelectedSubject = useStore((s) => s.setSelectedSubject);
  const subjectRev = useStore((s) => s.subjectRev);

  const [subjects, setSubjects] = useState<SubjectMeta[] | null>(null);

  useEffect(() => {
    if (!profile) return;
    let active = true;
    api
      .getSubjects(profile.exam)
      .then((r) => {
        if (active) setSubjects(r.subjects);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [profile, subjectRev]);

  function open(s: SubjectMeta) {
    setSelectedSubject(s);
    setScreen("chapters");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar
        crumbs={[{ label: "Subjects" }]}
      />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-400">
            <Layers className="h-4 w-4" /> Select Subject
          </div>
          <h1 className="mt-2 text-3xl font-black sm:text-4xl">
            Choose your battlefield, <span className="text-emerald-400">{profile?.examName}</span> warrior
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Pick a subject, then drill into chapters and start tracking lectures, DPPs, revisions &amp; tests.
          </p>
        </motion.div>

        {!subjects ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {subjects.map((s, i) => {
              const lecPct = s.totalLecs ? Math.round((s.doneLecs / s.totalLecs) * 100) : 0;
              const dppPct = s.totalDpps ? Math.round((s.doneDpps / s.totalDpps) * 100) : 0;
              return (
                <motion.div
                  key={s.id}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.06 }}
                  className="group perspective-1000"
                >
                  <TiltCard className="h-full rounded-2xl" glow={`${s.color}55`}>
                    <button
                      onClick={() => open(s)}
                      className="glass-strong relative flex h-full w-full flex-col gap-4 overflow-hidden rounded-2xl p-6 text-left transition-colors hover:border-white/20"
                      style={{ transformStyle: "preserve-3d" }}
                    >
                      <div
                        className="absolute -right-10 -top-10 h-40 w-40 rounded-full blur-3xl transition-opacity group-hover:opacity-60"
                        style={{ backgroundColor: s.color, opacity: 0.18 }}
                      />
                      <div className="flex items-start justify-between" style={{ transform: "translateZ(30px)" }}>
                        <div
                          className="flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg"
                          style={{ backgroundColor: `${s.color}22`, border: `1px solid ${s.color}55`, color: s.color }}
                        >
                          <SubjectIcon name={s.icon} className="h-7 w-7" />
                        </div>
                        <span
                          className="rounded-full px-2.5 py-1 text-xs font-bold"
                          style={{ backgroundColor: `${s.color}1a`, color: s.color }}
                        >
                          {s.chapterCount} chapters
                        </span>
                      </div>

                      <div style={{ transform: "translateZ(20px)" }}>
                        <h3 className="text-2xl font-black" style={{ color: s.color }}>
                          {s.name}
                        </h3>
                      </div>

                      {/* progress bars */}
                      <div className="space-y-3">
                        <ProgressRow label="Lectures" done={s.doneLecs} total={s.totalLecs} pct={lecPct} color={s.color} />
                        <ProgressRow label="DPPs" done={s.doneDpps} total={s.totalDpps} pct={dppPct} color={s.color} />
                      </div>

                      <div className="mt-auto flex items-center justify-between pt-2">
                        <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                          <PlayCircle className="h-3.5 w-3.5" /> Open chapters
                        </span>
                        <ChevronRight className="h-5 w-5 text-muted-foreground transition-transform group-hover:translate-x-1" style={{ color: s.color }} />
                      </div>
                    </button>
                  </TiltCard>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

function ProgressRow({
  label,
  done,
  total,
  pct,
  color,
}: {
  label: string;
  done: number;
  total: number;
  pct: number;
  color: string;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="font-medium text-muted-foreground">{label}</span>
        <span className="font-mono font-semibold">
          {done}/{total} · {pct}%
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-white/8">
        <motion.div
          className="h-full rounded-full"
          style={{ background: `linear-gradient(90deg, ${color}, ${color}aa)` }}
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.8, ease: "easeOut" }}
        />
      </div>
    </div>
  );
}
