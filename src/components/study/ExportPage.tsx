"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { BookText, Brain, CheckCircle2, Clock, Download, FileJson, FileSpreadsheet, Layers } from "lucide-react";
import { useStore } from "@/lib/store";
import TopBar from "./TopBar";

interface ExportSummary {
  subjects: number;
  chapters: number;
  lectures: number;
  dpps: number;
  sessions: number;
  tests: number;
  practices: number;
  targets: number;
}

export default function ExportPage() {
  const setScreen = useStore((s) => s.setScreen);
  const [summary, setSummary] = useState<ExportSummary | null>(null);

  useEffect(() => {
    fetch("/api/export")
      .then((r) => r.json())
      .then((d) => setSummary(d.summary))
      .catch(console.error);
  }, []);

  function downloadFile(url: string, filename: string) {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  const items = summary
    ? [
        { icon: Layers, label: "Subjects", value: summary.subjects, color: "#34d399" },
        { icon: BookText, label: "Chapters", value: summary.chapters, color: "#22d3ee" },
        { icon: CheckCircle2, label: "Lectures", value: summary.lectures, color: "#84cc16" },
        { icon: CheckCircle2, label: "DPPs", value: summary.dpps, color: "#a78bfa" },
        { icon: Clock, label: "Study Sessions", value: summary.sessions, color: "#f59e0b" },
        { icon: Brain, label: "Tests", value: summary.tests, color: "#fb7185" },
        { icon: Brain, label: "Practice Sessions", value: summary.practices, color: "#34d399" },
        { icon: Layers, label: "Targets", value: summary.targets, color: "#22d3ee" },
      ]
    : [];

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar onBack={() => setScreen("tools")} crumbs={[{ label: "Tools", onClick: () => setScreen("tools") }, { label: "Export" }]} />
      <main className="mx-auto w-full max-w-2xl flex-1 space-y-5 px-4 py-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-lime-500">
            <Download className="h-4 w-4" /> Export / Backup
          </div>
          <h1 className="mt-1 text-3xl font-black sm:text-4xl">Download Your Data</h1>
          <p className="mt-2 text-sm text-muted-foreground">Your data is yours. Export everything as JSON (full backup) or CSV (sessions only).</p>
        </motion.div>

        {/* data summary */}
        <div className="glass-strong rounded-2xl p-5">
          <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-muted-foreground">Data Summary</h3>
          {!summary ? (
            <div className="flex justify-center py-6"><div className="h-6 w-6 animate-spin rounded-full border-2 border-lime-500/30 border-t-lime-400" /></div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {items.map((it, i) => (
                <motion.div key={i} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.05 }} className="rounded-xl border border-border bg-card/50 p-3 text-center">
                  <it.icon className="mx-auto h-5 w-5" style={{ color: it.color }} />
                  <div className="mt-1 font-mono text-xl font-black" style={{ color: it.color }}>{it.value}</div>
                  <div className="text-[10px] text-muted-foreground">{it.label}</div>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* download buttons */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <motion.button
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -4 }}
            onClick={() => downloadFile("/api/export", `studyforge-backup-${new Date().toISOString().slice(0, 10)}.json`)}
            className="glass-strong flex flex-col items-center gap-3 rounded-2xl p-6 text-center transition-colors hover:border-emerald-500/40"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 shadow-lg">
              <FileJson className="h-7 w-7 text-white" />
            </div>
            <div>
              <div className="text-lg font-black text-emerald-500">JSON Backup</div>
              <div className="mt-1 text-xs text-muted-foreground">Full data — profile, subjects, chapters, sessions, tests, practices, targets</div>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-4 py-2 text-sm font-bold text-emerald-500">
              <Download className="h-4 w-4" /> Download
            </div>
          </motion.button>

          <motion.button
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.06 }}
            whileHover={{ y: -4 }}
            onClick={() => downloadFile("/api/export?format=csv", `studyforge-sessions-${new Date().toISOString().slice(0, 10)}.csv`)}
            className="glass-strong flex flex-col items-center gap-3 rounded-2xl p-6 text-center transition-colors hover:border-cyan-500/40"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-500 shadow-lg">
              <FileSpreadsheet className="h-7 w-7 text-white" />
            </div>
            <div>
              <div className="text-lg font-black text-cyan-500">CSV Sessions</div>
              <div className="mt-1 text-xs text-muted-foreground">Study sessions only — date, subject, chapter, duration, waste</div>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-cyan-500/15 px-4 py-2 text-sm font-bold text-cyan-500">
              <Download className="h-4 w-4" /> Download
            </div>
          </motion.button>
        </div>
      </main>
      <footer className="mt-auto border-t border-border bg-background/50 py-6">
        <div className="mx-auto flex max-w-2xl items-center justify-center gap-1.5 px-4 text-center text-xs text-muted-foreground">
          <Download className="h-3.5 w-3.5 text-lime-500" /> Your data, your control.
        </div>
      </footer>
    </div>
  );
}
