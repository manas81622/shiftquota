'use client';

import React from 'react';
import { ArrowRight } from 'lucide-react';
import type { SwapLeg } from '@/types/shiftquota';
import { firstName } from '@/types/shiftquota';

interface CycleFlowDiagramProps {
  cycleLength: 1 | 2 | 3;
  legs: SwapLeg[];
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function fmtReadableTime(startIso: string, endIso: string): string {
  const s = new Date(startIso);
  const e = new Date(endIso);
  const day = s.toLocaleDateString('en-US', {
    weekday: 'short',
    timeZone: 'America/New_York',
  });
  const startT = s
    .toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'America/New_York',
    })
    .replace(':00', '');
  const endT = e
    .toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'America/New_York',
    })
    .replace(':00', '');
  return `${day} · ${startT}–${endT}`;
}

const AVATAR_TONES = [
  'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
  'bg-sky-500/15 text-sky-300 ring-sky-500/30',
  'bg-amber-500/15 text-amber-300 ring-amber-500/30',
];

export default function CycleFlowDiagram({
  cycleLength,
  legs,
}: CycleFlowDiagramProps) {
  if (cycleLength === 1 && legs.length >= 1) {
    const leg = legs[0];
    return (
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-2xl bg-white/[0.025] border border-white/[0.06] px-5 py-4">
        {/* From Student */}
        <div className="flex items-center gap-3 min-w-[140px]">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1 ${AVATAR_TONES[0]}`}
          >
            {initials(leg.from_worker_name)}
          </div>
          <div>
            <div className="text-sm font-semibold text-white">
              {firstName(leg.from_worker_name)}
            </div>
            <div className="text-xs text-neutral-500">Releases shift</div>
          </div>
        </div>

        {/* Connector + Shift Detail */}
        <div className="flex flex-1 items-center gap-3">
          <div className="hidden sm:block h-px flex-1 bg-gradient-to-r from-white/[0.08] via-emerald-500/40 to-white/[0.08]" />
          <div className="rounded-xl bg-[#13151B] border border-white/[0.08] px-4 py-2 text-center">
            <div className="text-xs font-medium text-neutral-100">
              {leg.dining_hall} · {leg.station}
            </div>
            <div className="mt-0.5 text-[11px] text-neutral-400 tabular-nums">
              {fmtReadableTime(leg.starts_at, leg.ends_at)} ({leg.duration_hours}h)
            </div>
          </div>
          <div className="hidden sm:flex items-center flex-1">
            <div className="h-px flex-1 bg-gradient-to-r from-white/[0.08] via-emerald-500/40 to-emerald-400/70" />
            <ArrowRight className="h-4 w-4 text-emerald-400 -ml-1 shrink-0" />
          </div>
        </div>

        {/* To Student */}
        <div className="flex items-center gap-3 sm:justify-end min-w-[140px]">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-1 ${AVATAR_TONES[1]}`}
          >
            {initials(leg.to_worker_name)}
          </div>
          <div>
            <div className="text-sm font-semibold text-white">
              {firstName(leg.to_worker_name)}
            </div>
            <div className="text-xs text-emerald-400/90">Picks up</div>
          </div>
        </div>
      </div>
    );
  }

  // 2-Way and 3-Way trade chain: clean horizontal handoff cards connected by luminous arrows
  return (
    <div
      className={`grid gap-3 ${
        cycleLength === 3 ? 'grid-cols-1 lg:grid-cols-3' : 'grid-cols-1 md:grid-cols-2'
      }`}
    >
      {legs.map((leg, idx) => {
        const fromTone = AVATAR_TONES[idx % AVATAR_TONES.length];
        const toTone = AVATAR_TONES[(idx + 1) % AVATAR_TONES.length];

        return (
          <div
            key={`${leg.shift_id}-${idx}`}
            className="relative flex flex-col justify-between rounded-2xl bg-white/[0.025] border border-white/[0.06] p-4 transition-colors hover:border-white/[0.11]"
          >
            {/* Handoff Header: From -> To */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ring-1 ${fromTone}`}
                >
                  {initials(leg.from_worker_name)}
                </span>
                <span className="truncate text-sm font-semibold text-white">
                  {firstName(leg.from_worker_name)}
                </span>
              </div>

              <div className="flex items-center gap-1 text-neutral-500 shrink-0 px-1">
                <span className="h-px w-4 bg-white/[0.16]" />
                <ArrowRight className="h-3.5 w-3.5 text-emerald-400" />
              </div>

              <div className="flex items-center gap-2.5 min-w-0">
                <span className="truncate text-sm font-semibold text-white">
                  {firstName(leg.to_worker_name)}
                </span>
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ring-1 ${toTone}`}
                >
                  {initials(leg.to_worker_name)}
                </span>
              </div>
            </div>

            {/* Shift Detail */}
            <div className="mt-3.5 flex items-baseline justify-between gap-2 border-t border-white/[0.05] pt-3">
              <div className="min-w-0">
                <div className="truncate text-xs font-medium text-neutral-200">
                  {leg.dining_hall} · {leg.station}
                </div>
                <div className="mt-0.5 text-[11px] text-neutral-400 tabular-nums">
                  {fmtReadableTime(leg.starts_at, leg.ends_at)}
                </div>
              </div>
              <span className="shrink-0 text-xs font-medium text-neutral-300 tabular-nums">
                {leg.duration_hours}h
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
