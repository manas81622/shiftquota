export interface ClassBlock {
  id: number;
  day_of_week: number;
  starts_at: string;
  ends_at: string;
  kind: 'CLASS' | 'EXAM';
  course_code: string;
}

export interface Worker {
  id: number;
  name: string;
  email: string;
  visaStatus: 'F1' | 'DOMESTIC';
  weeklyHourCap: number;
  minRestHours: number;
  qualifications: string[];
  scheduledHours: number;
  remainingHours: number;
  utilizationPct: number;
  classBlocks: ClassBlock[];
}

export interface ShiftItem {
  id: number;
  worker_id: number;
  worker_name: string;
  visa_status: 'F1' | 'DOMESTIC';
  dining_hall: string;
  station: string;
  starts_at: string;
  ends_at: string;
  duration_hours: number;
  week_start: string;
  status: 'ASSIGNED' | 'OPEN_FOR_SWAP' | 'COMPLETED';
}

export interface OpenSwapRequest {
  id: number;
  shift_id: number;
  requester_id: number;
  requester_name: string;
  dining_hall: string;
  station: string;
  starts_at: string;
  ends_at: string;
  duration_hours: number;
  note: string;
  status: string;
}

export interface SwapLeg {
  shift_id: number;
  request_id?: number | null;
  from_worker_id: number;
  from_worker_name: string;
  to_worker_id: number;
  to_worker_name: string;
  dining_hall: string;
  station: string;
  starts_at: string;
  ends_at: string;
  duration_hours: number;
  week_start: string;
}

export interface WorkerCompliance {
  worker_id: number;
  worker_name: string;
  visa_status: 'F1' | 'DOMESTIC';
  effective_cap: number;
  hours_before: number;
  hours_after: number;
  delta_hours: number;
  passed: boolean;
}

export interface SwapProposal {
  id: number;
  cycle_length: 1 | 2 | 3;
  legs_json: SwapLeg[];
  is_optimal_batch: boolean;
  priority_score: number;
  status: string;
  compliance_report: {
    proposal_key?: string;
    exam_conflicts_resolved?: number;
    worker_compliance?: WorkerCompliance[];
  };
}

export interface AuditEntry {
  id: number;
  proposal_id: number | null;
  cycle_length: 1 | 2 | 3;
  legs_json: SwapLeg[];
  worker_hours_snapshot: Array<{
    worker_id: number;
    worker_name: string;
    visa_status: 'F1' | 'DOMESTIC';
    effective_cap: number;
    hours_before: number;
    hours_after: number;
    delta_hours: number;
  }>;
  compliance_verified: boolean;
  executed_by: string;
  executed_at: string;
}

export interface LiveEvent {
  id: string;
  type: 'socket' | 'board' | 'solver' | 'executed';
  message: string;
  timestamp: string;
}

export type ActiveTab = 'board' | 'monitor' | 'benchmarks';

export interface BenchmarkRow {
  workers: number;
  open: number;
  twoWayCount: number;
  twoWayPct: number;
  twoPlusThreeCount: number;
  twoPlusThreePct: number;
  fullCount: number;
  fullPct: number;
  solveMs: number;
  ilpMs: number;
  violations: string;
}

export const VERIFIED_BENCHMARKS: BenchmarkRow[] = [
  {
    workers: 40,
    open: 12,
    twoWayCount: 4,
    twoWayPct: 33.3,
    twoPlusThreeCount: 4,
    twoPlusThreePct: 33.3,
    fullCount: 11,
    fullPct: 91.7,
    solveMs: 13.6,
    ilpMs: 6.93,
    violations: '0%',
  },
  {
    workers: 100,
    open: 31,
    twoWayCount: 24,
    twoWayPct: 77.4,
    twoPlusThreeCount: 28,
    twoPlusThreePct: 90.3,
    fullCount: 31,
    fullPct: 100.0,
    solveMs: 59.52,
    ilpMs: 17.77,
    violations: '0%',
  },
  {
    workers: 250,
    open: 79,
    twoWayCount: 72,
    twoWayPct: 91.1,
    twoPlusThreeCount: 78,
    twoPlusThreePct: 98.7,
    fullCount: 79,
    fullPct: 100.0,
    solveMs: 1379.51,
    ilpMs: 1103.59,
    violations: '0%',
  },
];

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function fmtShiftWindow(startIso: string, endIso: string): string {
  const s = new Date(startIso);
  const e = new Date(endIso);
  const day = s.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'America/New_York',
  });
  const startT = s.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/New_York',
  });
  const endT = e.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/New_York',
  });
  return `${day} · ${startT}–${endT}`;
}

export function fmtCompactDayTime(startIso: string): string {
  const s = new Date(startIso);
  const day = s.toLocaleDateString('en-US', {
    weekday: 'short',
    timeZone: 'America/New_York',
  });
  const time = s.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/New_York',
  });
  return `${day} ${time}`;
}

export function firstName(fullName: string): string {
  return fullName.split(' ')[0] || fullName;
}

export function fmtBlockTime(startIso: string, endIso?: string): string {
  const s = new Date(startIso);
  if (Number.isNaN(s.getTime())) return startIso;
  const day = s.toLocaleDateString('en-US', {
    weekday: 'short',
    timeZone: 'America/New_York',
  });
  const startT = s.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/New_York',
  });
  if (endIso) {
    const e = new Date(endIso);
    if (!Number.isNaN(e.getTime())) {
      const endT = e.toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        timeZone: 'America/New_York',
      });
      return `${day} ${startT}–${endT}`;
    }
  }
  return `${day} ${startT}`;
}
