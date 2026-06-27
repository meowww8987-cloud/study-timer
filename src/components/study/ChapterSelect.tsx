"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  BookText,
  ChevronRight,
  ClipboardList,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  TestTube2,
  Trash2,
} from "lucide-react";
import { api, type ChapterMeta } from "@/lib/api";
import { useStore } from "@/lib/store";
import { toast } from "sonner";
import TopBar from "./TopBar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function ChapterSelect() {
  const subject = useStore((s) => s.selectedSubject);
  const setScreen = useStore((s) => s.setScreen);
  const setSelectedChapter = useStore((s) => s.setSelectedChapter);
  const chapterRev = useStore((s) => s.chapterRev);
  const bumpChapters = useStore((s) => s.bumpChapters);

  const [chapters, setChapters] = useState<ChapterMeta[] | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ChapterMeta | null>(null);

  useEffect(() => {
    if (!subject) return;
    let active = true;
    api
      .getChapters(subject.id)
      .then((r) => {
        if (!active) return;
        setChapters(r.chapters);
        setLoadedFor(subject.id);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [subject, chapterRev]);

  const loading = !chapters || (subject != null && loadedFor !== subject.id);

  function open(c: ChapterMeta) {
    setSelectedChapter(c);
    setScreen("dashboard");
  }

  async function deleteChapter(c: ChapterMeta) {
    if (!confirm(`Delete chapter "${c.name}" and all its lectures, DPPs & tests?`)) return;
    try {
      await api.deleteChapter(c.id);
      bumpChapters();
      toast.success(`Deleted ${c.name}`);
    } catch {
      toast.error("Could not delete chapter");
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar
        onBack={() => setScreen("subjects")}
        crumbs={[
          { label: "Subjects", onClick: () => setScreen("subjects") },
          { label: subject?.name ?? "Subject" },
        ]}
      />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-8 flex items-end justify-between gap-4">
          <div>
            <div
              className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest"
              style={{ color: subject?.color }}
            >
              <BookText className="h-4 w-4" /> {subject?.name} · Chapters
            </div>
            <h1 className="mt-2 text-3xl font-black sm:text-4xl">
              Pick a chapter to <span style={{ color: subject?.color }}>track</span>
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Each chapter has its own lecture list, DPPs, revision counter and tests.
            </p>
          </div>
          <button
            onClick={() => setAddOpen(true)}
            className="flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold text-black shadow-lg transition-transform hover:scale-[1.02]"
            style={{ background: `linear-gradient(90deg, ${subject?.color}, ${subject?.color}cc)` }}
          >
            <Plus className="h-4 w-4" /> <span className="hidden sm:inline">Add Chapter</span>
          </button>
        </motion.div>

        {loading ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (chapters ?? []).length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 py-16 text-center">
            <BookText className="mx-auto mb-3 h-10 w-10 text-muted-foreground/40" />
            <p className="text-sm text-muted-foreground">No chapters yet. Add your first one.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {(chapters ?? []).map((c, i) => {
              const lecPct = c.totalLecs ? Math.round((c.doneLecs / c.totalLecs) * 100) : 0;
              const dppPct = c.totalDpps ? Math.round((c.doneDpps / c.totalDpps) * 100) : 0;
              const allDone = lecPct === 100 && dppPct === 100;
              return (
                <motion.div
                  key={c.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(i * 0.03, 0.4) }}
                  whileHover={{ y: -4 }}
                  className="group glass relative flex flex-col gap-3 overflow-hidden rounded-2xl p-5"
                >
                  <div
                    className="absolute -right-8 -top-8 h-24 w-24 rounded-full blur-2xl transition-opacity group-hover:opacity-70"
                    style={{
                      backgroundColor: allDone ? "#34d399" : subject?.color,
                      opacity: allDone ? 0.25 : 0.12,
                    }}
                  />
                  {/* CRUD actions */}
                  <div className="absolute right-2 top-2 z-10 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditTarget(c);
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-black/40 text-muted-foreground transition-colors hover:text-white"
                      aria-label="Rename chapter"
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void deleteChapter(c);
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-black/40 text-muted-foreground transition-colors hover:text-rose-400"
                      aria-label="Delete chapter"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>

                  <button
                    onClick={() => open(c)}
                    className="flex flex-1 flex-col gap-3 text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        Ch {c.order + 1}
                      </span>
                      {allDone && (
                        <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                          ✓ DONE
                        </span>
                      )}
                    </div>
                    <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-bold leading-snug">
                      {c.name}
                    </h3>

                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <MiniStat icon={<BookText className="h-3 w-3" />} label="Lec" value={`${c.doneLecs}/${c.totalLecs}`} pct={lecPct} />
                      <MiniStat icon={<ClipboardList className="h-3 w-3" />} label="DPP" value={`${c.doneDpps}/${c.totalDpps}`} pct={dppPct} />
                      <MiniStat icon={<RefreshCw className="h-3 w-3" />} label="Rev" value={`${c.revisions}`} pct={null} />
                      <MiniStat icon={<TestTube2 className="h-3 w-3" />} label="Test" value={`${c.chapterTests}`} pct={null} />
                    </div>

                    {(c.todayStudy > 0 || c.todayWaste > 0) && (
                      <div className="flex items-center gap-2 border-t border-white/5 pt-2 text-[10px]">
                        {c.todayStudy > 0 && (
                          <span className="font-mono text-emerald-400">
                            +{Math.round(c.todayStudy / 60)}m today
                          </span>
                        )}
                        {c.todayWaste > 0 && (
                          <span className="font-mono text-rose-400">
                            −{Math.round(c.todayWaste / 60)}m wasted
                          </span>
                        )}
                      </div>
                    )}

                    <div className="mt-auto flex items-center justify-end pt-1">
                      <ChevronRight
                        className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-1"
                        style={{ color: subject?.color }}
                      />
                    </div>
                  </button>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>

      {/* Add chapter dialog */}
      <ChapterFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        subjectId={subject?.id || ""}
        onSaved={() => {
          bumpChapters();
          setAddOpen(false);
        }}
      />
      {/* Edit chapter dialog */}
      <ChapterFormDialog
        open={!!editTarget}
        onOpenChange={(v) => !v && setEditTarget(null)}
        subjectId={subject?.id || ""}
        chapter={editTarget}
        onSaved={() => {
          bumpChapters();
          setEditTarget(null);
        }}
      />
    </div>
  );
}

function ChapterFormDialog({
  open,
  onOpenChange,
  subjectId,
  chapter,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  subjectId: string;
  chapter?: ChapterMeta | null;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setName(chapter?.name || "");
  }, [open, chapter]);

  async function save() {
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    setSaving(true);
    try {
      if (chapter) {
        await api.updateChapter(chapter.id, name.trim());
        toast.success("Chapter renamed");
      } else {
        await api.addChapter({ subjectId, name: name.trim() });
        toast.success("Chapter added");
      }
      onSaved();
    } catch {
      toast.error("Could not save chapter");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-white/10 bg-card/95 backdrop-blur-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{chapter ? "Rename Chapter" : "Add Chapter"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 px-6 pb-6">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">Chapter name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Thermodynamics"
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-emerald-400/60"
              onKeyDown={(e) => e.key === "Enter" && save()}
            />
          </div>
          {!chapter && (
            <p className="text-xs text-muted-foreground">
              New chapters are auto-seeded with 4 lectures, 3 DPPs and a revision counter.
            </p>
          )}
          <button
            onClick={save}
            disabled={saving}
            className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2.5 text-sm font-bold text-emerald-950 transition-transform hover:scale-[1.02] disabled:opacity-60"
          >
            {saving ? "Saving…" : chapter ? "Save Changes" : "Add Chapter"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function MiniStat({
  icon,
  label,
  value,
  pct,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  pct: number | null;
}) {
  return (
    <div className="rounded-lg bg-white/5 px-2 py-1.5">
      <div className="flex items-center gap-1 text-muted-foreground">
        {icon}
        <span>{label}</span>
      </div>
      <div className="mt-0.5 flex items-center justify-between">
        <span className="font-mono font-semibold">{value}</span>
        {pct != null && (
          <span className="text-[9px] text-muted-foreground">{pct}%</span>
        )}
      </div>
    </div>
  );
}
