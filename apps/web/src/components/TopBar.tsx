'use client';

import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { ActiveTab } from '@/types/shiftquota';

interface TopBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  socketConnected: boolean;
  solving: boolean;
  lastSolveMs: number | null;
  onDiscover: () => void;
  openCount: number;
  f1Count: number;
}

const TABS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'board', label: 'Swap Cycles & One-Tap Board' },
  { id: 'monitor', label: 'F-1 Hour-Cap Monitor' },
  { id: 'benchmarks', label: 'Benchmarks & Concurrency Proof' },
];

export default function TopBar({
  activeTab,
  onTabChange,
  socketConnected,
  solving,
  lastSolveMs,
  onDiscover,
  openCount,
  f1Count,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto max-w-[1380px] px-6">
        {/* Top row: brand, campus context, live status, solver action */}
        <div className="flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-white">
              <svg
                width="18"
                height="18"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 6.5h9.5m0 0L10.75 3.75M13.5 6.5L10.75 9.25"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M16 13.5H6.5m0 0L9.25 10.75M6.5 13.5l2.75 2.75"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="text-[15px] font-semibold tracking-tight text-slate-900">
                  ShiftQuota
                </span>
                <span className="hidden sm:inline-block h-3.5 w-px bg-slate-200" />
                <span className="hidden sm:inline-block truncate text-xs text-slate-500">
                  Week of Dec 14 · UB Campus Dining (C3, Goodyear, Putnam&apos;s, Crossroads)
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div
              className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600"
              title="Socket.IO real-time board stream"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  socketConnected ? 'bg-emerald-500' : 'bg-slate-400'
                }`}
              />
              <span className="font-mono text-[11px] font-medium text-slate-700">
                {socketConnected ? 'Socket.IO Live' : 'Offline'}
              </span>
            </div>

            {lastSolveMs !== null && (
              <span className="hidden md:inline-block font-mono text-[11px] text-slate-500 tabular-nums">
                Solved in <strong className="font-semibold text-slate-800">{lastSolveMs} ms</strong>
              </span>
            )}

            <button
              type="button"
              onClick={onDiscover}
              disabled={solving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${solving ? 'animate-spin' : ''}`} />
              {solving ? 'Running Solver…' : 'Run Solver'}
            </button>
          </div>
        </div>

        {/* Bottom row: segmented navigation */}
        <div className="flex items-center justify-between gap-4 border-t border-slate-100 py-2">
          <nav
            aria-label="Console views"
            className="inline-flex items-center rounded-lg bg-slate-100 p-0.5"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                  {tab.id === 'board' && openCount > 0 && (
                    <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 tabular-nums">
                      {openCount}
                    </span>
                  )}
                  {tab.id === 'monitor' && f1Count > 0 && (
                    <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600 tabular-nums">
                      {f1Count} F-1
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <p className="hidden lg:block text-[11px] text-slate-500">
            Replaces manual UKG Pro + WhatsApp shift trading · PostgreSQL locked execution
          </p>
        </div>
      </div>
    </header>
  );
}
