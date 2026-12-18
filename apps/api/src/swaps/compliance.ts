export type VisaStatus = 'F1' | 'DOMESTIC';

export interface WorkerRecord {
  id: number;
  name: string;
  visa_status: VisaStatus;
  weekly_hour_cap: number;
  min_rest_hours: number;
  qualifications: string[];
}

export interface ClassBlockRecord {
  id: number;
  worker_id: number;
  starts_at: Date;
  ends_at: Date;
  kind: 'CLASS' | 'EXAM';
  course_code: string;
}

export interface ShiftRecord {
  id: number;
  worker_id: number;
  dining_hall: string;
  station: string;
  starts_at: Date;
  ends_at: Date;
  duration_hours: number;
  week_start: string;
  status: 'ASSIGNED' | 'OPEN_FOR_SWAP' | 'COMPLETED';
  version: number;
}

export interface SwapLegRecord {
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

export interface WorkerHoursSnapshot {
  worker_id: number;
  worker_name: string;
  visa_status: VisaStatus;
  effective_cap: number;
  hours_before: number;
  hours_after: number;
  delta_hours: number;
}

export interface AtomicComplianceResult {
  valid: boolean;
  violations: string[];
  workerHoursSnapshot: WorkerHoursSnapshot[];
}

export const F1_LEGAL_WEEKLY_CAP = 20.0;
const EPS = 1e-6;

/**
 * Deterministic ascending ID sort to eliminate PostgreSQL row-lock deadlocks.
 */
export function sortLockIds(ids: number[]): number[] {
  return Array.from(new Set(ids)).sort((a, b) => a - b);
}

export function effectiveWeeklyCap(
  visaStatus: VisaStatus,
  weeklyHourCap: number,
): number {
  const cap = Number(weeklyHourCap);
  return visaStatus === 'F1' ? Math.min(cap, F1_LEGAL_WEEKLY_CAP) : cap;
}

export function intervalsOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
): boolean {
  return aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime();
}

export function restGapHours(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
): number {
  if (intervalsOverlap(aStart, aEnd, bStart, bEnd)) {
    return -1;
  }
  if (aEnd.getTime() <= bStart.getTime()) {
    return (bStart.getTime() - aEnd.getTime()) / 3_600_000;
  }
  return (aStart.getTime() - bEnd.getTime()) / 3_600_000;
}

