'use client';

import React, { useMemo, useState } from 'react';
import type { Worker } from '@/types/shiftquota';
import { fmtBlockTime } from '@/types/shiftquota';

interface HourCapMonitorViewProps {
  workers: Worker[];
}

export default function HourCapMonitorView({ workers }: HourCapMonitorViewProps) {
  const [filter, setFilter] = useState<'all' | 'f1' | 'domestic' | 'near'>('all');

  const f1Workers = useMemo(() => workers.filter((w) => w.visaStatus === 'F1'), [workers]);
  const atCapCount = useMemo(
    () => f1Workers.filter((w) => w.scheduledHours >= 20).length,
    [f1Workers],
  );
  const approachingCount = useMemo(
    () => f1Workers.filter((w) => w.scheduledHours >= 18 && w.scheduledHours < 20).length,
    [f1Workers],
  );
  const safeHeadroomCount = useMemo(
    () => f1Workers.filter((w) => w.scheduledHours < 18).length,
    [f1Workers],
  );

  const filtered = useMemo(() => {
    const list = workers.filter((w) => {
      if (filter === 'f1') return w.visaStatus === 'F1';
      if (filter === 'domestic') return w.visaStatus === 'DOMESTIC';
      if (filter === 'near') return w.visaStatus === 'F1' && w.scheduledHours >= 18;
      return true;
    });
    return [...list].sort((a, b) => {
      if (a.visaStatus !== b.visaStatus) return a.visaStatus === 'F1' ? -1 : 1;
      return b.scheduledHours - a.scheduledHours;
    });
  }, [workers, filter]);

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">F-1 International Staff</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {f1Workers.length}
            </span>
            <span className="text-xs text-slate-500">20.0h/wk statutory cap</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">At 20.0h Hard Cap</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-rose-700 tabular-nums">
              {atCapCount}
            </span>
            <span className="text-xs text-slate-500">net-zero swaps only</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Approaching Cap (18–19.9h)</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-amber-700 tabular-nums">
              {approachingCount}
            </span>
            <span className="text-xs text-slate-500">limited pickup headroom</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Safe Headroom (&lt; 18.0h)</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {safeHeadroomCount}
            </span>
            <span className="text-xs text-slate-500">eligible for 1-way pickups</span>
          </div>
        </div>
      </section>

      {/* Worker Compliance Table */}
      <section className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Weekly Hour-Cap &amp; Academic Conflict Monitor
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Enforced at three layers: PostgreSQL CHECK constraint, Python solver pre-filter, and row-locked swap execution.
            </p>
          </div>

          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {(
              [
                ['all', `All (${workers.length})`],
                ['f1', `F-1 (${f1Workers.length})`],
                ['near', 'Near / At Cap'],
                ['domestic', 'Domestic'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-md px-2.5 py-1 font-medium transition cursor-pointer ${
                  filter === key
                    ? 'bg-white text-slate-900 shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-medium uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-2.5">Student Worker</th>
                <th className="px-4 py-2.5">Visa Cap</th>
                <th className="px-4 py-2.5 w-72">Weekly Hours vs. Legal Limit</th>
                <th className="px-4 py-2.5">Qualified Stations</th>
                <th className="px-5 py-2.5">UB Class &amp; Exam Blocks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((worker) => {
                const isF1 = worker.visaStatus === 'F1';
                const cap = Number(worker.weeklyHourCap);
                const hrs = Number(worker.scheduledHours);
                const rem = Math.max(0, cap - hrs);
                // Scale bar on a unified 28h track so the 20.0h F-1 legal limit marker aligns vertically across rows
                const scaleMax = 28;
                const fillPct = Math.min(100, (hrs / scaleMax) * 100);
                const f1MarkerPct = (20 / scaleMax) * 100;
                const capMarkerPct = (cap / scaleMax) * 100;

                let barColor = 'bg-emerald-600';
                let statusText = 'Safe headroom';
                let statusClass = 'text-emerald-700';

                if (isF1 && hrs >= 20) {
                  barColor = 'bg-rose-600';
                  statusText = '20.0h cap reached';
                  statusClass = 'text-rose-700';
                } else if (isF1 && hrs >= 18) {
                  barColor = 'bg-amber-500';
                  statusText = `${rem.toFixed(1)}h left before cap`;
                  statusClass = 'text-amber-700';
                } else if (!isF1) {
                  barColor = 'bg-slate-600';
                  statusText = `${rem.toFixed(1)}h available`;
                  statusClass = 'text-slate-600';
                } else {
                  statusText = `${rem.toFixed(1)}h headroom`;
                }

                return (
                  <tr key={worker.id} className="hover:bg-slate-50/60 align-top">
                    <td className="px-5 py-3 whitespace-nowrap">
                      <div className="font-medium text-slate-900">{worker.name}</div>
                      <div className="text-[11px] text-slate-500">{worker.email}</div>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      {isF1 ? (
                        <span className="inline-flex items-center rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-800">
                          F-1 · 20.0h
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-600">
                          Dom · {cap.toFixed(0)}.0h
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-baseline justify-between gap-2 mb-1.5">
                        <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {hrs.toFixed(1)}h{' '}
                          <span className="font-normal text-slate-400">/ {cap.toFixed(1)}h</span>
                        </span>
                        <span className={`text-[11px] font-medium ${statusClass}`}>
                          {statusText}
                        </span>
                      </div>

                      <div className="relative h-2.5 w-full rounded-full bg-slate-100 overflow-visible">
                        <div
                          className={`h-full rounded-full transition-all ${barColor}`}
                          style={{ width: `${fillPct}%` }}
                        />
                        {/* 20.0h F-1 Legal Limit Marker */}
                        {isF1 ? (
                          <div
                            className="absolute -top-1 -bottom-1 w-0.5 bg-rose-600"
                            style={{ left: `${f1MarkerPct}%` }}
                            title="20.0h F-1 legal weekly cap"
                          />
                        ) : (
                          <div
                            className="absolute -top-0.5 -bottom-0.5 w-px bg-slate-400"
                            style={{ left: `${capMarkerPct}%` }}
                            title={`${cap}h domestic cap`}
                          />
                        )}
                      </div>
                      <div className="relative mt-1 h-3.5 font-mono text-[9.5px] text-slate-400 tabular-nums">
                        <span className="absolute left-0">0h</span>
                        <span
                          className={`absolute -translate-x-1/2 ${isF1 ? 'text-rose-600 font-medium' : 'text-slate-400'}`}
                          style={{ left: `${f1MarkerPct}%` }}
                        >
                          20h Cap
                        </span>
                        <span className="absolute right-0">28h</span>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {worker.qualifications.map((q) => (
                          <span
                            key={q}
                            className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10.5px] font-medium text-slate-700"
                          >
                            {q}
                          </span>
                        ))}
                      </div>
                    </td>

                    <td className="px-5 py-3">
                      {worker.classBlocks.length === 0 ? (
                        <span className="text-[11px] text-slate-400">No blocks recorded</span>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {worker.classBlocks.map((b) => (
                            <span
                              key={b.id}
                              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10.5px] ${
                                b.kind === 'EXAM'
                                  ? 'border-amber-200 bg-amber-50 text-amber-900 font-medium'
                                  : 'border-slate-200 bg-white text-slate-600'
                              }`}
                            >
                              <span>{b.course_code}</span>
                              {b.kind === 'EXAM' && (
                                <span className="text-[9.5px] uppercase tracking-wide text-amber-700">
                                  EXAM
                                </span>
                              )}
                              <span className="text-slate-400">·</span>
                              <span>
                                {fmtBlockTime(b.starts_at, b.ends_at)}
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
