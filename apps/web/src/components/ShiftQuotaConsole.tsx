'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import type {
  ActiveTab,
  AuditEntry,
  LiveEvent,
  OpenSwapRequest,
  ShiftItem,
  SwapProposal,
  Worker,
} from '@/types/shiftquota';
import TopBar from './TopBar';
import SwapCyclesView from './SwapCyclesView';
import HourCapMonitorView from './HourCapMonitorView';
import BenchmarksProofView from './BenchmarksProofView';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4003';

export default function ShiftQuotaConsole() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('board');

  const [workers, setWorkers] = useState<Worker[]>([]);
  const [shifts, setShifts] = useState<ShiftItem[]>([]);
  const [openRequests, setOpenRequests] = useState<OpenSwapRequest[]>([]);
  const [proposals, setProposals] = useState<SwapProposal[]>([]);
  const [auditLog, setAuditLog] = useState<AuditEntry[]>([]);
  const [liveEvents, setLiveEvents] = useState<LiveEvent[]>([]);

  const [socketConnected, setSocketConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [solving, setSolving] = useState(false);
  const [executingId, setExecutingId] = useState<number | null>(null);
  const [postingShiftId, setPostingShiftId] = useState<number | null>(null);
  const [lastSolveMs, setLastSolveMs] = useState<number | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const pushEvent = useCallback((type: LiveEvent['type'], message: string) => {
    setLiveEvents((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type,
        message,
        timestamp: new Date().toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
          timeZone: 'America/New_York',
        }),
      },
      ...prev.slice(0, 19),
    ]);
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [wRes, sRes, pRes, aRes] = await Promise.all([
        fetch(`${API_URL}/workers`),
        fetch(`${API_URL}/shifts`),
        fetch(`${API_URL}/swaps/proposals`),
        fetch(`${API_URL}/swaps/audit`),
      ]);
      if (wRes.ok) setWorkers(await wRes.json());
      if (sRes.ok) {
        const sData = await sRes.json();
        setShifts(sData.shifts || []);
        setOpenRequests(sData.openSwapRequests || []);
      }
      if (pRes.ok) setProposals(await pRes.json());
      if (aRes.ok) setAuditLog(await aRes.json());
    } catch {
      showToast('err', `Could not reach ShiftQuota API at ${API_URL}`);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const socket: Socket = io(API_URL, {
      transports: ['websocket', 'polling'],
    });
    socket.on('connect', () => {
      setSocketConnected(true);
      pushEvent('socket', 'Connected to ShiftQuota Socket.IO stream');
    });
    socket.on('disconnect', () => setSocketConnected(false));
    socket.on('swap:board_updated', (payload: { action?: string }) => {
      pushEvent('board', `Board updated (${payload.action || 'change'})`);
      loadAll();
    });
    socket.on(
      'swap:proposals_updated',
      (payload: { count?: number; solveLatencyMs?: number }) => {
        if (typeof payload.solveLatencyMs === 'number') {
          setLastSolveMs(payload.solveLatencyMs);
        }
        pushEvent(
          'solver',
          `Solver discovered ${payload.count ?? 0} compliant proposals in ${payload.solveLatencyMs ?? '?'} ms`,
        );
        loadAll();
      },
    );
    socket.on(
      'swap:executed',
      (payload: { proposalId?: number; cycleLength?: number }) => {
        pushEvent(
          'executed',
          `Executed ${payload.cycleLength}-way atomic swap (Proposal #${payload.proposalId})`,
        );
        loadAll();
      },
    );
    return () => {
      socket.disconnect();
    };
  }, [loadAll, pushEvent]);

  const handleDiscover = async () => {
    setSolving(true);
    try {
      const res = await fetch(`${API_URL}/swaps/discover`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Solver failed');
      setLastSolveMs(data.solve_latency_ms);
      showToast(
        'ok',
        `Found ${data.stats.direct_pickups_found} 1-way, ${data.stats.two_way_cycles_found} 2-way, and ${data.stats.three_way_cycles_found} 3-way matches in ${data.solve_latency_ms} ms.`,
      );
      await loadAll();
    } catch (err) {
      showToast('err', (err as Error).message);
    } finally {
      setSolving(false);
    }
  };

  const handleExecute = async (proposalId: number, cycleLength: number) => {
    setExecutingId(proposalId);
    try {
      const res = await fetch(`${API_URL}/swaps/proposals/${proposalId}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ executedBy: 'ub-cds-one-tap-console' }),
      });
      const data = await res.json();
      if (!res.ok) {
        const reason = data.violations?.join('; ') || data.message || 'Conflict (409)';
        throw new Error(reason);
      }
      showToast(
        'ok',
        `Executed ${cycleLength === 1 ? '1-way pickup' : `${cycleLength}-way trade cycle`} atomically — F-1 20.0h cap verified.`,
      );
      await loadAll();
    } catch (err) {
      showToast('err', `Transaction rejected: ${(err as Error).message}`);
    } finally {
      setExecutingId(null);
    }
  };

  const handlePostShiftForSwap = async (shiftId: number) => {
    setPostingShiftId(shiftId);
    try {
      const res = await fetch(`${API_URL}/swaps/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shiftId,
          note: 'Posted via ShiftQuota Console',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Could not post shift');
      showToast('ok', `Shift #${shiftId} posted to Swap Board. Run Solver to match.`);
      await loadAll();
    } catch (err) {
      showToast('err', (err as Error).message);
    } finally {
      setPostingShiftId(null);
    }
  };

  const f1Count = workers.filter((w) => w.visaStatus === 'F1').length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        socketConnected={socketConnected}
        solving={solving}
        lastSolveMs={lastSolveMs}
        onDiscover={handleDiscover}
        openCount={openRequests.length}
        f1Count={f1Count}
      />

      <main className="mx-auto max-w-[1380px] px-6 py-6">
        {toast && (
          <div
            role="status"
            className={`mb-5 flex items-center justify-between rounded-lg border px-4 py-2.5 text-xs font-medium ${
              toast.kind === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="ml-4 text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
            Loading UB Campus Dining schedule…
          </div>
        ) : activeTab === 'board' ? (
          <SwapCyclesView
            workers={workers}
            shifts={shifts}
            openRequests={openRequests}
            proposals={proposals}
            auditLog={auditLog}
            liveEvents={liveEvents}
            socketConnected={socketConnected}
            executingId={executingId}
            postingShiftId={postingShiftId}
            onExecute={handleExecute}
            onPostShift={handlePostShiftForSwap}
          />
        ) : activeTab === 'monitor' ? (
          <HourCapMonitorView workers={workers} />
        ) : (
          <BenchmarksProofView />
        )}
      </main>
    </div>
  );
}
