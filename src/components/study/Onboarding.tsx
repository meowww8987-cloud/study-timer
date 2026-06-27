"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Calendar, ChevronRight, Flame, Sparkles, Target } from "lucide-react";
import { EXAMS, type ExamKey } from "@/lib/exam-data";
import { api } from "@/lib/api";
import { useStore } from "@/lib/store";
import TiltCard from "./TiltCard";
import { EXAM_ICON } from "./SubjectIcon";

export default function Onboarding() {
  const setProfile = useStore((s) => s.setProfile);
  const setScreen = useStore((s) => s.setScreen);
  const bumpSubjects = useStore((s) => s.bumpSubjects);

  const [step, setStep] = useState<"exam" | "date">("exam");
  const [exam, setExam] = useState<ExamKey | null>(null);
  const [examName, setExamName] = useState("");
  const [date, setDate] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [saving, setSaving] = useState(false);

  function pickExam(key: ExamKey) {
    const def = EXAMS.find((e) => e.key === key)!;
    setExam(key);
    setExamName(`${def.name} ${new Date().getFullYear() + 1}`);
    setStep("date");
  }

  async function launch() {
    if (!exam) return;
    setSaving(true);
    try {
      const { profile } = await api.saveProfile({ exam, examName: examName || exam, examDate: date });
      setProfile(profile);
      bumpSubjects();
      setScreen("subjects");
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="relative mx-auto flex min-h-screen w-full max-w-6xl flex-col items-center justify-center px-4 py-12">
      {/* Hero */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7 }}
        className="mb-10 text-center"
      >
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-300">
          <Sparkles className="h-3.5 w-3.5" />
          Mission Control for Aspirants
        </div>
        <h1 className="text-balance text-5xl font-black leading-tight tracking-tight sm:text-7xl">
          <span className="shimmer-text">StudyForge</span>
        </h1>
        <p className="mx-auto mt-4 max-w-2xl text-balance text-base text-muted-foreground sm:text-lg">
          Track every lecture, every DPP, every revision and every test. Beat the clock before
          your exam. <span className="text-rose-400">Wasting time?</span> The interface turns red.
        </p>
      </motion.div>

      <AnimatePresence mode="wait">
        {step === "exam" ? (
          <motion.div
            key="exam"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full"
          >
            <div className="mb-6 flex items-center justify-center gap-2 text-sm font-medium text-muted-foreground">
              <Target className="h-4 w-4 text-emerald-400" />
              Step 1 — Which exam are you preparing for?
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {EXAMS.map((e, i) => {
                const Icon = EXAM_ICON[e.key];
                return (
                  <motion.div
                    key={e.key}
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 + i * 0.08 }}
                    className="group perspective-1000"
                  >
                    <TiltCard
                      className="h-full cursor-pointer rounded-2xl"
                      glow={e.key === "NEET" ? "#34d39988" : undefined}
                    >
                      <button
                        onClick={() => pickExam(e.key)}
                        className="glass-strong relative flex h-full w-full flex-col items-start gap-4 overflow-hidden rounded-2xl p-6 text-left transition-colors hover:border-white/20"
                        style={{ transformStyle: "preserve-3d" }}
                      >
                        <div
                          className={`absolute -right-8 -top-8 h-32 w-32 rounded-full bg-gradient-to-br ${e.gradient} opacity-20 blur-2xl transition-opacity group-hover:opacity-40`}
                        />
                        <div
                          className={`flex h-14 w-14 items-center justify-center rounded-xl bg-gradient-to-br ${e.gradient} text-2xl shadow-lg`}
                          style={{ transform: "translateZ(40px)" }}
                        >
                          <Icon className="h-7 w-7 text-white" />
                        </div>
                        <div style={{ transform: "translateZ(25px)" }}>
                          <div className="text-xl font-bold">{e.name}</div>
                          <div className="mt-1 text-xs leading-relaxed text-muted-foreground">
                            {e.tagline}
                          </div>
                        </div>
                        <div className="mt-auto flex items-center gap-1 text-xs font-semibold text-emerald-300">
                          {e.subjects.length} subjects
                          <ChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                        </div>
                      </button>
                    </TiltCard>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="date"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="w-full max-w-lg"
          >
            <div className="glass-strong rounded-2xl p-8">
              <div className="mb-6 flex items-center gap-2 text-sm font-medium text-muted-foreground">
                <Calendar className="h-4 w-4 text-emerald-400" />
                Step 2 — When is your exam?
              </div>
              <div className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">
                Exam name
              </div>
              <input
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                className="mb-5 w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-lg font-semibold outline-none transition-colors focus:border-emerald-400/60"
                placeholder="e.g. NEET 2026"
              />
              <div className="mb-2 text-xs uppercase tracking-wider text-muted-foreground">
                Exam date
              </div>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-lg font-semibold text-white outline-none transition-colors focus:border-emerald-400/60 [color-scheme:dark]"
              />
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-200">
                <Flame className="h-4 w-4 shrink-0" />
                We&apos;ll start a live countdown the moment you launch.
              </div>
              <div className="mt-6 flex gap-3">
                <button
                  onClick={() => setStep("exam")}
                  className="rounded-xl border border-white/10 px-5 py-3 text-sm font-semibold text-muted-foreground transition-colors hover:bg-white/5"
                >
                  Back
                </button>
                <button
                  onClick={launch}
                  disabled={saving}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-3 text-sm font-bold text-emerald-950 shadow-lg shadow-emerald-500/20 transition-transform hover:scale-[1.02] disabled:opacity-60"
                >
                  {saving ? "Launching…" : "Launch Mission Control"}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
