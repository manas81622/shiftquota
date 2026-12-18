import { ConflictException } from '@nestjs/common';
import { DatabaseService } from '../src/db/database.service';
import { SolverClientService } from '../src/solver/solver-client.service';
import { SwapsGateway } from '../src/swaps/swaps.gateway';
import { SwapsService } from '../src/swaps/swaps.service';

async function runConcurrencyStressTest() {
  const db = new DatabaseService();
  const solver = new SolverClientService();
  const gateway = new SwapsGateway();
  const service = new SwapsService(db, solver, gateway);

  const deadlocksBeforeRes = await db.query<{ deadlocks: string }>(
    "SELECT deadlocks::text FROM pg_stat_database WHERE datname = current_database()",
  );
  const deadlocksBefore = Number(deadlocksBeforeRes.rows[0]?.deadlocks ?? 0);

  try {
    // =========================================================================
    // TRIAL 1: F-1 20.0h Legal Cap Concurrency Race (20 simultaneous 2.0h shifts
    // targeting the SAME F-1 worker currently at 18.0h/20.0h -> only 1 can win!)
    // =========================================================================
    const f1WorkerRes = await db.query<{ id: number }>(
      `INSERT INTO workers (name, email, visa_status, weekly_hour_cap, min_rest_hours, qualifications)
       VALUES ('Stress F1 Student', 'stress_f1@buffalo.edu', 'F1', 20.00, 0.00, ARRAY['cashier'])
       RETURNING id`,
    );
    const f1WorkerId = f1WorkerRes.rows[0].id;

    // Give Stress F1 Student 18.0h of base shifts in week 2026-12-21 (isolated test week)
    await db.query(
      `INSERT INTO shifts (worker_id, dining_hall, station, starts_at, ends_at, week_start, status)
       VALUES
         ($1, 'C3 Dining Center', 'cashier', '2026-12-21 08:00:00-05', '2026-12-21 17:00:00-05', '2026-12-21', 'ASSIGNED'),
         ($1, 'C3 Dining Center', 'cashier', '2026-12-22 08:00:00-05', '2026-12-22 17:00:00-05', '2026-12-21', 'ASSIGNED')`,
      [f1WorkerId],
    );

    const f1ProposalIds: number[] = [];
    for (let i = 0; i < 20; i++) {
      const giverRes = await db.query<{ id: number }>(
        `INSERT INTO workers (name, email, visa_status, weekly_hour_cap, min_rest_hours, qualifications)
         VALUES ($1, $2, 'DOMESTIC', 28.00, 8.00, ARRAY['cashier'])
         RETURNING id`,
        [`Stress Giver ${i}`, `stress_giver_${i}@buffalo.edu`],
      );
      const giverId = giverRes.rows[0].id;

      // Non-overlapping 2.0h shifts on Dec 23..26 so ONLY the 20.0h F-1 cap limits how many can succeed
      const day = 23 + Math.floor(i / 5);
      const startHour = 8 + (i % 5) * 2;
      const startIso = `2026-12-${day} ${String(startHour).padStart(2, '0')}:00:00-05`;
      const endIso = `2026-12-${day} ${String(startHour + 2).padStart(2, '0')}:00:00-05`;

      const shiftRes = await db.query<{ id: number; starts_at: Date; ends_at: Date }>(
        `INSERT INTO shifts (worker_id, dining_hall, station, starts_at, ends_at, week_start, status)
         VALUES ($1, 'C3 Dining Center', 'cashier', $2, $3, '2026-12-21', 'OPEN_FOR_SWAP')
         RETURNING id, starts_at, ends_at`,
        [giverId, startIso, endIso],
      );
      const s = shiftRes.rows[0];

      const leg = {
        shift_id: s.id,
        from_worker_id: giverId,
        from_worker_name: `Stress Giver ${i}`,
        to_worker_id: f1WorkerId,
        to_worker_name: 'Stress F1 Student',
        dining_hall: 'C3 Dining Center',
        station: 'cashier',
        starts_at: s.starts_at.toISOString(),
        ends_at: s.ends_at.toISOString(),
        duration_hours: 2.0,
        week_start: '2026-12-21',
      };

      const propRes = await db.query<{ id: number }>(
        `INSERT INTO swap_proposals (cycle_length, legs_json, is_optimal_batch, priority_score, status, compliance_report)
         VALUES (1, $1::jsonb, FALSE, 10.0, 'PROPOSED', '{}'::jsonb)
         RETURNING id`,
        [JSON.stringify([leg])],
      );
      f1ProposalIds.push(propRes.rows[0].id);
    }

    const t1Start = performance.now();
    const t1Outcomes = await Promise.allSettled(
      f1ProposalIds.map((pid) => service.executeProposal(pid, 'concurrency-stress-t1')),
    );
    const t1Ms = Number((performance.now() - t1Start).toFixed(2));

    const t1Winners = t1Outcomes.filter((o) => o.status === 'fulfilled').length;
    const t1Conflicts = t1Outcomes.filter(
      (o) => o.status === 'rejected' && o.reason instanceof ConflictException,
    ).length;
    const t1OtherErrors = t1Outcomes.length - t1Winners - t1Conflicts;

    const finalF1HoursRes = await db.query<{ total: string }>(
      `SELECT COALESCE(SUM(duration_hours), 0)::text AS total
       FROM shifts WHERE worker_id = $1 AND week_start = '2026-12-21'`,
      [f1WorkerId],
    );
    const finalF1Hours = Number(finalF1HoursRes.rows[0].total);

    // =========================================================================
    // TRIAL 2: Single Open Shift Double-Booking Race (20 workers simultaneously
    // trying to claim the EXACT SAME open shift -> only 1 can win!)
    // =========================================================================
    const sharedOwnerRes = await db.query<{ id: number }>(
      `INSERT INTO workers (name, email, visa_status, weekly_hour_cap, min_rest_hours, qualifications)
       VALUES ('Shared Shift Owner', 'shared_owner@buffalo.edu', 'DOMESTIC', 28.00, 8.00, ARRAY['prep'])
       RETURNING id`,
    );
    const sharedOwnerId = sharedOwnerRes.rows[0].id;

    const sharedShiftRes = await db.query<{ id: number; starts_at: Date; ends_at: Date }>(
      `INSERT INTO shifts (worker_id, dining_hall, station, starts_at, ends_at, week_start, status)
       VALUES ($1, 'Goodyear Dining', 'prep', '2026-12-25 12:00:00-05', '2026-12-25 16:00:00-05', '2026-12-21', 'OPEN_FOR_SWAP')
       RETURNING id, starts_at, ends_at`,
      [sharedOwnerId],
    );
    const sharedShift = sharedShiftRes.rows[0];

    const t2ProposalIds: number[] = [];
    for (let i = 0; i < 20; i++) {
      const claimantRes = await db.query<{ id: number }>(
        `INSERT INTO workers (name, email, visa_status, weekly_hour_cap, min_rest_hours, qualifications)
         VALUES ($1, $2, 'F1', 20.00, 8.00, ARRAY['prep'])
         RETURNING id`,
        [`Claimant ${i}`, `claimant_${i}@buffalo.edu`],
      );
      const claimantId = claimantRes.rows[0].id;

      const leg = {
        shift_id: sharedShift.id,
        from_worker_id: sharedOwnerId,
        from_worker_name: 'Shared Shift Owner',
        to_worker_id: claimantId,
        to_worker_name: `Claimant ${i}`,
        dining_hall: 'Goodyear Dining',
        station: 'prep',
        starts_at: sharedShift.starts_at.toISOString(),
        ends_at: sharedShift.ends_at.toISOString(),
        duration_hours: 4.0,
        week_start: '2026-12-21',
      };

      const propRes = await db.query<{ id: number }>(
        `INSERT INTO swap_proposals (cycle_length, legs_json, is_optimal_batch, priority_score, status, compliance_report)
         VALUES (1, $1::jsonb, FALSE, 10.0, 'PROPOSED', '{}'::jsonb)
         RETURNING id`,
        [JSON.stringify([leg])],
      );
      t2ProposalIds.push(propRes.rows[0].id);
    }

    const t2Start = performance.now();
    const t2Outcomes = await Promise.allSettled(
      t2ProposalIds.map((pid) => service.executeProposal(pid, 'concurrency-stress-t2')),
    );
    const t2Ms = Number((performance.now() - t2Start).toFixed(2));

    const t2Winners = t2Outcomes.filter((o) => o.status === 'fulfilled').length;
    const t2Conflicts = t2Outcomes.filter(
      (o) => o.status === 'rejected' && o.reason instanceof ConflictException,
    ).length;
    const t2OtherErrors = t2Outcomes.length - t2Winners - t2Conflicts;

    const deadlocksAfterRes = await db.query<{ deadlocks: string }>(
      "SELECT deadlocks::text FROM pg_stat_database WHERE datname = current_database()",
    );
    const newDeadlocks = Number(deadlocksAfterRes.rows[0]?.deadlocks ?? 0) - deadlocksBefore;

    const summary = {
      trial1_f1_cap_race: {
        concurrent_requests: 20,
        winners: t1Winners,
        clean_409_conflicts: t1Conflicts,
        other_errors: t1OtherErrors,
        final_f1_weekly_hours: finalF1Hours,
        f1_cap_breaches: finalF1Hours > 20.0 ? 1 : 0,
        elapsed_ms: t1Ms,
      },
      trial2_double_booking_race: {
        concurrent_requests: 20,
        winners: t2Winners,
        clean_409_conflicts: t2Conflicts,
        other_errors: t2OtherErrors,
        double_bookings: t2Winners > 1 ? t2Winners - 1 : 0,
        elapsed_ms: t2Ms,
      },
      postgres_deadlocks_delta: newDeadlocks,
    };

    console.log('=== ShiftQuota Live Postgres Concurrency Stress Test ===');
    console.log(JSON.stringify(summary, null, 2));

    if (
      t1Winners !== 1 ||
      t1Conflicts !== 19 ||
      t1OtherErrors !== 0 ||
      finalF1Hours !== 20.0 ||
      t2Winners !== 1 ||
      t2Conflicts !== 19 ||
      t2OtherErrors !== 0 ||
      newDeadlocks !== 0
    ) {
      throw new Error('Concurrency invariant assertion FAILED!');
    }
    console.log('ALL CONCURRENCY INVARIANTS PASSED (0 breaches, 0 double-bookings, 0 deadlocks)');
  } finally {
    await db.onModuleDestroy();
  }
}

runConcurrencyStressTest().catch((err) => {
  console.error(err);
  process.exit(1);
});