export function verifyAtomicSwapCompliance(params: {
  legs: SwapLegRecord[];
  workersById: Map<number, WorkerRecord>;
  lockedShiftsById: Map<number, ShiftRecord>;
  allWorkerShifts: Map<number, ShiftRecord[]>;
  allWorkerBlocks: Map<number, ClassBlockRecord[]>;
}): AtomicComplianceResult {
  const {
    legs,
    workersById,
    lockedShiftsById,
    allWorkerShifts,
    allWorkerBlocks,
  } = params;

  const violations: string[] = [];
  if (!legs.length) {
    return { valid: false, violations: ['Empty swap proposal'], workerHoursSnapshot: [] };
  }

  const incomingByWorker = new Map<number, ShiftRecord[]>();
  const outgoingByWorker = new Map<number, Set<number>>();
  const seenShiftIds = new Set<number>();

  for (const leg of legs) {
    if (seenShiftIds.has(leg.shift_id)) {
      violations.push(`Duplicate shift #${leg.shift_id} in proposal`);
      continue;
    }
    seenShiftIds.add(leg.shift_id);

    const shift = lockedShiftsById.get(leg.shift_id);
    if (!shift) {
      violations.push(`Shift #${leg.shift_id} not found`);
      continue;
    }
    if (shift.status !== 'OPEN_FOR_SWAP') {
      violations.push(
        `Shift #${leg.shift_id} is no longer OPEN_FOR_SWAP (status=${shift.status})`,
      );
    }
    if (shift.worker_id !== leg.from_worker_id) {
      violations.push(
        `Shift #${leg.shift_id} owner changed (expected ${leg.from_worker_id}, found ${shift.worker_id})`,
      );
    }
    if (leg.from_worker_id === leg.to_worker_id) {
      violations.push(`Self-transfer not allowed on shift #${leg.shift_id}`);
      continue;
    }

    if (!outgoingByWorker.has(leg.from_worker_id)) {
      outgoingByWorker.set(leg.from_worker_id, new Set());
    }
    outgoingByWorker.get(leg.from_worker_id)!.add(leg.shift_id);

    if (!incomingByWorker.has(leg.to_worker_id)) {
      incomingByWorker.set(leg.to_worker_id, []);
    }
    incomingByWorker.get(leg.to_worker_id)!.push(shift);
  }

  const involvedIds = sortLockIds([
    ...Array.from(incomingByWorker.keys()),
    ...Array.from(outgoingByWorker.keys()),
  ]);

  const workerHoursSnapshot: WorkerHoursSnapshot[] = [];

  for (const wid of involvedIds) {
    const worker = workersById.get(wid);
    if (!worker) {
      violations.push(`Worker #${wid} not found`);
      continue;
    }

    const cap = effectiveWeeklyCap(worker.visa_status, worker.weekly_hour_cap);
    const existingShifts = allWorkerShifts.get(wid) ?? [];
    const blocks = allWorkerBlocks.get(wid) ?? [];
    const incoming = incomingByWorker.get(wid) ?? [];
    const outgoingIds = outgoingByWorker.get(wid) ?? new Set<number>();
    const remaining = existingShifts.filter((s) => !outgoingIds.has(s.id));

    // 1. Qualifications
    const qualSet = new Set(worker.qualifications);
    for (const inc of incoming) {
      if (!qualSet.has(inc.station)) {
        violations.push(
          `Worker ${worker.name} lacks qualification '${inc.station}'`,
        );
      }
    }

    // 2. Class & Exam overlaps
    for (const inc of incoming) {
      for (const blk of blocks) {
        if (intervalsOverlap(inc.starts_at, inc.ends_at, blk.starts_at, blk.ends_at)) {
          violations.push(
            `Shift #${inc.id} overlaps ${blk.kind} ${blk.course_code} for ${worker.name}`,
          );
        }
      }
    }

    // 3. Shift overlap & min rest gap
    for (let i = 0; i < incoming.length; i++) {
      const inc = incoming[i];
      for (const rem of remaining) {
        const gap = restGapHours(inc.starts_at, inc.ends_at, rem.starts_at, rem.ends_at);
        if (gap < 0) {
          violations.push(
            `Shift #${inc.id} overlaps existing shift #${rem.id} for ${worker.name}`,
          );
        } else if (gap + EPS < Number(worker.min_rest_hours)) {
          violations.push(
            `Rest gap ${gap.toFixed(2)}h < ${Number(worker.min_rest_hours).toFixed(1)}h for ${worker.name}`,
          );
        }
      }
      for (let j = i + 1; j < incoming.length; j++) {
        const other = incoming[j];
        const gap = restGapHours(inc.starts_at, inc.ends_at, other.starts_at, other.ends_at);
        if (gap < 0) {
          violations.push(`Incoming shifts #${inc.id} & #${other.id} overlap`);
        } else if (gap + EPS < Number(worker.min_rest_hours)) {
          violations.push(`Incoming rest gap ${gap.toFixed(2)}h below minimum`);
        }
      }
    }

    // 4. Weekly hour cap check across every affected week (hard F-1 20.0h)
    const beforeByWeek = new Map<string, number>();
    for (const s of existingShifts) {
      beforeByWeek.set(s.week_start, (beforeByWeek.get(s.week_start) ?? 0) + Number(s.duration_hours));
    }

    const afterByWeek = new Map<string, number>();
    for (const s of [...remaining, ...incoming]) {
      afterByWeek.set(s.week_start, (afterByWeek.get(s.week_start) ?? 0) + Number(s.duration_hours));
    }

    const affectedWeeks = Array.from(
      new Set([
        ...incoming.map((s) => s.week_start),
        ...existingShifts.filter((s) => outgoingIds.has(s.id)).map((s) => s.week_start),
      ]),
    ).sort();

    for (const wk of affectedWeeks) {
      const afterHrs = Math.round((afterByWeek.get(wk) ?? 0) * 10000) / 10000;
      if (afterHrs > cap + EPS) {
        violations.push(
          `Worker ${worker.name} week ${wk} reaches ${afterHrs.toFixed(2)}h > ${cap.toFixed(2)}h (${worker.visa_status})`,
        );
      }
    }

    const primaryWeek = incoming[0]?.week_start ?? affectedWeeks[0];
    const hoursBefore = primaryWeek ? Number((beforeByWeek.get(primaryWeek) ?? 0).toFixed(2)) : 0;
    const hoursAfter = primaryWeek ? Number((afterByWeek.get(primaryWeek) ?? 0).toFixed(2)) : 0;

    workerHoursSnapshot.push({
      worker_id: worker.id,
      worker_name: worker.name,
      visa_status: worker.visa_status,
      effective_cap: cap,
      hours_before: hoursBefore,
      hours_after: hoursAfter,
      delta_hours: Number((hoursAfter - hoursBefore).toFixed(2)),
    });
  }

  return {
    valid: violations.length === 0,
    violations,
    workerHoursSnapshot,
  };
}
