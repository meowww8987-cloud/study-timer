"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ChevronRight, Layers, Loader2, Pencil, PlayCircle, Plus, Trash2 } from "lucide-react";
import { api, type SubjectMeta } from "@/lib/api";
import { useStore } from "@/lib/store";
import { toast } from "sonner";
import TiltCard from "./TiltCard";
import TopBar from "./TopBar";
import { SubjectIcon } from "./SubjectIcon";
import TargetsPanel from "./TargetsPanel";
import NextExamWidget from "./NextExamWidget";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const COLOR_OPTIONS = ["#34d399", "#22d3ee", "#f59e0b", "#a78bfa", "#fb7185", "#84cc16"];
const ICON_OPTIONS = ["atom", "flask", "dna", "sigma"];

export default function SubjectSelect() {
  const profile = useStore((s) => s.profile);
  const setScreen = useStore((s) => s.setScreen);
  const setSelectedSubject = useStore((s) => s.setSelectedSubject);
  const subjectRev = useStore((s) => s.subjectRev);
  const bumpSubjects = useStore((s) => s.bumpSubjects);

  const [subjects, setSubjects] = useState<SubjectMeta[] | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<SubjectMeta | null>(null);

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

  async function deleteSubject(s: SubjectMeta) {
    if (!confirm(`Delete subject "${s.name}" and ALL its chapters, lectures, DPPs & tests? This cannot be undone.`)) return;
    try {
      await api.deleteSubject(s.id);
      bumpSubjects();
      toast.success(`Deleted ${s.name}`);
    } catch {
      toast.error("Could not delete subject");
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar crumbs={[{ label: "Subjects" }]} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="mb-8 flex items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-400">
              <Layers className="h-4 w-4" /> Select Subject
            </div>
            <h1 className="mt-2 text-3xl font-black sm:text-4xl">
              Choose your battlefield, <span className="text-emerald-400">{profile?.examName}</span> warrior
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Pick a subject, then drill into chapters and start tracking lectures, DPPs, revisions &amp; tests.
            </p>
          </div>
          <button
            onClick={() => setAddOpen(true)}
            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2.5 text-sm font-bold text-emerald-950 shadow-lg shadow-emerald-500/20 transition-transform hover:scale-[1.02]"
          >
            <Plus className="h-4 w-4" /> <span className="hidden sm:inline">Add Subject</span>
          </button>
        </motion.div>

        {!subjects ? (
          <div className="flex items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_22rem]">
            <div className="space-y-5">
              {/* Next Exam Widget — prominent at top */}
              {profile && <NextExamWidget profile={profile} />}
              {/* Subject grid */}
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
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
                    <div
                      className="glass-strong relative flex h-full w-full flex-col gap-4 overflow-hidden rounded-2xl p-6"
                      style={{ transformStyle: "preserve-3d" }}
                    >
                      <div
                        className="absolute -right-10 -top-10 h-40 w-40 rounded-full blur-3xl transition-opacity group-hover:opacity-60"
                        style={{ backgroundColor: s.color, opacity: 0.18 }}
                      />
                      {/* CRUD actions */}
                      <div className="absolute right-3 top-3 z-10 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditTarget(s);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-black/40 text-muted-foreground transition-colors hover:text-white"
                          aria-label="Edit subject"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            void deleteSubject(s);
                          }}
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 bg-black/40 text-muted-foreground transition-colors hover:text-rose-400"
                          aria-label="Delete subject"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        onClick={() => open(s)}
                        className="flex flex-1 flex-col gap-4 text-left"
                      >
                        <div className="flex items-start justify-between" style={{ transform: "translateZ(30px)" }}>
                          <div
                            className="flex h-14 w-14 items-center justify-center rounded-2xl shadow-lg"
                            style={{ backgroundColor: `${s.color}22`, border: `1px solid ${s.color}55`, color: s.color }}
                          >
                            <SubjectIcon name={s.icon} className="h-7 w-7" />
                          </div>
                        </div>

                        <div style={{ transform: "translateZ(20px)" }}>
                          <h3 className="text-2xl font-black" style={{ color: s.color }}>
                            {s.name}
                          </h3>
                          <span
                            className="mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-bold"
                            style={{ backgroundColor: `${s.color}1a`, color: s.color }}
                          >
                            {s.chapterCount} chapters
                          </span>
                        </div>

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
                    </div>
                  </TiltCard>
                </motion.div>
              );
            })}
              </div>
            </div>
            {/* Targets side panel */}
            {profile && subjects[0] && (
              <div className="lg:sticky lg:top-20 lg:h-fit space-y-5">
                <TargetsPanel
                  subject={{
                    id: subjects[0].id,
                    name: subjects[0].name,
                    color: subjects[0].color,
                    exam: subjects[0].exam,
                  }}
                />
              </div>
            )}
          </div>
        )}
      </main>

      {/* Add subject dialog */}
      <SubjectFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        exam={profile?.exam || ""}
        onSaved={() => {
          bumpSubjects();
          setAddOpen(false);
        }}
      />
      {/* Edit subject dialog */}
      <SubjectFormDialog
        open={!!editTarget}
        onOpenChange={(v) => !v && setEditTarget(null)}
        exam={profile?.exam || ""}
        subject={editTarget}
        onSaved={() => {
          bumpSubjects();
          setEditTarget(null);
        }}
      />
    </div>
  );
}

function SubjectFormDialog({
  open,
  onOpenChange,
  exam,
  subject,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  exam: string;
  subject?: SubjectMeta | null;
  onSaved: () => void;
}) {
  const [name, setName] = useState("");
  const [color, setColor] = useState(COLOR_OPTIONS[0]);
  const [icon, setIcon] = useState(ICON_OPTIONS[0]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setName(subject?.name || "");
      setColor(subject?.color || COLOR_OPTIONS[0]);
      setIcon(subject?.icon || ICON_OPTIONS[0]);
    }
  }, [open, subject]);

  async function save() {
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    setSaving(true);
    try {
      if (subject) {
        await api.updateSubject(subject.id, { name: name.trim(), color, icon });
        toast.success("Subject updated");
      } else {
        await api.addSubject({ exam, name: name.trim(), color, icon });
        toast.success("Subject added");
      }
      onSaved();
    } catch {
      toast.error("Could not save subject");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-white/10 bg-card/95 backdrop-blur-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{subject ? "Edit Subject" : "Add Subject"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 px-6 pb-6">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Physics"
              className="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-emerald-400/60"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">Color</label>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  className={`h-8 w-8 rounded-full transition-transform ${color === c ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-card" : ""}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-muted-foreground">Icon</label>
            <div className="flex gap-2">
              {ICON_OPTIONS.map((ic) => (
                <button
                  key={ic}
                  onClick={() => setIcon(ic)}
                  className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${icon === ic ? "border-emerald-400/60 bg-emerald-500/10" : "border-white/10 bg-white/5"}`}
                  style={{ color }}
                >
                  <SubjectIcon name={ic} className="h-5 w-5" />
                </button>
              ))}
            </div>
          </div>
          <button
            onClick={save}
            disabled={saving}
            className="w-full rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-4 py-2.5 text-sm font-bold text-emerald-950 transition-transform hover:scale-[1.02] disabled:opacity-60"
          >
            {saving ? "Saving…" : subject ? "Save Changes" : "Add Subject"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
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
