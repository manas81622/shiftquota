'use client';

import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  AuditEntry,
  LiveEvent,
  OpenSwapRequest,
  ShiftItem,
  SwapProposal,
  Worker,
} from '@/types/shiftquota';
import { firstName, fmtShiftWindow } from '@/types/shiftquota';
import CycleFlowDiagram from './CycleFlowDiagram';

interface SwapCyclesViewProps {
  workers: Worker[];
  shifts: ShiftItem[];
  openRequests: OpenSwapRequest[];
  proposals: SwapProposal[];
  auditLog: AuditEntry[];
  liveEvents: LiveEvent[];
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
  executingId,
  postingShiftId,
  onExecute,
  onPostShift,
}: SwapCyclesViewProps) {
  const [proposalFilter, setProposalFilter] = useState<'all' | 'optimal' | '3' | '2' | '1'>('all');
  const [showPostDrawer, setShowPostDrawer] = useState(false);
  const [showLedger, setShowLedger] = useState(false);
  const [hallFilter, setHallFilter] = useState<string>('ALL');

  const count3W = proposals.filter((p) => p.cycle_length === 3).length;
  const count2W = proposals.filter((p) => p.cycle_length === 2).length;
  const count1W = proposals.filter((p) => p.cycle_length === 1).length;
  const f1Workers = workers.filter((w) => w.visaStatus === 'F1');
  const f1Violations = f1Workers.filter((w) => w.scheduledHours > 20.001).length;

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

  const filterTabs: Array<{ id: 'all' | 'optimal' | '3' | '2' | '1'; label: string }> = [
    { id: 'all', label: `All matches (${proposals.length})` },
    { id: 'optimal', label: 'Optimal batch' },
    { id: '3', label: `3-way (${count3W})` },
    { id: '2', label: `2-way (${count2W})` },
    { id: '1', label: `1-way (${count1W})` },
  ];

  return (
    <div>
      {/* Atmospheric Obsidian Hero */}
      <section className="relative overflow-hidden border-b border-white/[0.06]">
        {/* Whisper-soft ambient radial spotlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[780px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.11)_0%,rgba(59,130,246,0.05)_45%,transparent_75%)] blur-2xl"
        />

        <div className="relative mx-auto max-w-[1280px] px-6 lg:px-8 pt-12 pb-11">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            {/* Left Editorial Headline */}
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.03] px-3 py-1 text-xs text-neutral-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                <span>UB Campus Dining · Week of Dec 14</span>
              </div>

              <h1 className="mt-4 text-4xl sm:text-[46px] font-bold tracking-[-0.035em] leading-[1.08] text-white">
                Trade shifts without risking your{' '}
                <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-amber-300 bg-clip-text text-transparent">
                  20-hour cap.
                </span>
              </h1>

              <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-neutral-400">
                Skip the WhatsApp group and manual UKG Pro hunting. ShiftQuota finds
                exam-safe 1-way, 2-way, and 3-way dining swaps and locks them atomically
                in PostgreSQL.
              </p>
            </div>

            {/* Right 3 Elevated Dark Summary Tiles */}
            <div className="lg:col-span-5 grid grid-cols-3 gap-3">
              <div className="rounded-2xl border border-white/[0.08] bg-[#0C0D10]/90 p-4 backdrop-blur-sm">
                <div className="text-2xl sm:text-3xl font-bold tracking-tight text-amber-400 tabular-nums">
                  {openRequests.length}
                </div>
                <div className="mt-1 text-xs text-neutral-400">Open shifts</div>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#0C0D10]/90 p-4 backdrop-blur-sm">
                <div className="text-2xl sm:text-3xl font-bold tracking-tight text-white tabular-nums">
                  {count3W + count2W}
                </div>
                <div className="mt-1 text-xs text-neutral-400">Multi-way trades</div>
              </div>

              <div className="rounded-2xl border border-white/[0.08] bg-[#0C0D10]/90 p-4 backdrop-blur-sm">
                <div className="text-2xl sm:text-3xl font-bold tracking-tight text-emerald-400 tabular-nums">
                  {f1Violations === 0 ? '100%' : `${f1Violations}`}
                </div>
                <div className="mt-1 text-xs text-neutral-400">
                  {f1Violations === 0 ? 'F-1 compliant' : 'Cap alerts'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Swaps Section */}
      <section className="mx-auto max-w-[1280px] px-6 lg:px-8 py-10 space-y-6">
        {/* Section Header + Clean Filter Strip */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-[-0.02em] text-white">
              Ready-to-confirm matches
            </h2>
            <p className="mt-0.5 text-sm text-neutral-400">
              Every proposal clears UB class &amp; exam schedules, 8h rest gaps, and the F-1 20.0h cap.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 rounded-full border border-white/[0.08] bg-[#0C0D10] p-1">
            {filterTabs.map((tab) => {
              const active = proposalFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setProposalFilter(tab.id)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                    active
                      ? 'bg-white text-black'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Spacious Dark Swap Proposal Cards */}
        {filteredProposals.length === 0 ? (
          <div className="rounded-3xl border border-white/[0.08] bg-[#0C0D10] p-12 text-center">
            <p className="text-sm text-neutral-400">
              No matching swap proposals right now. Click{' '}
              <span className="font-medium text-white">Run solver</span> in the top bar
              to scan open shifts.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {filteredProposals.map((proposal) => {
              const examsResolved =
                proposal.compliance_report?.exam_conflicts_resolved ?? 0;
              const complianceRows =
                proposal.compliance_report?.worker_compliance ?? [];
              const isExecuting = executingId === proposal.id;

              const cycleTitle =
                proposal.cycle_length === 3
                  ? '3-way trade cycle'
                  : proposal.cycle_length === 2
                    ? '2-way direct trade'
                    : '1-way shift pickup';

              const cycleDotColor =
                proposal.cycle_length === 3
                  ? 'bg-amber-400'
                  : proposal.cycle_length === 2
                    ? 'bg-sky-400'
                    : 'bg-emerald-400';

              return (
                <article
                  key={proposal.id}
                  className="rounded-3xl border border-white/[0.08] bg-[#0C0D10] p-6 sm:p-7 transition-colors hover:border-white/[0.14]"
                >
                  {/* Card Top Row */}
                  <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-2 text-base font-semibold tracking-[-0.01em] text-white">
                        <span className={`h-2 w-2 rounded-full ${cycleDotColor}`} />
                        {cycleTitle}
                      </span>

                      {proposal.is_optimal_batch && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-500/25">
                          <Sparkles className="h-3 w-3" />
                          Optimal batch
                        </span>
                      )}

                      {examsResolved > 0 && (
                        <span className="text-xs text-neutral-400">
                          · Clears {examsResolved} exam{' '}
                          {examsResolved === 1 ? 'conflict' : 'conflicts'}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onExecute(proposal.id, proposal.cycle_length)}
                      disabled={isExecuting}
                      className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2 text-xs font-semibold text-black transition-all hover:bg-neutral-200 disabled:opacity-50 cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{isExecuting ? 'Confirming…' : 'Confirm swap'}</span>
                    </button>
                  </div>

                  {/* Clean Readable Handoff Flow */}
                  <CycleFlowDiagram
                    cycleLength={proposal.cycle_length}
                    legs={proposal.legs_json}
                  />

                  {/* Calm Bottom Hour-Safety Row */}
                  {complianceRows.length > 0 && (
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4 text-xs">
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-neutral-400">
                        {complianceRows.map((wc) => (
                          <span
                            key={wc.worker_id}
                            className="inline-flex items-center gap-1.5 tabular-nums"
                          >
                            <span className="font-medium text-neutral-200">
                              {firstName(wc.worker_name)}
                            </span>
                            <span>
                              {wc.hours_before.toFixed(1)}h →{' '}
                              <span
                                className={
                                  wc.visa_status === 'F1'
                                    ? 'text-emerald-400 font-medium'
                                    : 'text-neutral-200 font-medium'
                                }
                              >
                                {wc.hours_after.toFixed(1)}h
                              </span>
                            </span>
                            {wc.visa_status === 'F1' && (
                              <span className="text-[11px] text-neutral-500">
                                (F-1 ≤ 20h)
                              </span>
                            )}
                          </span>
                        ))}
                      </div>

                      <span className="inline-flex items-center gap-1.5 text-emerald-400/90 font-medium">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Atomic cap check ready</span>
                      </span>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* Progressive Disclosure Drawers: Post Open Shift + Audit & Live Ledger */}
        <div className="pt-4 space-y-3">
          {/* Drawer 1: Post an Open Shift */}
          <div className="rounded-2xl border border-white/[0.07] bg-[#0C0D10] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowPostDrawer((v) => !v)}
              className="flex w-full items-center justify-between px-6 py-4 text-left transition-colors hover:bg-white/[0.02] cursor-pointer"
            >
              <div>
                <div className="text-sm font-semibold text-white">
                  Campus Dining Schedule · Post an open shift
                </div>
                <div className="mt-0.5 text-xs text-neutral-400">
                  {shifts.length} shifts across C3, Goodyear, Putnam&apos;s, and Crossroads ({openRequests.length} currently open)
                </div>
              </div>
              {showPostDrawer ? (
                <ChevronUp className="h-4 w-4 text-neutral-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-neutral-400" />
              )}
            </button>

            {showPostDrawer && (
              <div className="border-t border-white/[0.06] px-6 py-5 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  {diningHalls.map((hall) => (
                    <button
                      key={hall}
                      type="button"
                      onClick={() => setHallFilter(hall)}
                      className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                        hallFilter === hall
                          ? 'bg-white text-black'
                          : 'bg-white/[0.05] text-neutral-400 hover:text-white'
                      }`}
                    >
                      {hall === 'ALL' ? 'All halls' : hall}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[380px] overflow-y-auto pr-1">
                  {filteredShifts.slice(0, 18).map((s) => {
                    const isOpen = s.status === 'OPEN_FOR_SWAP';
                    return (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-white">
                            {s.worker_name}{' '}
                            <span className="font-normal text-neutral-500">
                              · {s.dining_hall}
                            </span>
                          </div>
                          <div className="mt-0.5 truncate text-[11px] text-neutral-400 tabular-nums">
                            {fmtShiftWindow(s.starts_at, s.ends_at)} · {s.station}
                          </div>
                        </div>

                        {isOpen ? (
                          <span className="shrink-0 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-medium text-amber-300">
                            Open
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={postingShiftId === s.id}
                            onClick={() => onPostShift(s.id)}
                            className="shrink-0 inline-flex items-center gap-1 rounded-full border border-white/[0.14] bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-neutral-200 hover:bg-white/[0.1] disabled:opacity-50 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                            <span>Post</span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Drawer 2: Executed Swaps & Live Event Ledger */}
          <div className="rounded-2xl border border-white/[0.07] bg-[#0C0D10] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowLedger((v) => !v)}
              className="flex w-full items-center justify-between px-6 py-4 text-left transition-colors hover:bg-white/[0.02] cursor-pointer"
            >
              <div>
                <div className="text-sm font-semibold text-white">
                  Transaction Audit Log &amp; Live Stream
                </div>
                <div className="mt-0.5 text-xs text-neutral-400">
                  {auditLog.length} verified atomic swaps · {liveEvents.length} live session events
                </div>
              </div>
              {showLedger ? (
                <ChevronUp className="h-4 w-4 text-neutral-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-neutral-400" />
              )}
            </button>

            {showLedger && (
              <div className="border-t border-white/[0.06] px-6 py-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-3">
                    PostgreSQL Audit Ledger
                  </h3>
                  {auditLog.length === 0 ? (
                    <p className="text-xs text-neutral-500">
                      No swaps executed yet in this session.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {auditLog.slice(0, 6).map((entry) => (
                        <div
                          key={entry.id}
                          className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-white">
                              {entry.cycle_length}-way atomic swap
                            </span>
                            <span className="text-emerald-400 font-medium">
                              Verified
                            </span>
                          </div>
                          <div className="mt-1 text-neutral-400">
                            {entry.legs_json
                              .map(
                                (l) =>
                                  `${firstName(l.from_worker_name)} → ${firstName(l.to_worker_name)}`,
                              )
                              .join(' · ')}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-3">
                    Socket.IO Event Stream
                  </h3>
                  {liveEvents.length === 0 ? (
                    <p className="text-xs text-neutral-500">
                      Waiting for solver or swap events…
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {liveEvents.slice(0, 8).map((ev) => (
                        <div
                          key={ev.id}
                          className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.02] px-3 py-2 text-xs"
                        >
                          <span className="text-neutral-300 truncate">{ev.message}</span>
                          <span className="shrink-0 font-mono text-[11px] text-neutral-500 tabular-nums">
                            {ev.timestamp}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
