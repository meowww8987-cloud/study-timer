"use client";

import {
  Atom,
  FlaskConical,
  Dna,
  Sigma,
  Brain,
  Trophy,
  Rocket,
  Stethoscope,
  BookOpen,
  type LucideIcon,
} from "lucide-react";

const MAP: Record<string, LucideIcon> = {
  atom: Atom,
  flask: FlaskConical,
  dna: Dna,
  sigma: Sigma,
};

export const EXAM_ICON: Record<string, LucideIcon> = {
  NEET: Stethoscope,
  JEE_MAIN: Rocket,
  JEE_ADVANCED: Trophy,
  FOUNDATION: BookOpen,
};

export function SubjectIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const Icon = MAP[name] ?? Brain;
  return <Icon className={className} />;
}
