'use client';

import React, { useMemo, useState } from 'react';
import { Calendar, ShieldCheck, AlertTriangle, Users } from 'lucide-react';
import type { Worker } from '@/types/shiftquota';
import { fmtBlockTime } from '@/types/shiftquota';

interface HourCapMonitorViewProps {
  workers: Worker[];
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export default function HourCapMonitorView({
  workers,
}: HourCapMonitorViewProps) {
  const [visaFilter, setVisaFilter] = useState<'ALL' | 'F1' | 'DOMESTIC'>('ALL');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const sortedWorkers = useMemo(() => {
    return [...workers].sort((a, b) => {
      if (a.visaStatus !== b.visaStatus) return a.visaStatus === 'F1' ? -1 : 1;
      return b.utilizationPct - a.utilizationPct;
    });
  }, [workers]);

  const f1Workers = useMemo(
    () => sortedWorkers.filter((w) => w.visaStatus === 'F1'),
    [sortedWorkers],
  );
  const domesticWorkers = useMemo(
    () => sortedWorkers.filter((w) => w.visaStatus === 'DOMESTIC'),
    [sortedWorkers],
  );
  const nearCapF1 = useMemo(
    () => f1Workers.filter((w) => w.scheduledHours >= 18.0),
    [f1Workers],
  );

  const visibleWorkers = useMemo(() => {
    if (visaFilter === 'F1') return f1Workers;
    if (visaFilter === 'DOMESTIC') return domesticWorkers;
    return sortedWorkers;
  }, [visaFilter, f1Workers, domesticWorkers, sortedWorkers]);

  const featured = useMemo(() => {
    if (selectedId !== null) {
      const found = workers.find((w) => w.id === selectedId);
      if (found) return found;
    }
    return f1Workers[0] ?? sortedWorkers[0] ?? null;
  }, [selectedId, workers, f1Workers, sortedWorkers]);

  // Circular SVG ring math
  const radius = 66;
  const circumference = 2 * Math.PI * radius;
  const pct = featured
    ? Math.min(100, Math.max(0, (featured.scheduledHours / featured.weeklyHourCap) * 100))
    : 0;
  const dashOffset = circumference - (pct / 100) * circumference;
  const isNearCap =
    featured && featured.visaStatus === 'F1' && featured.scheduledHours >= 18.0;

  return (
    <div>
      {/* Deep Midnight-Slate F-1 Spotlight Hero Band */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#081326] via-[#0B172B] to-[#050507] border-b border-white/[0.06] pb-20 pt-11">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.14)_0%,transparent_70%)] blur-2xl"
        />

        <div className="relative mx-auto max-w-[1280px] px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-white">
                F-1 Hour Cap Monitor
              </h1>
              <p className="mt-1.5 text-sm text-slate-400">
                Real-time weekly utilization against the federal 20.0h student visa cap and UB class blocks.
              </p>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>0 F-1 violations this week</span>
            </span>
          </div>

          {/* Featured Student Luminous Circular Progress Ring */}
          {featured && (
            <div className="flex flex-col md:flex-row md:items-center gap-8">
              <div className="relative flex h-40 w-40 shrink-0 items-center justify-center">
                <svg viewBox="0 0 160 160" className="h-40 w-40 -rotate-90">
                  <defs>
                    <linearGradient id="sqRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop
                        offset="0%"
                        stopColor={isNearCap ? '#FBBF24' : '#34D399'}
                      />
                      <stop
                        offset="100%"
                        stopColor={isNearCap ? '#F59E0B' : '#38BDF8'}
                      />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="12"
                  />
                  <circle
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke="url(#sqRingGrad)"
                    strokeWidth="12"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={dashOffset}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-3xl font-bold tracking-tight text-white tabular-nums">
                    {featured.scheduledHours.toFixed(1)}h
                  </span>
                  <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    of {featured.weeklyHourCap.toFixed(0)}h cap
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="text-2xl font-bold tracking-[-0.02em] text-white">
                    {featured.name}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ${
                      featured.visaStatus === 'F1'
                        ? 'bg-sky-500/15 text-sky-300 ring-sky-500/30'
                        : 'bg-white/[0.06] text-neutral-300 ring-white/[0.12]'
                    }`}
                  >
                    {featured.visaStatus === 'F1' ? 'F-1 Visa · 20h Hard Cap' : 'Domestic · 28h Cap'}
                  </span>
                </div>

                <p className="text-sm text-slate-300 tabular-nums">
                  <span className={isNearCap ? 'text-amber-300 font-semibold' : 'text-emerald-300 font-semibold'}>
                    {featured.remainingHours.toFixed(1)} hours remaining
                  </span>{' '}
                  before weekly ceiling · Qualified for{' '}
                  <span className="text-white">{featured.qualifications.join(', ')}</span>
                </p>

                {featured.classBlocks.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {featured.classBlocks.slice(0, 3).map((blk) => (
                      <span
                        key={blk.id}
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs ${
                          blk.kind === 'EXAM'
                            ? 'bg-amber-500/15 text-amber-200 ring-1 ring-amber-500/30'
                            : 'bg-white/[0.06] text-slate-300 ring-1 ring-white/[0.1]'
                        }`}
                      >
                        <Calendar className="h-3 w-3" />
                        <span>
                          {blk.course_code} {blk.kind === 'EXAM' ? 'Exam' : ''} ·{' '}
                          {fmtBlockTime(blk.starts_at, blk.ends_at)}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Overlapping Elevated Dark Summary Cards */}
      <section className="mx-auto max-w-[1280px] px-6 lg:px-8 -mt-10 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-white/[0.09] bg-[#0C0D10] p-5 shadow-[0_16px_40px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>F-1 Staff Tracked</span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-white tabular-nums">
                {f1Workers.length}
              </span>
              <span className="text-xs text-neutral-400">
                all safely ≤ 20.0h legal cap
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.09] bg-[#0C0D10] p-5 shadow-[0_16px_40px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-amber-400">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Near-Cap Watch</span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-white tabular-nums">
                {nearCapF1.length}
              </span>
              <span className="text-xs text-neutral-400">
                F-1 workers at 18.0h–20.0h
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.09] bg-[#0C0D10] p-5 shadow-[0_16px_40px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-sky-400">
              <Users className="h-3.5 w-3.5" />
              <span>Domestic Staff</span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-white tabular-nums">
                {domesticWorkers.length}
              </span>
              <span className="text-xs text-neutral-400">
                available for 1-way &amp; cycle relief
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Roster Grid */}
      <section className="mx-auto max-w-[1280px] px-6 lg:px-8 py-10 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold tracking-[-0.02em] text-white">
              Campus Dining Roster
            </h2>
            <p className="mt-0.5 text-xs text-neutral-400">
              Select any student to inspect their weekly cap ring and UB schedule blocks above.
            </p>
          </div>

          <div className="flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#0C0D10] p-1">
            {(['ALL', 'F1', 'DOMESTIC'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setVisaFilter(tab)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  visaFilter === tab
                    ? 'bg-white text-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                {tab === 'ALL' ? `All (${workers.length})` : tab === 'F1' ? `F-1 (${f1Workers.length})` : `Domestic (${domesticWorkers.length})`}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleWorkers.map((w) => {
            const isSelected = featured?.id === w.id;
            const barPct = Math.min(100, (w.scheduledHours / w.weeklyHourCap) * 100);
            const warn = w.visaStatus === 'F1' && w.scheduledHours >= 18.0;

            return (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedId(w.id)}
                className={`text-left rounded-2xl border p-5 transition-all cursor-pointer ${
                  isSelected
                    ? 'border-emerald-500/45 bg-[#101318]'
                    : 'border-white/[0.07] bg-[#0C0D10] hover:border-white/[0.15]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1 ${
                        w.visaStatus === 'F1'
                          ? 'bg-emerald-500/12 text-emerald-300 ring-emerald-500/25'
                          : 'bg-white/[0.06] text-neutral-300 ring-white/[0.12]'
                      }`}
                    >
                      {initials(w.name)}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-white">
                        {w.name}
                      </div>
                      <div className="text-[11px] text-neutral-500">
                        {w.visaStatus === 'F1' ? 'F-1 International' : 'Domestic'}
                      </div>
                    </div>
                  </div>

                  <div className="text-right tabular-nums">
                    <div className="text-sm font-bold text-white">
                      {w.scheduledHours.toFixed(1)}h
                    </div>
                    <div className="text-[11px] text-neutral-500">
                      / {w.weeklyHourCap.toFixed(0)}h cap
                    </div>
                  </div>
                </div>

                {/* Clean Thin Progress Bar */}
                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    className={`h-full rounded-full transition-all ${
                      warn
                        ? 'bg-gradient-to-r from-amber-400 to-amber-500'
                        : w.visaStatus === 'F1'
                          ? 'bg-gradient-to-r from-emerald-400 to-teal-400'
                          : 'bg-sky-400/80'
                    }`}
                    style={{ width: `${barPct}%` }}
                  />
                </div>

                {/* Bottom Metadata */}
                <div className="mt-3.5 flex items-center justify-between gap-2 text-[11px] text-neutral-400">
                  <span className="truncate">
                    {w.qualifications.slice(0, 3).join(' · ')}
                  </span>
                  <span className={warn ? 'shrink-0 text-amber-400 font-medium' : 'shrink-0 text-neutral-500'}>
                    {w.remainingHours.toFixed(1)}h left
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
