'use client';

import React, { useMemo, useState } from 'react';
import { Check, Clock, Lock, Plus, Radio, ShieldCheck } from 'lucide-react';
import type {
  AuditEntry,
  LiveEvent,
  OpenSwapRequest,
  ShiftItem,
  SwapProposal,
  Worker,
} from '@/types/shiftquota';
import { fmtShiftWindow } from '@/types/shiftquota';
import CycleFlowDiagram from './CycleFlowDiagram';

interface SwapCyclesViewProps {
  workers: Worker[];
  shifts: ShiftItem[];
  openRequests: OpenSwapRequest[];
  proposals: SwapProposal[];
  auditLog: AuditEntry[];
  liveEvents: LiveEvent[];
  socketConnected: boolean;
  executingId: number | null;
  postingShiftId: number | null;
  onExecute: (proposalId: number, cycleLength: number) => void;
  onPostShift: (shiftId: number) => void;
}

export default function SwapCyclesView({
  workers,
  shifts,
  openRequests,
  proposals,
  auditLog,
  liveEvents,
  socketConnected,
  executingId,
  postingShiftId,
  onExecute,
  onPostShift,
}: SwapCyclesViewProps) {
  const [proposalFilter, setProposalFilter] = useState<'all' | 'optimal' | '3' | '2' | '1'>('all');
  const [hallFilter, setHallFilter] = useState<string>('ALL');

  const count1W = proposals.filter((p) => p.cycle_length === 1).length;
  const count2W = proposals.filter((p) => p.cycle_length === 2).length;
  const count3W = proposals.filter((p) => p.cycle_length === 3).length;
  const f1Workers = workers.filter((w) => w.visaStatus === 'F1');
  const f1Violations = f1Workers.filter((w) => w.scheduledHours > 20.001).length;

  // Sort proposals so 3-way and 2-way ILP optimal cycles appear first
  const filteredProposals = useMemo(() => {
    const list = proposals.filter((p) => {
      if (proposalFilter === 'optimal') return p.is_optimal_batch;
      if (proposalFilter === '3') return p.cycle_length === 3;
      if (proposalFilter === '2') return p.cycle_length === 2;
      if (proposalFilter === '1') return p.cycle_length === 1;
      return true;
    });
    return [...list].sort((a, b) => {
      if (b.cycle_length !== a.cycle_length) return b.cycle_length - a.cycle_length;
      if (a.is_optimal_batch !== b.is_optimal_batch) return a.is_optimal_batch ? -1 : 1;
      return b.priority_score - a.priority_score;
    });
  }, [proposals, proposalFilter]);

  const diningHalls = useMemo(
    () => ['ALL', ...Array.from(new Set(shifts.map((s) => s.dining_hall)))],
    [shifts],
  );

  const filteredShifts = useMemo(() => {
    const list =
      hallFilter === 'ALL'
        ? shifts
        : shifts.filter((s) => s.dining_hall === hallFilter);
    return [...list].sort((a, b) => {
      if (a.status === 'OPEN_FOR_SWAP' && b.status !== 'OPEN_FOR_SWAP') return -1;
      if (b.status === 'OPEN_FOR_SWAP' && a.status !== 'OPEN_FOR_SWAP') return 1;
      return new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime();
    });
  }, [shifts, hallFilter]);

  return (
    <div className="space-y-6">
      {/* KPI Summary Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Open Shift Requests</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {openRequests.length}
            </span>
            <span className="text-xs text-slate-500">
              across {Math.max(1, diningHalls.length - 1)} dining halls
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">Valid 1-Way Pickups</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {count1W}
            </span>
            <span className="text-xs text-slate-500">free + station-qualified</span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">2-Way &amp; 3-Way Trade Cycles</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {count2W + count3W}
            </span>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {count3W} 3-way · {count2W} 2-way
            </span>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="text-xs font-medium text-slate-500">F-1 20h Cap Compliance</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {f1Violations === 0 ? '100%' : 'ALERT'}
            </span>
            <span className="text-xs text-slate-500">
              {f1Violations} violations · {f1Workers.length} F-1 staff
            </span>
          </div>
        </div>
      </section>

      {/* Main 2-column Operations Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Trade Cycles + Open Shift Board */}
        <div className="lg:col-span-8 space-y-6">
          {/* Discovered Trade Cycles */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Discovered Swap Chains &amp; Pickups
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Every candidate is pre-checked against UB class/exam blocks, 8h rest gaps, and the 20.0h F-1 weekly cap.
                </p>
              </div>

              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
                {(
                  [
                    ['all', `All (${proposals.length})`],
                    ['optimal', 'ILP Optimal'],
                    ['3', `3-Way (${count3W})`],
                    ['2', `2-Way (${count2W})`],
                    ['1', `1-Way (${count1W})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setProposalFilter(key)}
                    className={`rounded-md px-2.5 py-1 font-medium transition cursor-pointer ${
                      proposalFilter === key
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-slate-200">
              {filteredProposals.length === 0 ? (
                <div className="px-5 py-10 text-center text-sm text-slate-500">
                  No swap proposals match this filter. Click <strong className="text-slate-800">Run Solver</strong> in the header to scan open requests.
                </div>
              ) : (
                filteredProposals.slice(0, 6).map((proposal) => {
                  const isExecuting = executingId === proposal.id;
                  const cycleTitle =
                    proposal.cycle_length === 3
                      ? '3-Way Trade Cycle'
                      : proposal.cycle_length === 2
                      ? '2-Way Swap'
                      : '1-Way Eligible Pickup';

                  return (
                    <div key={proposal.id} className="p-5 hover:bg-slate-50/50 transition">
                      {/* Proposal Card Header */}
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            #{proposal.id}
                          </span>
                          <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-800">
                            {cycleTitle}
                          </span>
                          {proposal.is_optimal_batch && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                              <Check className="h-3 w-3" />
                              ILP Optimal Batch
                            </span>
                          )}
                          {(proposal.compliance_report?.exam_conflicts_resolved ?? 0) > 0 && (
                            <span className="text-[11px] text-slate-500">
                              · Clears {proposal.compliance_report.exam_conflicts_resolved}{' '}
                              {proposal.compliance_report.exam_conflicts_resolved === 1 ? 'exam conflict' : 'exam conflicts'}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onExecute(proposal.id, proposal.cycle_length)}
                          disabled={isExecuting}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white shadow-2xs transition hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          {isExecuting ? 'Executing TX…' : 'Execute Atomic Swap'}
                        </button>
                      </div>

                      {/* Directed Cycle Flow Diagram */}
                      <div className="rounded-lg border border-slate-200/80 bg-[#F8FAFC] p-2">
                        <CycleFlowDiagram
                          cycleLength={proposal.cycle_length}
                          legs={proposal.legs_json}
                          compliance={proposal.compliance_report?.worker_compliance}
                        />
                      </div>

                      {/* Compliance Footer Strip */}
                      {proposal.compliance_report?.worker_compliance && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            All constraints passed
                          </span>
                          {proposal.compliance_report.worker_compliance.map((wc) => (
                            <span key={wc.worker_id} className="font-mono tabular-nums">
                              {wc.worker_name.split(' ')[0]}:{' '}
                              <span className="text-slate-900 font-medium">
                                {wc.hours_before.toFixed(1)}h→{wc.hours_after.toFixed(1)}h
                              </span>
                              <span className="text-slate-400">
                                /{wc.effective_cap.toFixed(0)}h
                              </span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Open Shift Board & Dining Hall Schedule */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  UB Campus Dining Shift Board
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Post any assigned shift to trigger 1-way, 2-way, and 3-way matching.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {diningHalls.map((hall) => (
                  <button
                    key={hall}
                    type="button"
                    onClick={() => setHallFilter(hall)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                      hallFilter === hall
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                    }`}
                  >
                    {hall === 'ALL' ? 'All Halls' : hall}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5">Worker</th>
                    <th className="px-4 py-2.5">Hall &amp; Station</th>
                    <th className="px-4 py-2.5">Window (EST)</th>
                    <th className="px-4 py-2.5 text-right">Hrs</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredShifts.slice(0, 12).map((shift) => {
                    const isOpen = shift.status === 'OPEN_FOR_SWAP';
                    return (
                      <tr key={shift.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">
                          {shift.worker_name}
                          <span
                            className={`ml-1.5 inline-block rounded px-1.5 py-0.5 font-mono text-[10px] ${
                              shift.visa_status === 'F1'
                                ? 'bg-slate-100 text-slate-700'
                                : 'bg-slate-50 text-slate-500'
                            }`}
                          >
                            {shift.visa_status === 'F1' ? 'F-1' : 'Dom'}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                          <span className="font-medium text-slate-900">{shift.station}</span>
                          <span className="text-slate-400"> · </span>
                          <span>{shift.dining_hall}</span>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                          {fmtShiftWindow(shift.starts_at, shift.ends_at)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-slate-800 tabular-nums">
                          {Number(shift.duration_hours).toFixed(1)}h
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          {isOpen ? (
                            <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                              Open for Swap
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                              Assigned
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          {isOpen ? (
                            <span className="text-[11px] text-slate-400">In solver queue</span>
                          ) : (
                            <button
                              type="button"
                              disabled={postingShiftId === shift.id}
                              onClick={() => onPostShift(shift.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                            >
                              <Plus className="h-3 w-3" />
                              Post
                            </button>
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

        {/* Right Rail: Live Socket.IO Stream + Immutable Audit Log */}
        <aside className="lg:col-span-4 space-y-5">
          {/* Open Requests Quick List */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Active Open Requests
              </h3>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {openRequests.length} open
              </span>
            </div>
            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
              {openRequests.length === 0 ? (
                <div className="px-4 py-6 text-xs text-slate-500 text-center">
                  All open shifts covered.
                </div>
              ) : (
                openRequests.map((req) => (
                  <div key={req.id} className="px-4 py-2.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-900">{req.requester_name}</span>
                      <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                        {Number(req.duration_hours).toFixed(1)}h
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-600">
                      {req.station} · {req.dining_hall}
                    </div>
                    <div className="mt-0.5 font-mono text-[10.5px] text-slate-500">
                      {fmtShiftWindow(req.starts_at, req.ends_at)}
                    </div>
                    {req.note && (
                      <div className="mt-1 text-[11px] text-slate-500 italic">
                        &ldquo;{req.note}&rdquo;
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Live Socket.IO Stream */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="flex items-center gap-2">
                <Radio className="h-3.5 w-3.5 text-slate-500" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  Live Stream
                </h3>
              </div>
              <span
                className={`font-mono text-[10.5px] font-medium ${
                  socketConnected ? 'text-emerald-700' : 'text-slate-400'
                }`}
              >
                {socketConnected ? 'CONNECTED' : 'DISCONNECTED'}
              </span>
            </div>
            <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {liveEvents.length === 0 ? (
                <div className="px-4 py-5 text-xs text-slate-500">
                  Waiting for board events…
                </div>
              ) : (
                liveEvents.slice(0, 8).map((ev) => (
                  <div key={ev.id} className="px-4 py-2 text-xs flex items-start gap-2.5">
                    <span className="font-mono text-[10px] text-slate-400 shrink-0 pt-0.5 tabular-nums">
                      {ev.timestamp}
                    </span>
                    <span className="text-slate-700 leading-snug">{ev.message}</span>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* Immutable swap_audit_log */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div className="flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-slate-500" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  swap_audit_log
                </h3>
              </div>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {auditLog.length} tx
              </span>
            </div>
            <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
              {auditLog.length === 0 ? (
                <div className="px-4 py-6 text-xs text-slate-500">
                  No swaps executed yet in this week&apos;s audit log. Execute any chain on the left to record an atomic transaction.
                </div>
              ) : (
                auditLog.slice(0, 6).map((entry) => (
                  <div key={entry.id} className="px-4 py-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-slate-900">
                        {entry.cycle_length}-Way Atomic Swap
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-emerald-700">
                        <Check className="h-3 w-3" />
                        Verified
                      </span>
                    </div>
                    <div className="font-mono text-[10.5px] text-slate-500">
                      TX #{entry.id} ·{' '}
                      {new Date(entry.executed_at).toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                        timeZone: 'America/New_York',
                      })}{' '}
                      EST
                    </div>
                    {entry.worker_hours_snapshot && (
                      <div className="flex flex-wrap gap-x-2.5 gap-y-0.5 pt-0.5 font-mono text-[10.5px] text-slate-600">
                        {entry.worker_hours_snapshot.map((w) => (
                          <span key={w.worker_id}>
                            {w.worker_name.split(' ')[0]} {w.hours_before.toFixed(1)}→
                            {w.hours_after.toFixed(1)}h
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
