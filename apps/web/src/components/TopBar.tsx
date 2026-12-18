'use client';

import React from 'react';
import { RefreshCw } from 'lucide-react';
import type { ActiveTab } from '@/types/shiftquota';

interface TopBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  solving: boolean;
  onDiscover: () => void;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'board', label: 'Swaps' },
  { id: 'monitor', label: 'Hour Caps' },
  { id: 'benchmarks', label: 'Benchmarks' },
];

export default function TopBar({
  activeTab,
  onTabChange,
  solving,
  onDiscover,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-black/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-6 lg:px-8">
        {/* Bespoke ShiftQuota Geometric Brand Mark + Wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('board')}
          className="group flex items-center gap-2.5 text-left cursor-pointer focus:outline-none"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.06] ring-1 ring-white/[0.12] transition-colors group-hover:bg-white/[0.1]">
            <svg
              viewBox="0 0 24 24"
              className="h-4.5 w-4.5"
              fill="none"
              aria-hidden="true"
            >
              {/* Interlocking orbital trade arcs */}
              <path
                d="M17.5 8.5A6.5 6.5 0 0 0 6.2 7.4"
                stroke="#34D399"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M16.2 5.2L18 8.7L14.3 9.2"
                stroke="#34D399"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M6.5 15.5A6.5 6.5 0 0 0 17.8 16.6"
                stroke="#F5F5F7"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <path
                d="M7.8 18.8L6 15.3L9.7 14.8"
                stroke="#F5F5F7"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="12" r="2" fill="#FBBF24" />
            </svg>
          </span>
          <span className="text-[15px] font-bold tracking-[-0.02em] text-white">
            SHIFT<span className="text-neutral-400 font-semibold">QUOTA</span>
          </span>
        </button>

        {/* Minimalist Centered Navigation */}
        <nav aria-label="Primary" className="flex items-center gap-8">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative py-1 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'text-white'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute -bottom-[21px] left-0 right-0 h-[2px] rounded-full bg-white" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Single Sleek Action Pill */}
        <button
          type="button"
          onClick={onDiscover}
          disabled={solving}
          className="inline-flex items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.06] px-4 py-1.5 text-xs font-medium text-white transition-all hover:border-white/[0.25] hover:bg-white/[0.12] disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-emerald-400 ${solving ? 'animate-spin' : ''}`} />
          <span>{solving ? 'Solving…' : 'Run solver'}</span>
        </button>
      </div>
    </header>
  );
}
