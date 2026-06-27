"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { motion } from "framer-motion";
import { Activity, AlertTriangle, Clock, FlaskConical, TrendingUp } from "lucide-react";
import { api, fmtDurationShort, type Stats } from "@/lib/api";
import { useStore } from "@/lib/store";
import AnimatedCounter from "./AnimatedCounter";

const SUBJECT_COLORS = ["#34d399", "#22d3ee", "#f59e0b", "#a78bfa", "#fb7185", "#84cc16"];

export default function Analytics({ statsRev }: { statsRev: number }) {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    api.getStats().then(setStats).catch(console.error);
  }, [statsRev]);

  if (!stats) {
    return (
      <div className="glass-strong rounded-2xl p-8 text-center text-sm text-muted-foreground">
        Loading analytics…
      </div>
    );
  }

  const dayData = stats.days.map((d) => ({
    day: new Date(d.date).toLocaleDateString(undefined, { weekday: "short" }),
    date: d.date.slice(5),
    Study: Math.round(d.study / 60),
    Waste: Math.round(d.waste / 60),
  }));

  const pieData = stats.subjectDistribution.length
    ? stats.subjectDistribution
    : [{ name: "No data", value: 1 }];

  const efficiency =
    stats.totalStudy + stats.totalWaste > 0
      ? Math.round((stats.totalStudy / (stats.totalStudy + stats.totalWaste)) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* stat tiles */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile
          icon={<Clock className="h-5 w-5" />}
          label="Today's Study"
          value={fmtDurationShort(stats.todayStudy)}
          sub="productive time"
          color="#34d399"
        />
        <StatTile
          icon={<AlertTriangle className="h-5 w-5" />}
          label="Today's Waste"
          value={fmtDurationShort(stats.todayWaste)}
          sub="time lost"
          color="#fb7185"
        />
        <StatTile
          icon={<TrendingUp className="h-5 w-5" />}
          label="Total Study"
          value={fmtDurationShort(stats.totalStudy)}
          sub={`${stats.sessionCount} sessions`}
          color="#22d3ee"
        />
        <StatTile
          icon={<Activity className="h-5 w-5" />}
          label="Efficiency"
          value={
            <>
              <AnimatedCounter value={efficiency} />%
            </>
          }
          sub="study vs waste"
          color="#f59e0b"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* weekly bar */}
        <div className="glass-strong rounded-2xl p-5 lg:col-span-2">
          <div className="mb-4 flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold uppercase tracking-wider">Last 7 Days · minutes</h3>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dayData} barGap={2}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="day" stroke="rgba(255,255,255,0.4)" fontSize={11} tickLine={false} axisLine={false} />
                <YAxis stroke="rgba(255,255,255,0.4)" fontSize={11} tickLine={false} axisLine={false} width={28} />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.04)" }}
                  contentStyle={{
                    background: "rgba(10,14,20,0.95)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="Study" fill="#34d399" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Waste" fill="#fb7185" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* subject distribution */}
        <div className="glass-strong rounded-2xl p-5">
          <div className="mb-4 flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold uppercase tracking-wider">Subject Split</h3>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={50}
                  outerRadius={85}
                  paddingAngle={3}
                  stroke="none"
                >
                  {pieData.map((_, i) => (
                    <Cell key={i} fill={SUBJECT_COLORS[i % SUBJECT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: number) => fmtDurationShort(Number(v) * 60)}
                  contentStyle={{
                    background: "rgba(10,14,20,0.95)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 12,
                    fontSize: 12,
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* test summary */}
      <div className="glass-strong rounded-2xl p-5">
        <div className="mb-4 flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-amber-400" />
          <h3 className="text-sm font-bold uppercase tracking-wider">Tests Taken</h3>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <TestStat label="Chapter Tests" value={stats.testCounts.chapter} color="#34d399" />
          <TestStat label="Full Subject" value={stats.testCounts.subject} color="#22d3ee" />
          <TestStat label="Full Syllabus" value={stats.testCounts.full_syllabus} color="#f59e0b" />
        </div>
      </div>
    </div>
  );
}

function StatTile({
  icon,
  label,
  value,
  sub,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  sub: string;
  color: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass relative overflow-hidden rounded-2xl p-5"
    >
      <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full blur-2xl" style={{ backgroundColor: color, opacity: 0.16 }} />
      <div className="flex items-center gap-2" style={{ color }}>
        {icon}
        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
      </div>
      <div className="mt-2 font-mono text-2xl font-black sm:text-3xl" style={{ color }}>
        {value}
      </div>
      <div className="mt-1 text-[11px] text-muted-foreground">{sub}</div>
    </motion.div>
  );
}

function TestStat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-xl border border-white/8 bg-white/3 p-4 text-center">
      <div className="font-mono text-3xl font-black" style={{ color }}>
        <AnimatedCounter value={value} />
      </div>
      <div className="mt-1 text-[11px] font-medium text-muted-foreground">{label}</div>
    </div>
  );
}
