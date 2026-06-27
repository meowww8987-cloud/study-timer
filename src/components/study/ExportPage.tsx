"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, BookText, Brain, CheckCircle2, Clock, Database, Download, FileJson, FileSpreadsheet, Layers, Upload } from "lucide-react";
import { api } from "@/lib/api";
import { useStore as useAppStore } from "@/lib/store";
import { toast } from "sonner";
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
  const setScreen = useAppStore((s) => s.setScreen);
  const setProfile = useAppStore((s) => s.setProfile);
  const bumpStats = useAppStore((s) => s.bumpStats);
  const bumpSubjects = useAppStore((s) => s.bumpSubjects);
  const [summary, setSummary] = useState<ExportSummary | null>(null);
  const [importing, setImporting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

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

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!confirm("Importing will REPLACE all your current data with the backup. Continue?")) {
      e.target.value = "";
      return;
    }
    setImporting(true);
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (res.ok) {
        toast.success(`Imported ${result.imported.sessions} sessions, ${result.imported.tests} tests, ${result.imported.practices} practices`);
        // reload profile
        const { profile } = await api.getProfile();
        setProfile(profile);
        if (!profile) setScreen("onboarding");
        else { bumpStats(); bumpSubjects(); setScreen("subjects"); }
      } else {
        toast.error("Import failed");
      }
    } catch (err) {
      console.error(err);
      toast.error("Invalid backup file");
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  }

  async function handleReset() {
    if (!confirm("⚠️ This will PERMANENTLY DELETE all your study data, sessions, tests, practices, targets, and profile. The syllabus will be reset to default. This CANNOT be undone. Are you sure?")) return;
    if (!confirm("Last chance — really reset EVERYTHING?")) return;
    setResetting(true);
    try {
      await fetch("/api/reset-db", { method: "POST" });
      toast.success("Database reset. Starting fresh.");
      setProfile(null);
      bumpStats();
      bumpSubjects();
      setScreen("onboarding");
    } catch {
      toast.error("Reset failed");
    } finally {
      setResetting(false);
    }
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
      <TopBar onBack={() => setScreen("tools")} crumbs={[{ label: "Tools", onClick: () => setScreen("tools") }, { label: "Backup & Reset" }]} />
      <main className="mx-auto w-full max-w-2xl flex-1 space-y-5 px-4 py-6">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-lime-500">
            <Database className="h-4 w-4" /> Backup &amp; Reset
          </div>
          <h1 className="mt-1 text-3xl font-black sm:text-4xl">Your Data, Your Control</h1>
          <p className="mt-2 text-sm text-muted-foreground">Export backups, import from a previous backup, or reset everything to start fresh.</p>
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

        {/* export buttons */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <motion.button initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} whileHover={{ y: -4 }} onClick={() => downloadFile("/api/export", `studyforge-backup-${new Date().toISOString().slice(0, 10)}.json`)} className="glass-strong flex flex-col items-center gap-3 rounded-2xl p-6 text-center transition-colors hover:border-emerald-500/40">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 shadow-lg">
              <FileJson className="h-7 w-7 text-white" />
            </div>
            <div>
              <div className="text-lg font-black text-emerald-500">Export JSON</div>
              <div className="mt-1 text-xs text-muted-foreground">Full backup — everything</div>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-4 py-2 text-sm font-bold text-emerald-500">
              <Download className="h-4 w-4" /> Download
            </div>
          </motion.button>

          <motion.button initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06 }} whileHover={{ y: -4 }} onClick={() => downloadFile("/api/export?format=csv", `studyforge-sessions-${new Date().toISOString().slice(0, 10)}.csv`)} className="glass-strong flex flex-col items-center gap-3 rounded-2xl p-6 text-center transition-colors hover:border-cyan-500/40">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-500 shadow-lg">
              <FileSpreadsheet className="h-7 w-7 text-white" />
            </div>
            <div>
              <div className="text-lg font-black text-cyan-500">Export CSV</div>
              <div className="mt-1 text-xs text-muted-foreground">Study sessions only</div>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-cyan-500/15 px-4 py-2 text-sm font-bold text-cyan-500">
              <Download className="h-4 w-4" /> Download
            </div>
          </motion.button>
        </div>

        {/* import */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="glass-strong rounded-2xl p-5">
          <div className="mb-3 flex items-center gap-2">
            <Upload className="h-4 w-4 text-amber-500" />
            <h3 className="text-sm font-bold uppercase tracking-wider">Import Backup</h3>
          </div>
          <p className="mb-3 text-xs text-muted-foreground">Restore from a previously exported JSON backup. This will <span className="font-bold text-rose-500">replace</span> all current data.</p>
          <input ref={fileRef} type="file" accept=".json,application/json" onChange={handleImport} className="hidden" />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={importing}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-3 text-sm font-bold text-white shadow-lg transition-transform hover:scale-[1.02] disabled:opacity-60"
          >
            <Upload className="h-4 w-4" /> {importing ? "Importing..." : "Select JSON File"}
          </button>
        </motion.div>

        {/* reset database */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-5">
          <div className="mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-500" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-rose-500">Danger Zone — Reset Database</h3>
          </div>
          <p className="mb-3 text-xs text-muted-foreground">Permanently delete ALL your data: profile, study sessions, tests, practices, targets, revision schedule. Resets lectures/DPPs to incomplete. The syllabus stays. <span className="font-bold text-rose-500">This cannot be undone.</span></p>
          <button
            onClick={handleReset}
            disabled={resetting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-red-600 px-4 py-3 text-sm font-bold text-white shadow-lg transition-transform hover:scale-[1.02] disabled:opacity-60"
          >
            <AlertTriangle className="h-4 w-4" /> {resetting ? "Resetting..." : "Reset Everything"}
          </button>
        </motion.div>
      </main>
      <footer className="mt-auto border-t border-border bg-background/50 py-6">
        <div className="mx-auto flex max-w-2xl items-center justify-center gap-1.5 px-4 text-center text-xs text-muted-foreground">
          <Database className="h-3.5 w-3.5 text-lime-500" /> Your data, your control.
        </div>
      </footer>
    </div>
  );
}
