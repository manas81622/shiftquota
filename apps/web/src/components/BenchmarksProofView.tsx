'use client';

import React from 'react';
import { CheckCircle2, Lock, Zap } from 'lucide-react';
import { VERIFIED_BENCHMARKS } from '@/types/shiftquota';

export default function BenchmarksProofView() {
  const chartW = 620;
  const chartH = 228;
  const padLeft = 44;
  const padRight = 20;
  const padTop = 28;
  const padBottom = 40;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;
  const yTicks = [0, 25, 50, 75, 100];

  // Hero ring for 100% fill rate
  const radius = 60;
  const circumference = 2 * Math.PI * radius;

  return (
    <div>
      {/* Deep Midnight-Navy Proof Hero Band */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#081326] via-[#0D1C36] to-[#050507] border-b border-white/[0.06] pb-20 pt-11">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(16,185,129,0.13)_0%,transparent_70%)] blur-2xl"
        />

        <div className="relative mx-auto max-w-[1280px] px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="max-w-xl">
              <div className="text-xs font-medium uppercase tracking-wider text-sky-400">
                Verified Benchmarks · SciPy ILP &amp; PostgreSQL
              </div>
              <h1 className="mt-2.5 text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-white">
                Solver &amp; Concurrency Proof
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
                Measured on deterministic UB Campus Dining simulations (40 to 250 staff,
                55% F-1 at 20.0h caps) and live 20-way PostgreSQL transaction race tests.
              </p>
            </div>

            {/* Luminous Circular Ring */}
            <div className="flex items-center gap-6">
              <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
                <svg viewBox="0 0 144 144" className="h-36 w-36 -rotate-90">
                  <defs>
                    <linearGradient id="benchRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#34D399" />
                      <stop offset="100%" stopColor="#60A5FA" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="72"
                    cy="72"
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="11"
                  />
                  <circle
                    cx="72"
                    cy="72"
                    r={radius}
                    fill="none"
                    stroke="url(#benchRingGrad)"
                    strokeWidth="11"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={0}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-3xl font-bold tracking-tight text-white tabular-nums">
                    100%
                  </span>
                  <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                    Fill Rate
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="text-sm font-semibold text-white">100-worker dining pool</div>
                <div className="text-slate-400 tabular-nums">31 / 31 open shifts matched</div>
                <div className="text-emerald-400 font-medium tabular-nums">
                  59.52 ms solve · 0% violations
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Overlapping Elevated Dark Proof Cards */}
      <section className="mx-auto max-w-[1280px] px-6 lg:px-8 -mt-10 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-white/[0.09] bg-[#0C0D10] p-5 shadow-[0_16px_40px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>F-1 Cap Races</span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-white tabular-nums">0</span>
              <span className="text-xs text-neutral-400">
                breaches across 20 concurrent claims
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.09] bg-[#0C0D10] p-5 shadow-[0_16px_40px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-sky-400">
              <Lock className="h-3.5 w-3.5" />
              <span>Deadlock Count</span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-white tabular-nums">0</span>
              <span className="text-xs text-neutral-400">
                in pg_stat_database after lock ordering
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.09] bg-[#0C0D10] p-5 shadow-[0_16px_40px_rgba(0,0,0,0.45)]">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-amber-400">
              <Zap className="h-3.5 w-3.5" />
              <span>3-Way Cycle Lift</span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-3xl font-bold text-white tabular-nums">+12.9%</span>
              <span className="text-xs text-neutral-400">
                77.4% → 90.3% cycle-only fill at 100 staff
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Main Benchmarks Body */}
      <section className="mx-auto max-w-[1280px] px-6 lg:px-8 py-10 space-y-6">
        {/* Multi-Scale Solver Fill-Rate Card */}
        <div className="rounded-3xl border border-white/[0.08] bg-[#0C0D10] p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-lg font-bold tracking-[-0.02em] text-white">
                Multi-Scale Fill Rate &amp; Solve Latency
              </h2>
              <p className="mt-0.5 text-xs text-neutral-400">
                Comparing 2-way swaps, 2+3-way cycles, and full ShiftQuota ILP packing across 40, 100, and 250 workers.
              </p>
            </div>

            <div className="flex items-center gap-4 text-xs text-neutral-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-neutral-700" />
                2-Way
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-sky-400/80" />
                2+3-Way
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
                Full (1+2+3W)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            {/* Dark-Mode SVG Grouped Bar Chart */}
            <div className="lg:col-span-7">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full h-auto block"
                role="img"
                aria-label="Multi-scale solver fill rate comparison"
              >
                {yTicks.map((tick) => {
                  const y = padTop + plotH - (tick / 100) * plotH;
                  return (
                    <g key={tick}>
                      <line
                        x1={padLeft}
                        y1={y}
                        x2={chartW - padRight}
                        y2={y}
                        stroke={tick === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)'}
                        strokeWidth="1"
                      />
                      <text
                        x={padLeft - 10}
                        y={y + 3.5}
                        textAnchor="end"
                        fill="#737373"
                        fontSize="10"
                        fontFamily="var(--font-jetbrains-mono), monospace"
                      >
                        {tick}%
                      </text>
                    </g>
                  );
                })}

                {VERIFIED_BENCHMARKS.map((row, idx) => {
                  const groupWidth = plotW / VERIFIED_BENCHMARKS.length;
                  const groupCenter = padLeft + groupWidth * idx + groupWidth / 2;
                  const barW = 34;
                  const gap = 8;
                  const startX = groupCenter - (barW * 3 + gap * 2) / 2;

                  const bars = [
                    { pct: row.twoWayPct, color: '#3F3F46', labelColor: '#A3A3A3' },
                    { pct: row.twoPlusThreePct, color: '#60A5FA', labelColor: '#93C5FD' },
                    { pct: row.fullPct, color: '#34D399', labelColor: '#6EE7B7' },
                  ];

                  return (
                    <g key={row.workers}>
                      {bars.map((bar, bIdx) => {
                        const h = (bar.pct / 100) * plotH;
                        const x = startX + bIdx * (barW + gap);
                        const y = padTop + plotH - h;
                        return (
                          <g key={bIdx}>
                            <rect
                              x={x}
                              y={y}
                              width={barW}
                              height={h}
                              rx="5"
                              fill={bar.color}
                            />
                            <text
                              x={x + barW / 2}
                              y={y - 7}
                              textAnchor="middle"
                              fill={bar.labelColor}
                              fontSize="9.5"
                              fontWeight="600"
                              fontFamily="var(--font-jetbrains-mono), monospace"
                            >
                              {bar.pct.toFixed(1)}%
                            </text>
                          </g>
                        );
                      })}

                      <text
                        x={groupCenter}
                        y={padTop + plotH + 20}
                        textAnchor="middle"
                        fill="#F5F5F7"
                        fontSize="12"
                        fontWeight="600"
                        fontFamily="var(--font-inter), sans-serif"
                      >
                        {row.workers} workers
                      </text>
                      <text
                        x={groupCenter}
                        y={padTop + plotH + 34}
                        textAnchor="middle"
                        fill="#737373"
                        fontSize="10"
                        fontFamily="var(--font-jetbrains-mono), monospace"
                      >
                        {row.open} open
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Clean Dark Table */}
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.02]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/[0.07] text-[10.5px] uppercase tracking-wider text-neutral-500">
                    <tr>
                      <th className="px-4 py-3">Scale</th>
                      <th className="px-4 py-3 text-right">Filled</th>
                      <th className="px-4 py-3 text-right">Solve</th>
                      <th className="px-4 py-3 text-right">Violations</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05] tabular-nums">
                    {VERIFIED_BENCHMARKS.map((row) => (
                      <tr key={row.workers}>
                        <td className="px-4 py-3 font-medium text-white">
                          {row.workers} staff
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-400">
                          {row.fullCount}/{row.open} ({row.fullPct.toFixed(1)}%)
                        </td>
                        <td className="px-4 py-3 text-right text-neutral-300 font-mono">
                          {row.solveMs.toFixed(1)} ms
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-emerald-400">
                          {row.violations}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* 20-Way PostgreSQL Concurrency Stress Test */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Trial 1 */}
          <div className="rounded-3xl border border-white/[0.08] bg-[#0C0D10] p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-neutral-500">
                  PostgreSQL Stress Test · Trial 1
                </div>
                <h3 className="mt-0.5 text-base font-semibold text-white">
                  F-1 20.0h Cap Race
                </h3>
              </div>
              <span className="rounded-full bg-emerald-500/12 px-3 py-1 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/25">
                0 Cap Breaches
              </span>
            </div>

            <p className="text-xs leading-relaxed text-neutral-400">
              20 concurrent HTTP requests try to assign distinct 2.0h shifts to one F-1
              student already scheduled at <span className="text-white font-medium">18.0h / 20.0h</span>.
            </p>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-neutral-300">20 simultaneous transactions</span>
                <span className="font-mono text-neutral-500 tabular-nums">50.94 ms total</span>
              </div>
              <div className="grid grid-cols-20 gap-1.5">
                {Array.from({ length: 20 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-6 rounded-sm ${
                      idx === 0 ? 'bg-emerald-400' : 'bg-white/[0.09]'
                    }`}
                  />
                ))}
              </div>
              <div className="mt-2.5 flex items-center justify-between text-xs tabular-nums">
                <span className="text-emerald-400 font-medium">1 winner (HTTP 200 · 20.0h)</span>
                <span className="text-neutral-400">19 rejected (HTTP 409)</span>
              </div>
            </div>
          </div>

          {/* Trial 2 */}
          <div className="rounded-3xl border border-white/[0.08] bg-[#0C0D10] p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-neutral-500">
                  PostgreSQL Stress Test · Trial 2
                </div>
                <h3 className="mt-0.5 text-base font-semibold text-white">
                  Double-Booking Race
                </h3>
              </div>
              <span className="rounded-full bg-emerald-500/12 px-3 py-1 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/25">
                0 Double-Bookings
              </span>
            </div>

            <p className="text-xs leading-relaxed text-neutral-400">
              20 eligible dining workers fire simultaneous one-tap claim requests targeting
              the exact same open shift inside NestJS + PostgreSQL.
            </p>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-neutral-300">20 simultaneous transactions</span>
                <span className="font-mono text-neutral-500 tabular-nums">12.24 ms total</span>
              </div>
              <div className="grid grid-cols-20 gap-1.5">
                {Array.from({ length: 20 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-6 rounded-sm ${
                      idx === 0 ? 'bg-emerald-400' : 'bg-white/[0.09]'
                    }`}
                  />
                ))}
              </div>
              <div className="mt-2.5 flex items-center justify-between text-xs tabular-nums">
                <span className="text-emerald-400 font-medium">1 winner (HTTP 200)</span>
                <span className="text-neutral-400">19 rejected (HTTP 409)</span>
              </div>
            </div>
          </div>
        </div>

        {/* 3-Layer Invariant & Deadlock Prevention */}
        <div className="rounded-3xl border border-white/[0.08] bg-[#0C0D10] p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-base font-semibold text-white">
                Deadlock-Free Global Lock Hierarchy
              </h3>
              <p className="mt-0.5 text-xs text-neutral-400">
                Early stress testing caught an AB-BA deadlock between swap_proposals and workers locks — eliminated with strict ascending lock ordering.
              </p>
            </div>
            <span className="font-mono text-xs text-emerald-400">
              workers ASC → shifts ASC → swap_proposals
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                Layer 1 · Schema Guard
              </div>
              <div className="mt-1.5 text-sm font-semibold text-white">
                PostgreSQL CHECK Constraint
              </div>
              <p className="mt-1.5 text-neutral-400 leading-relaxed">
                Enforces <span className="font-mono text-neutral-200">weekly_hour_cap &lt;= 20.00</span> for every F-1 row at the storage engine level.
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                Layer 2 · Solver Filter
              </div>
              <div className="mt-1.5 text-sm font-semibold text-white">
                Feasibility Graph + SciPy ILP
              </div>
              <p className="mt-1.5 text-neutral-400 leading-relaxed">
                Checks station skills, UB class/exam blocks, 8.0h rest gaps, and post-swap hours before packing non-overlapping trades.
              </p>
            </div>

            <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
              <div className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                Layer 3 · Row Locking
              </div>
              <div className="mt-1.5 text-sm font-semibold text-white">
                Ordered SELECT … FOR UPDATE
              </div>
              <p className="mt-1.5 text-neutral-400 leading-relaxed">
                Locks all participating workers and shifts in ascending ID order inside one transaction before re-summing weekly hours.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
