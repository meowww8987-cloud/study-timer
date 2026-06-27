"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { useStore, type ActiveItem, type StudyState } from "@/lib/store";
import { api } from "@/lib/api";
import { toast } from "sonner";

interface SessionActions {
  startItem: (item: ActiveItem) => void;
  togglePlayWaste: () => void;
  stopActive: () => void;        // stop & save, do NOT mark done
  doneActive: (payload?: {
    testScore?: number;
    testTotal?: number;
    testType?: string;
    testTitle?: string;
  }) => Promise<void>;            // mark done (kind-specific) + stop & save
  isActive: (kind: ActiveItem["kind"], id: string) => boolean;
}

const SessionCtx = createContext<SessionActions | null>(null);

export function useSession(): SessionActions {
  const ctx = useContext(SessionCtx);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const tick = useStore((s) => s.tick);
  const running = useStore((s) => s.study.running);
  const mode = useStore((s) => s.study.mode);
  const bumpStats = useStore((s) => s.bumpStats);
  const bumpChapters = useStore((s) => s.bumpChapters);
  const beginItem = useStore((s) => s.beginItem);
  const setMode = useStore((s) => s.setMode);
  const toggleMode = useStore((s) => s.toggleMode);
  const resetSession = useStore((s) => s.resetSession);

  // ===== Global tick: runs regardless of which screen is mounted =====
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => tick(), 1000);
    return () => clearInterval(id);
  }, [running, mode, tick]);

  // ===== Save the current session snapshot to the DB, then clear it =====
  const flushAndSave = useCallback(async () => {
    const snap = useStore.getState().study as StudyState;
    if (!snap.sessionStartISO || !snap.activeItem) {
      resetSession();
      return;
    }
    if (snap.studySeconds === 0 && snap.wasteSeconds === 0) {
      resetSession();
      return;
    }
    const item = snap.activeItem;
    const snapshot = {
      ...snap,
    };
    // clear immediately so UI updates
    resetSession();
    try {
      await api.logSession({
        subjectId: item.subjectId,
        subjectName: item.subjectName,
        chapterId: item.chapterId,
        chapterName: item.chapterName,
        itemKind: item.kind,
        itemId: item.id,
        startTime: snapshot.sessionStartISO!,
        endTime: new Date().toISOString(),
        duration: snapshot.studySeconds,
        wastedTime: snapshot.wasteSeconds,
      });
      bumpStats();
      bumpChapters();
    } catch (e) {
      console.error("session save failed", e);
      toast.error("Could not save study session");
    }
  }, [resetSession, bumpStats, bumpChapters]);

  // ===== Start a new item: if one is running, save it first =====
  const startItem = useCallback(
    (item: ActiveItem) => {
      const cur = useStore.getState().study;
      if (cur.running && cur.activeItem) {
        // save the previous one (fire and forget), then begin new
        void flushAndSave();
      }
      beginItem(item);
      toast.success(`Started: ${item.title}`, {
        description: "Press Ctrl+Space to toggle study / waste",
      });
    },
    [beginItem, flushAndSave]
  );

  const togglePlayWaste = useCallback(() => {
    const cur = useStore.getState().study;
    if (!cur.running) return;
    toggleMode();
  }, [toggleMode]);

  const stopActive = useCallback(() => {
    const cur = useStore.getState().study;
    if (!cur.running) return;
    void flushAndSave();
    toast("Session stopped & saved");
  }, [flushAndSave]);

  const doneActive = useCallback(
    async (payload?: {
      testScore?: number;
      testTotal?: number;
      testType?: string;
      testTitle?: string;
    }) => {
      const cur = useStore.getState().study;
      if (!cur.running || !cur.activeItem) return;
      const item = cur.activeItem;
      // mark done per kind
      try {
        if (item.kind === "lecture") {
          await api.track({ action: "complete_lecture", id: item.id });
        } else if (item.kind === "dpp") {
          await api.track({ action: "complete_dpp", id: item.id });
        } else if (item.kind === "revision") {
          await api.track({ action: "add_revision", chapterId: item.chapterId });
        } else if (item.kind === "test") {
          await api.addTest({
            type: payload?.testType || item.testType || "chapter",
            chapterId: item.kind === "test" ? item.chapterId : undefined,
            subjectId: item.subjectId,
            subjectName: item.subjectName,
            chapterName: item.chapterName,
            title: payload?.testTitle || item.testTitle || "Test",
            score: payload?.testScore,
            totalMarks: payload?.testTotal,
          });
        }
      } catch (e) {
        console.error(e);
        toast.error("Could not mark done");
      }
      // save the session time
      await flushAndSave();
      bumpChapters();
      const label =
        item.kind === "lecture"
          ? "Lecture done"
          : item.kind === "dpp"
          ? "DPP done"
          : item.kind === "revision"
          ? "Revision logged"
          : "Test logged";
      toast.success(label, { description: item.title });
    },
    [flushAndSave, bumpChapters]
  );

  const isActive = useCallback(
    (kind: ActiveItem["kind"], id: string) => {
      const cur = useStore.getState().study;
      return cur.running && cur.activeItem?.kind === kind && cur.activeItem?.id === id;
    },
    []
  );

  // ===== Ctrl+Space global shortcut: toggle study / waste =====
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey && (e.code === "Space" || e.key === " ")) {
        e.preventDefault();
        const cur = useStore.getState().study;
        if (!cur.running) return;
        toggleMode();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleMode]);

  const actions: SessionActions = {
    startItem,
    togglePlayWaste,
    stopActive,
    doneActive,
    isActive,
  };

  return <SessionCtx.Provider value={actions}>{children}</SessionCtx.Provider>;
}
