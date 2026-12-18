import {
  ShiftRecord,
  SwapLegRecord,
  WorkerRecord,
  effectiveWeeklyCap,
  sortLockIds,
  verifyAtomicSwapCompliance,
} from './compliance';

const WEEK = '2026-12-14';
const d = (day: number, hour: number, min = 0) =>
  new Date(Date.UTC(2026, 11, day, hour + 5, min)); // EST -> UTC

describe('ShiftQuota Atomic Compliance & Lock Ordering', () => {
  test('sortLockIds deduplicates and sorts ascending to prevent deadlocks', () => {
    expect(sortLockIds([12, 3, 7, 3, 1, 12])).toEqual([1, 3, 7, 12]);
  });

  test('effectiveWeeklyCap hard-clamps F1 students to 20.0h', () => {
    expect(effectiveWeeklyCap('F1', 20)).toBe(20);
    expect(effectiveWeeklyCap('F1', 25)).toBe(20);
    expect(effectiveWeeklyCap('DOMESTIC', 28)).toBe(28);
  });

  test('blocks F1 1-way pickup that would breach 20.0h cap', () => {
    const w1: WorkerRecord = {
      id: 1,
      name: 'Poster',
      visa_status: 'F1',
      weekly_hour_cap: 20,
      min_rest_hours: 8,
      qualifications: ['cashier'],
    };
    const w2: WorkerRecord = {
      id: 2,
      name: 'NearCapF1',
      visa_status: 'F1',
      weekly_hour_cap: 20,
      min_rest_hours: 8,
      qualifications: ['cashier'],
    };

    const s1: ShiftRecord = {
      id: 10,
      worker_id: 1,
      dining_hall: 'C3 Dining Center',
      station: 'cashier',
      starts_at: d(16, 14),
      ends_at: d(16, 18),
      duration_hours: 4,
      week_start: WEEK,
      status: 'OPEN_FOR_SWAP',
      version: 1,
    };
    const s2: ShiftRecord = {
      id: 11,
      worker_id: 2,
      dining_hall: 'C3 Dining Center',
      station: 'cashier',
      starts_at: d(14, 10),
      ends_at: d(14, 19),
      duration_hours: 9,
      week_start: WEEK,
      status: 'ASSIGNED',
      version: 1,
    };
    const s3: ShiftRecord = {
      id: 12,
      worker_id: 2,
      dining_hall: 'C3 Dining Center',
      station: 'cashier',
      starts_at: d(18, 10),
      ends_at: d(18, 19),
      duration_hours: 9,
      week_start: WEEK,
      status: 'ASSIGNED',
      version: 1,
    };

    const leg: SwapLegRecord = {
      shift_id: 10,
      from_worker_id: 1,
      from_worker_name: 'Poster',
      to_worker_id: 2,
      to_worker_name: 'NearCapF1',
      dining_hall: 'C3 Dining Center',
      station: 'cashier',
      starts_at: s1.starts_at.toISOString(),
      ends_at: s1.ends_at.toISOString(),
      duration_hours: 4,
      week_start: WEEK,
    };

    const res = verifyAtomicSwapCompliance({
      legs: [leg],
      workersById: new Map([[1, w1], [2, w2]]),
      lockedShiftsById: new Map([[10, s1]]),
      allWorkerShifts: new Map([[1, [s1]], [2, [s2, s3]]]),
      allWorkerBlocks: new Map(),
    });

    expect(res.valid).toBe(false);
    expect(res.violations.some((v) => v.includes('22.00h > 20.00h'))).toBe(true);
  });

  test('approves 2-way even swap keeping F1 workers at 20.0h', () => {
    const w1: WorkerRecord = {
      id: 1,
      name: 'Aarav',
      visa_status: 'F1',
      weekly_hour_cap: 20,
      min_rest_hours: 8,
      qualifications: ['cashier'],
    };
    const w2: WorkerRecord = {
      id: 2,
      name: 'Maya',
      visa_status: 'F1',
      weekly_hour_cap: 20,
      min_rest_hours: 8,
      qualifications: ['cashier'],
    };

    const base1: ShiftRecord = {
      id: 1,
      worker_id: 1,
      dining_hall: 'C3',
      station: 'cashier',
      starts_at: d(14, 10),
      ends_at: d(14, 18),
      duration_hours: 16,
      week_start: WEEK,
      status: 'ASSIGNED',
      version: 1,
    };
    const open1: ShiftRecord = {
      id: 2,
      worker_id: 1,
      dining_hall: 'C3',
      station: 'cashier',
      starts_at: d(16, 14),
      ends_at: d(16, 18),
      duration_hours: 4,
      week_start: WEEK,
      status: 'OPEN_FOR_SWAP',
      version: 1,
    };
    const base2: ShiftRecord = {
      id: 3,
      worker_id: 2,
      dining_hall: 'Goodyear',
      station: 'cashier',
      starts_at: d(14, 10),
      ends_at: d(14, 18),
      duration_hours: 16,
      week_start: WEEK,
      status: 'ASSIGNED',
      version: 1,
    };
    const open2: ShiftRecord = {
      id: 4,
      worker_id: 2,
      dining_hall: 'Goodyear',
      station: 'cashier',
      starts_at: d(18, 10),
      ends_at: d(18, 14),
      duration_hours: 4,
      week_start: WEEK,
      status: 'OPEN_FOR_SWAP',
      version: 1,
    };

    const res = verifyAtomicSwapCompliance({
      legs: [
        {
          shift_id: 2,
          from_worker_id: 1,
          from_worker_name: 'Aarav',
          to_worker_id: 2,
          to_worker_name: 'Maya',
          dining_hall: 'C3',
          station: 'cashier',
          starts_at: open1.starts_at.toISOString(),
          ends_at: open1.ends_at.toISOString(),
          duration_hours: 4,
          week_start: WEEK,
        },
        {
          shift_id: 4,
          from_worker_id: 2,
          from_worker_name: 'Maya',
          to_worker_id: 1,
          to_worker_name: 'Aarav',
          dining_hall: 'Goodyear',
          station: 'cashier',
          starts_at: open2.starts_at.toISOString(),
          ends_at: open2.ends_at.toISOString(),
          duration_hours: 4,
          week_start: WEEK,
        },
      ],
      workersById: new Map([[1, w1], [2, w2]]),
      lockedShiftsById: new Map([[2, open1], [4, open2]]),
      allWorkerShifts: new Map([[1, [base1, open1]], [2, [base2, open2]]]),
      allWorkerBlocks: new Map(),
    });

    expect(res.valid).toBe(true);
    expect(res.workerHoursSnapshot.every((s) => s.hours_after === 20)).toBe(true);
  });

  test('rejects stale shift that is no longer OPEN_FOR_SWAP', () => {
    const w1: WorkerRecord = {
      id: 1,
      name: 'A',
      visa_status: 'DOMESTIC',
      weekly_hour_cap: 28,
      min_rest_hours: 8,
      qualifications: ['prep'],
    };
    const w2: WorkerRecord = {
      id: 2,
      name: 'B',
      visa_status: 'DOMESTIC',
      weekly_hour_cap: 28,
      min_rest_hours: 8,
      qualifications: ['prep'],
    };
    const takenShift: ShiftRecord = {
      id: 99,
      worker_id: 1,
      dining_hall: 'Goodyear',
      station: 'prep',
      starts_at: d(17, 10),
      ends_at: d(17, 14),
      duration_hours: 4,
      week_start: WEEK,
      status: 'ASSIGNED',
      version: 2,
    };

    const res = verifyAtomicSwapCompliance({
      legs: [
        {
          shift_id: 99,
          from_worker_id: 1,
          from_worker_name: 'A',
          to_worker_id: 2,
          to_worker_name: 'B',
          dining_hall: 'Goodyear',
          station: 'prep',
          starts_at: takenShift.starts_at.toISOString(),
          ends_at: takenShift.ends_at.toISOString(),
          duration_hours: 4,
          week_start: WEEK,
        },
      ],
      workersById: new Map([[1, w1], [2, w2]]),
      lockedShiftsById: new Map([[99, takenShift]]),
      allWorkerShifts: new Map([[1, [takenShift]], [2, []]]),
      allWorkerBlocks: new Map(),
    });

    expect(res.valid).toBe(false);
    expect(res.violations.some((v) => v.includes('no longer OPEN_FOR_SWAP'))).toBe(true);
  });
});
