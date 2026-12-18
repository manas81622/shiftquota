'use client';

import React from 'react';
import { VERIFIED_BENCHMARKS } from '@/types/shiftquota';

export default function BenchmarksProofView() {
  // SVG grouped bar chart dimensions
  const chartW = 640;
  const chartH = 216;
  const padLeft = 48;
  const padRight = 24;
  const padTop = 28;
  const padBottom = 38;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;

  const yTicks = [0, 25, 50, 75, 100];

  return (
    <div className="space-y-4">
      {/* Section 1: Multi-Scale Solver Fill-Rate Benchmark */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Deterministic UB Dining Simulation Benchmark
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Measured via <code className="font-mono text-slate-700">services/solver-service/benchmark.py</code> across 40, 100, and 250 workers with 55% F-1 staff at 20.0h caps.
            </p>
          </div>

          <div className="flex items-center gap-4 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-slate-300" />
              2-Way Only
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-slate-600" />
              2+3-Way Cycles
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
              Full ShiftQuota (1+2+3W)
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 px-5 py-3.5 items-center">
          {/* Grouped Bar Chart SVG */}
          <div className="lg:col-span-7">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-auto block"
              role="img"
              aria-label="Grouped bar chart comparing 2-Way, 2+3-Way, and Full ShiftQuota fill rates across 40, 100, and 250 workers"
            >
              {/* Horizontal Gridlines & Y Labels */}
              {yTicks.map((tick) => {
                const y = padTop + plotH - (tick / 100) * plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartW - padRight}
                      y2={y}
                      stroke={tick === 0 ? '#CBD5E1' : '#F1F5F9'}
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 10}
                      y={y + 3.5}
                      textAnchor="end"
                      fill="#64748B"
                      fontSize="10"
                      fontFamily="var(--font-jetbrains-mono), monospace"
                    >
                      {tick}%
                    </text>
                  </g>
                );
              })}

              {/* Bar Groups */}
              {VERIFIED_BENCHMARKS.map((row, idx) => {
                const groupWidth = plotW / VERIFIED_BENCHMARKS.length;
                const groupCenter = padLeft + groupWidth * idx + groupWidth / 2;
                const barW = 34;
                const gap = 8;
                const startX = groupCenter - (barW * 3 + gap * 2) / 2;

                const bars = [
                  { pct: row.twoWayPct, color: '#CBD5E1', labelColor: '#475569' },
                  { pct: row.twoPlusThreePct, color: '#475569', labelColor: '#334155' },
                  { pct: row.fullPct, color: '#059669', labelColor: '#047857' },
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
                            rx="3"
                            fill={bar.color}
                          />
                          <text
                            x={x + barW / 2}
                            y={y - 6}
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
                      y={padTop + plotH + 18}
                      textAnchor="middle"
                      fill="#0F172A"
                      fontSize="11.5"
                      fontWeight="600"
                      fontFamily="var(--font-inter), sans-serif"
                    >
                      {row.workers} workers
                    </text>
                    <text
                      x={groupCenter}
                      y={padTop + plotH + 32}
                      textAnchor="middle"
                      fill="#64748B"
                      fontSize="10"
                      fontFamily="var(--font-jetbrains-mono), monospace"
                    >
                      {row.open} open shifts
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Exact Latency & Invariant Table */}
          <div className="lg:col-span-5 overflow-x-auto">
            <table className="w-full text-left text-xs border border-slate-200 rounded-lg overflow-hidden">
              <thead className="bg-slate-50 border-b border-slate-200 text-[10.5px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3 py-2">Scale</th>
                  <th className="px-3 py-2 text-right">Full Fill</th>
                  <th className="px-3 py-2 text-right">Solve</th>
                  <th className="px-3 py-2 text-right">ILP</th>
                  <th className="px-3 py-2 text-right">Violations</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {VERIFIED_BENCHMARKS.map((row) => (
                  <tr key={row.workers}>
                    <td className="px-3 py-2.5 font-sans font-medium text-slate-900">
                      {row.workers} workers
                      <div className="font-mono text-[10px] font-normal text-slate-500">
                        {row.open} open
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-emerald-700">
                      {row.fullCount}/{row.open} ({row.fullPct.toFixed(1)}%)
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-700">
                      {row.solveMs.toFixed(2)} ms
                    </td>
                    <td className="px-3 py-2.5 text-right text-slate-500">
                      {row.ilpMs.toFixed(2)} ms
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-emerald-700">
                      {row.violations}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <p className="mt-3 text-[11px] text-slate-500 leading-relaxed">
              At 100 workers, adding 3-way cycles lifts cycle-only fill rate from{' '}
              <span className="font-mono text-slate-800">77.4%</span> to{' '}
              <span className="font-mono text-slate-800">90.3%</span>, and combining 1-way pickups with 2-way/3-way ILP packing reaches{' '}
              <span className="font-mono text-emerald-700 font-medium">100.0%</span> in{' '}
              <span className="font-mono text-slate-800">59.52 ms</span>.
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Live 20-Way PostgreSQL Concurrency Stress Test */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Trial 1: F-1 Cap Race */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="font-mono text-[10.5px] uppercase tracking-wider text-slate-500">
                PostgreSQL Stress Test · Trial 1
              </div>
              <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                F-1 20.0h Cap Race (20 Concurrent 2.0h Pickups)
              </h3>
            </div>
            <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
              0 Cap Breaches
            </span>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            20 simultaneous HTTP requests attempt to assign distinct 2.0h open shifts to one F-1 worker already scheduled at{' '}
            <span className="font-mono font-medium text-slate-900">18.0h / 20.0h</span>.
          </p>

          {/* Visual 20-request outcome strip */}
          <div>
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="font-medium text-slate-700">20 Simultaneous Requests</span>
              <span className="font-mono text-slate-500 tabular-nums">50.94 ms total</span>
            </div>
            <div className="grid grid-cols-20 gap-1">
              {Array.from({ length: 20 }).map((_, idx) => (
                <div
                  key={idx}
                  title={idx === 0 ? 'HTTP 200 · Winner (20.00h)' : 'HTTP 409 · Conflict Rejected'}
                  className={`h-6 rounded-xs ${
                    idx === 0 ? 'bg-emerald-600' : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between font-mono text-[11px] tabular-nums">
              <span className="text-emerald-700 font-semibold">1 Winner (HTTP 200 · 20.00h)</span>
              <span className="text-slate-600">19 Rejected (HTTP 409 Conflict)</span>
            </div>
          </div>
        </div>

        {/* Trial 2: Double-Booking Race */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="font-mono text-[10.5px] uppercase tracking-wider text-slate-500">
                PostgreSQL Stress Test · Trial 2
              </div>
              <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                Double-Booking Race (20 Workers Claim Same Shift)
              </h3>
            </div>
            <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-800">
              0 Double-Bookings
            </span>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            20 distinct eligible workers fire concurrent one-tap claim requests targeting the exact same open dining shift inside NestJS + PostgreSQL.
          </p>

          <div>
            <div className="flex items-center justify-between text-[11px] mb-1.5">
              <span className="font-medium text-slate-700">20 Simultaneous Requests</span>
              <span className="font-mono text-slate-500 tabular-nums">12.24 ms total</span>
            </div>
            <div className="grid grid-cols-20 gap-1">
              {Array.from({ length: 20 }).map((_, idx) => (
                <div
                  key={idx}
                  title={idx === 0 ? 'HTTP 200 · Winner' : 'HTTP 409 · Conflict Rejected'}
                  className={`h-6 rounded-xs ${
                    idx === 0 ? 'bg-emerald-600' : 'bg-slate-200'
                  }`}
                />
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between font-mono text-[11px] tabular-nums">
              <span className="text-emerald-700 font-semibold">1 Winner (HTTP 200)</span>
              <span className="text-slate-600">19 Rejected (HTTP 409 Conflict)</span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Deadlock Prevention & Defense-in-Depth */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Deadlock-Free Global Lock Hierarchy &amp; 3-Layer Invariant
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Initial stress testing exposed an AB-BA deadlock between <code className="font-mono">swap_proposals</code> and <code className="font-mono">workers</code> row locks, fixed by enforcing a strict acquisition order.
            </p>
          </div>
          <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-slate-800">
            pg_stat_database.deadlocks = 0
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="font-mono text-[10.5px] font-semibold text-slate-500">
              LAYER 1 · SCHEMA GUARD
            </div>
            <div className="mt-1 font-semibold text-slate-900">PostgreSQL CHECK Constraint</div>
            <p className="mt-1 text-slate-600 leading-relaxed">
              <code className="font-mono text-[11px] text-slate-800">
                (visa_status = &apos;F1&apos; AND weekly_hour_cap &lt;= 20.00)
              </code>{' '}
              rejects invalid F-1 caps at the storage engine level.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="font-mono text-[10.5px] font-semibold text-slate-500">
              LAYER 2 · SOLVER PRE-FILTER
            </div>
            <div className="mt-1 font-semibold text-slate-900">Graph Feasibility + SciPy ILP</div>
            <p className="mt-1 text-slate-600 leading-relaxed">
              Every 1W/2W/3W edge checks station skills, UB class/exam blocks, 8.0h rest gaps, and post-swap weekly hours before ILP packing.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="font-mono text-[10.5px] font-semibold text-slate-500">
              LAYER 3 · LOCK ORDERING
            </div>
            <div className="mt-1 font-semibold text-slate-900">
              workers ASC → shifts ASC → proposals
            </div>
            <p className="mt-1 text-slate-600 leading-relaxed">
              All participants and shifts are locked with <code className="font-mono text-[11px]">SELECT ... FOR UPDATE</code> in ascending ID order before re-summing weekly hours.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
