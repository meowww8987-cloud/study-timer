"use client";

import { BarChart3, ChevronLeft, RotateCcw, Zap } from "lucide-react";
import { useStore } from "@/lib/store";
import { api } from "@/lib/api";

export default function TopBar({
  crumbs,
  onBack,
}: {
  crumbs: { label: string; onClick?: () => void }[];
  onBack?: () => void;
}) {
  const profile = useStore((s) => s.profile);
  const setProfile = useStore((s) => s.setProfile);
  const setScreen = useStore((s) => s.setScreen);
  const setSelectedSubject = useStore((s) => s.setSelectedSubject);
  const setSelectedChapter = useStore((s) => s.setSelectedChapter);
  const dismissHourglass = useStore((s) => s.dismissHourglass);

  async function startOver() {
    if (!confirm("Reset your profile and start over? Your study logs and tests will be kept.")) return;
    await api.resetProfile();
    setProfile(null);
    setSelectedSubject(null);
    setSelectedChapter(null);
    setScreen("onboarding");
  }

  function showAnalytics() {
    setScreen("analytics");
  }

  return (
    <header className="sticky top-0 z-30 border-b border-white/5 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-3 px-4">
        {onBack && (
          <button
            onClick={onBack}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-muted-foreground transition-colors hover:bg-white/5 hover:text-white"
            aria-label="Back"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-500 to-teal-500 shadow-lg shadow-emerald-500/30">
            <Zap className="h-4 w-4 text-emerald-950" />
          </div>
          <span className="hidden text-sm font-black tracking-tight sm:block">StudyForge</span>
        </div>

        {/* crumbs */}
        <nav className="ml-2 flex min-w-0 flex-1 items-center gap-1 overflow-hidden text-sm">
          {crumbs.map((c, i) => (
            <div key={i} className="flex min-w-0 items-center gap-1">
              {i > 0 && <ChevronLeft className="h-3 w-3 rotate-180 text-muted-foreground/40" />}
              <button
                onClick={c.onClick}
                disabled={!c.onClick}
                className="truncate rounded px-1.5 py-0.5 text-muted-foreground transition-colors hover:text-white disabled:hover:text-muted-foreground"
              >
                {c.label}
              </button>
            </div>
          ))}
        </nav>

        {profile && (
          <button
            onClick={showAnalytics}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 text-xs font-bold text-emerald-300 transition-colors hover:bg-emerald-500/20"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Analytics</span>
          </button>
        )}

        <button
          onClick={startOver}
          className="flex h-9 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs font-semibold text-muted-foreground transition-colors hover:bg-white/5 hover:text-white"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Start Over</span>
        </button>
      </div>
    </header>
  );
}
