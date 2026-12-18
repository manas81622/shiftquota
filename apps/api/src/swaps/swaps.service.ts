import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../db/database.service';
import {
  SolverClientService,
  SolverProposalCandidate,
} from '../solver/solver-client.service';
import {
  ClassBlockRecord,
  ShiftRecord,
  SwapLegRecord,
  WorkerRecord,
  effectiveWeeklyCap,
  sortLockIds,
  verifyAtomicSwapCompliance,
} from './compliance';
import { SwapsGateway } from './swaps.gateway';

const DEFAULT_WEEK_START = '2026-12-14';

function normalizeDate(val: unknown): string {
  if (val instanceof Date) {
    return val.toISOString().slice(0, 10);
  }
  return String(val).slice(0, 10);
}

@Injectable()
export class SwapsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly solver: SolverClientService,
    private readonly gateway: SwapsGateway,
  ) {}

  async getHealth(): Promise<Record<string, unknown>> {
    const res = await this.db.query<{ now: string }>('SELECT NOW()::text AS now');
    return {
      status: 'ok',
      service: 'shiftquota-api',
      dbTime: res.rows[0]?.now,
    };
  }

  async getWorkers(weekStart = DEFAULT_WEEK_START) {
    const workersRes = await this.db.query<{
      id: number;
      name: string;
      email: string;
      visa_status: 'F1' | 'DOMESTIC';
      weekly_hour_cap: string;
      min_rest_hours: string;
      qualifications: string[];
      scheduled_hours: string;
    }>(
      `SELECT w.id, w.name, w.email, w.visa_status, w.weekly_hour_cap, w.min_rest_hours,
              w.qualifications,
              COALESCE(SUM(s.duration_hours), 0)::text AS scheduled_hours
       FROM workers w
       LEFT JOIN shifts s ON s.worker_id = w.id AND s.week_start = $1
       GROUP BY w.id
       ORDER BY w.id ASC`,
      [weekStart],
    );

    const blocksRes = await this.db.query<{
      id: number;
      worker_id: number;
      day_of_week: number;
      starts_at: Date;
      ends_at: Date;
      kind: 'CLASS' | 'EXAM';
      course_code: string;
    }>('SELECT id, worker_id, day_of_week, starts_at, ends_at, kind, course_code FROM class_blocks ORDER BY starts_at ASC');

    const blocksByWorker = new Map<number, typeof blocksRes.rows>();
    for (const blk of blocksRes.rows) {
      if (!blocksByWorker.has(blk.worker_id)) {
        blocksByWorker.set(blk.worker_id, []);
      }
      blocksByWorker.get(blk.worker_id)!.push(blk);
    }

    return workersRes.rows.map((w) => {
      const cap = effectiveWeeklyCap(w.visa_status, Number(w.weekly_hour_cap));
      const scheduledHours = Number(Number(w.scheduled_hours).toFixed(2));
      const remainingHours = Number(Math.max(0, cap - scheduledHours).toFixed(2));
      return {
        id: w.id,
        name: w.name,
        email: w.email,
        visaStatus: w.visa_status,
        weeklyHourCap: cap,
        minRestHours: Number(w.min_rest_hours),
        qualifications: w.qualifications,
        scheduledHours,
        remainingHours,
        utilizationPct: Number(((scheduledHours / cap) * 100).toFixed(1)),
        classBlocks: blocksByWorker.get(w.id) ?? [],
      };
    });
  }

  async getShifts(weekStart = DEFAULT_WEEK_START) {
    const shiftsRes = await this.db.query<{
      id: number;
      worker_id: number;
      worker_name: string;
      visa_status: 'F1' | 'DOMESTIC';
      dining_hall: string;
      station: string;
      starts_at: Date;
      ends_at: Date;
      duration_hours: string;
      week_start: Date | string;
      status: 'ASSIGNED' | 'OPEN_FOR_SWAP' | 'COMPLETED';
      version: number;
    }>(
      `SELECT s.id, s.worker_id, w.name AS worker_name, w.visa_status,
              s.dining_hall, s.station, s.starts_at, s.ends_at,
              s.duration_hours, s.week_start, s.status, s.version
       FROM shifts s
       JOIN workers w ON w.id = s.worker_id
       WHERE s.week_start = $1
       ORDER BY s.starts_at ASC, s.id ASC`,
      [weekStart],
    );

    const requestsRes = await this.db.query<{
      id: number;
      shift_id: number;
      requester_id: number;
      requester_name: string;
      dining_hall: string;
      station: string;
      starts_at: Date;
      ends_at: Date;
      duration_hours: string;
      preferred_stations: string[];
      note: string;
      status: string;
      created_at: Date;
    }>(
      `SELECT sr.id, sr.shift_id, sr.requester_id, w.name AS requester_name,
              s.dining_hall, s.station, s.starts_at, s.ends_at, s.duration_hours,
              sr.preferred_stations, sr.note, sr.status, sr.created_at
       FROM swap_requests sr
       JOIN shifts s ON s.id = sr.shift_id
       JOIN workers w ON w.id = sr.requester_id
       WHERE sr.status = 'OPEN'
       ORDER BY sr.created_at DESC, sr.id ASC`,
    );

    return {
      shifts: shiftsRes.rows.map((s) => ({
        ...s,
        duration_hours: Number(s.duration_hours),
        week_start: normalizeDate(s.week_start),
      })),
      openSwapRequests: requestsRes.rows.map((r) => ({
        ...r,
        duration_hours: Number(r.duration_hours),
      })),
    };
  }

  async getProposals() {
    const res = await this.db.query<{
      id: number;
      cycle_length: 1 | 2 | 3;
      legs_json: SwapLegRecord[];
      is_optimal_batch: boolean;
      priority_score: string;
      status: string;
      compliance_report: unknown;
      created_at: Date;
      executed_at: Date | null;
    }>(
      `SELECT id, cycle_length, legs_json, is_optimal_batch, priority_score,
              status, compliance_report, created_at, executed_at
       FROM swap_proposals
       WHERE status = 'PROPOSED'
       ORDER BY is_optimal_batch DESC, cycle_length DESC, priority_score DESC, id ASC`,
    );

    return res.rows.map((row) => ({
      ...row,
      priority_score: Number(row.priority_score),
    }));
  }

  async createSwapRequest(input: {
    shiftId: number;
    preferredStations?: string[];
    note?: string;
  }) {
    if (!input.shiftId || Number.isNaN(Number(input.shiftId))) {
      throw new BadRequestException('shiftId is required');
    }

    const created = await this.db.withTransaction(async (client) => {
      const shiftRes = await client.query<{
        id: number;
        worker_id: number;
        status: string;
        dining_hall: string;
        station: string;
      }>('SELECT id, worker_id, status, dining_hall, station FROM shifts WHERE id = $1 FOR UPDATE', [
        input.shiftId,
      ]);

      const shift = shiftRes.rows[0];
      if (!shift) {
        throw new NotFoundException(`Shift #${input.shiftId} not found`);
      }
      if (shift.status === 'COMPLETED') {
        throw new ConflictException('Cannot post a completed shift for swap');
      }

      const existingOpen = await client.query<{ id: number }>(
        `SELECT id FROM swap_requests WHERE shift_id = $1 AND status = 'OPEN'`,
        [shift.id],
      );
      if (existingOpen.rows.length > 0) {
        throw new ConflictException(`Shift #${shift.id} already has an OPEN swap request`);
      }

      await client.query(
        `UPDATE shifts SET status = 'OPEN_FOR_SWAP', version = version + 1 WHERE id = $1`,
        [shift.id],
      );

      const insertRes = await client.query(
        `INSERT INTO swap_requests (shift_id, requester_id, preferred_stations, note, status)
         VALUES ($1, $2, $3, $4, 'OPEN')
         RETURNING *`,
        [
          shift.id,
          shift.worker_id,
          input.preferredStations ?? [shift.station],
          input.note ?? 'Posted from ShiftQuota board',
        ],
      );

      return insertRes.rows[0];
    });

    this.gateway.emitBoardUpdated({
      action: 'request_created',
      shiftId: input.shiftId,
      requestId: created.id,
    });

    return created;
  }

  async discoverProposals() {
    const [workersRes, blocksRes, shiftsRes, reqsRes] = await Promise.all([
      this.db.query(
        'SELECT id, name, visa_status, weekly_hour_cap, min_rest_hours, qualifications FROM workers ORDER BY id ASC',
      ),
      this.db.query(
        'SELECT id, worker_id, starts_at, ends_at, kind, course_code FROM class_blocks ORDER BY id ASC',
      ),
      this.db.query(
        'SELECT id, worker_id, dining_hall, station, starts_at, ends_at, duration_hours, week_start, status FROM shifts ORDER BY id ASC',
      ),
      this.db.query(
        `SELECT id, shift_id, requester_id, preferred_stations, note
         FROM swap_requests
         WHERE status = 'OPEN'
         ORDER BY id ASC`,
      ),
    ]);

    const solverPayload = {
      workers: workersRes.rows.map((w) => ({
        id: w.id,
        name: w.name,
        visa_status: w.visa_status,
        weekly_hour_cap: Number(w.weekly_hour_cap),
        min_rest_hours: Number(w.min_rest_hours),
        qualifications: w.qualifications,
      })),
      class_blocks: blocksRes.rows.map((b) => ({
        id: b.id,
        worker_id: b.worker_id,
        starts_at: new Date(b.starts_at).toISOString(),
        ends_at: new Date(b.ends_at).toISOString(),
        kind: b.kind,
        course_code: b.course_code,
      })),
      shifts: shiftsRes.rows.map((s) => ({
        id: s.id,
        worker_id: s.worker_id,
        dining_hall: s.dining_hall,
        station: s.station,
        starts_at: new Date(s.starts_at).toISOString(),
        ends_at: new Date(s.ends_at).toISOString(),
        duration_hours: Number(s.duration_hours),
        week_start: normalizeDate(s.week_start),
        status: s.status,
      })),
      swap_requests: reqsRes.rows.map((r) => ({
        id: r.id,
        shift_id: r.shift_id,
        requester_id: r.requester_id,
        preferred_stations: r.preferred_stations,
        note: r.note,
      })),
      include_one_way_pickups: true,
      max_pickups_per_shift: 4,
    };

    const solved = await this.solver.solveCycles(solverPayload);
    const allCandidates: SolverProposalCandidate[] = [
      ...solved.cycles,
      ...solved.direct_pickups,
    ];

    const persisted = await this.db.withTransaction(async (client) => {
      // Serialize concurrent discovery runs so two overlapping "expire old +
      // insert new" transactions cannot both insert and leave duplicate
      // PROPOSED rows. The lock is released automatically at COMMIT/ROLLBACK.
      await client.query(`SELECT pg_advisory_xact_lock(hashtext('shiftquota_discover'))`);

      await client.query(
        `UPDATE swap_proposals SET status = 'EXPIRED' WHERE status = 'PROPOSED'`,
      );

      const rows = [];
      for (const cand of allCandidates) {
        const res = await client.query(
          `INSERT INTO swap_proposals
             (cycle_length, legs_json, is_optimal_batch, priority_score, status, compliance_report)
           VALUES ($1, $2::jsonb, $3, $4, 'PROPOSED', $5::jsonb)
           RETURNING id, cycle_length, legs_json, is_optimal_batch, priority_score, status, compliance_report, created_at`,
          [
            cand.cycle_length,
            JSON.stringify(cand.legs),
            cand.in_optimal_batch,
            cand.priority_score,
            JSON.stringify({
              proposal_key: cand.proposal_key,
              exam_conflicts_resolved: cand.exam_conflicts_resolved,
              worker_compliance: cand.worker_compliance,
            }),
          ],
        );
        rows.push({
          ...res.rows[0],
          priority_score: Number(res.rows[0].priority_score),
        });
      }
      return rows;
    });

    this.gateway.emitProposalsUpdated({
      count: persisted.length,
      stats: solved.stats,
      solveLatencyMs: solved.solve_latency_ms,
    });

    return {
      proposals: persisted,
      solve_latency_ms: solved.solve_latency_ms,
      ilp_latency_ms: solved.ilp_latency_ms,
      stats: solved.stats,
    };
  }

  /**
   * Atomic Multi-Party Swap Execution (1-way pickup, 2-way, or 3-way cycle).
   * Acquires PostgreSQL SELECT ... FOR UPDATE row locks one at a time in deterministic
   * ascending ID order: workers (ASC), then shifts (ASC), then the proposal row,
   * preventing deadlocks and concurrent cap breaches regardless of planner order.
   */
  async executeProposal(proposalId: number, executedBy = 'one-tap-console') {
    const result = await this.db.withTransaction(async (client) => {
      // Read proposal metadata WITHOUT locking first so we strictly enforce global lock hierarchy:
      // Level 1: workers (ASC) -> Level 2: shifts (ASC) -> Level 3: swap_proposals.
      // This eliminates AB-BA deadlocks when expiring competing proposals.
      const propMetaRes = await client.query<{
        id: number;
        cycle_length: 1 | 2 | 3;
        legs_json: SwapLegRecord[];
        status: string;
      }>(
        'SELECT id, cycle_length, legs_json, status FROM swap_proposals WHERE id = $1',
        [proposalId],
      );

      const proposalMeta = propMetaRes.rows[0];
      if (!proposalMeta) {
        throw new NotFoundException(`Swap proposal #${proposalId} not found`);
      }
      if (proposalMeta.status !== 'PROPOSED') {
        throw new ConflictException(
          `Swap proposal #${proposalId} is already ${proposalMeta.status}`,
        );
      }

      const legs: SwapLegRecord[] = proposalMeta.legs_json;
      const workerIds = sortLockIds(
        legs.flatMap((l) => [l.from_worker_id, l.to_worker_id]),
      );
      const shiftIds = sortLockIds(legs.map((l) => l.shift_id));

      // Level 1: Lock workers one row at a time, in ascending ID order.
      // Issuing one `WHERE id = $1 FOR UPDATE` per row makes the acquisition
      // order explicit in application code, so deadlock-freedom does not depend
      // on the PostgreSQL planner's row order for a multi-row `id = ANY(...)`
      // scan (which is not contractually guaranteed to follow ORDER BY).
      type LockedWorkerRow = {
        id: number;
        name: string;
        visa_status: 'F1' | 'DOMESTIC';
        weekly_hour_cap: string;
        min_rest_hours: string;
        qualifications: string[];
      };
      const lockedWorkerRows: LockedWorkerRow[] = [];
      for (const workerId of workerIds) {
        const res = await client.query<LockedWorkerRow>(
          `SELECT id, name, visa_status, weekly_hour_cap, min_rest_hours, qualifications
           FROM workers
           WHERE id = $1
           FOR UPDATE`,
          [workerId],
        );
        if (res.rows[0]) lockedWorkerRows.push(res.rows[0]);
      }

      // Level 2: Lock shifts one row at a time, in ascending ID order.
      type LockedShiftRow = {
        id: number;
        worker_id: number;
        dining_hall: string;
        station: string;
        starts_at: Date;
        ends_at: Date;
        duration_hours: string;
        week_start: Date | string;
        status: 'ASSIGNED' | 'OPEN_FOR_SWAP' | 'COMPLETED';
        version: number;
      };
      const lockedShiftRows: LockedShiftRow[] = [];
      for (const shiftId of shiftIds) {
        const res = await client.query<LockedShiftRow>(
          `SELECT id, worker_id, dining_hall, station, starts_at, ends_at,
                  duration_hours, week_start, status, version
           FROM shifts
           WHERE id = $1
           FOR UPDATE`,
          [shiftId],
        );
        if (res.rows[0]) lockedShiftRows.push(res.rows[0]);
      }

      // Level 3: Now lock & re-verify proposal status after workers & shifts are locked
      const propLockedRes = await client.query<{
        id: number;
        cycle_length: 1 | 2 | 3;
        status: string;
      }>(
        'SELECT id, cycle_length, status FROM swap_proposals WHERE id = $1 FOR UPDATE',
        [proposalId],
      );
      const proposal = propLockedRes.rows[0];
      if (!proposal || proposal.status !== 'PROPOSED') {
        throw new ConflictException(
          `Swap proposal #${proposalId} is already ${proposal?.status ?? 'MISSING'}`,
        );
      }

      // Fetch all current shifts & class blocks for locked workers
      const allShiftsRes = await client.query<{
        id: number;
        worker_id: number;
        dining_hall: string;
        station: string;
        starts_at: Date;
        ends_at: Date;
        duration_hours: string;
        week_start: Date | string;
        status: 'ASSIGNED' | 'OPEN_FOR_SWAP' | 'COMPLETED';
        version: number;
      }>(
        `SELECT id, worker_id, dining_hall, station, starts_at, ends_at,
                duration_hours, week_start, status, version
         FROM shifts
         WHERE worker_id = ANY($1::int[])`,
        [workerIds],
      );

      const allBlocksRes = await client.query<{
        id: number;
        worker_id: number;
        starts_at: Date;
        ends_at: Date;
        kind: 'CLASS' | 'EXAM';
        course_code: string;
      }>(
        `SELECT id, worker_id, starts_at, ends_at, kind, course_code
         FROM class_blocks
         WHERE worker_id = ANY($1::int[])`,
        [workerIds],
      );

      const workersById = new Map<number, WorkerRecord>(
        lockedWorkerRows.map((w) => [
          w.id,
          {
            id: w.id,
            name: w.name,
            visa_status: w.visa_status,
            weekly_hour_cap: Number(w.weekly_hour_cap),
            min_rest_hours: Number(w.min_rest_hours),
            qualifications: w.qualifications,
          },
        ]),
      );

      const toShiftRecord = (s: LockedShiftRow): ShiftRecord => ({
        id: s.id,
        worker_id: s.worker_id,
        dining_hall: s.dining_hall,
        station: s.station,
        starts_at: new Date(s.starts_at),
        ends_at: new Date(s.ends_at),
        duration_hours: Number(s.duration_hours),
        week_start: normalizeDate(s.week_start),
        status: s.status,
        version: s.version,
      });

      const lockedShiftsById = new Map<number, ShiftRecord>(
        lockedShiftRows.map((s) => [s.id, toShiftRecord(s)]),
      );

      const allWorkerShifts = new Map<number, ShiftRecord[]>();
      for (const s of allShiftsRes.rows) {
        const rec = toShiftRecord(s);
        if (!allWorkerShifts.has(rec.worker_id)) {
          allWorkerShifts.set(rec.worker_id, []);
        }
        allWorkerShifts.get(rec.worker_id)!.push(rec);
      }

      const allWorkerBlocks = new Map<number, ClassBlockRecord[]>();
      for (const b of allBlocksRes.rows) {
        const rec: ClassBlockRecord = {
          id: b.id,
          worker_id: b.worker_id,
          starts_at: new Date(b.starts_at),
          ends_at: new Date(b.ends_at),
          kind: b.kind,
          course_code: b.course_code,
        };
        if (!allWorkerBlocks.has(rec.worker_id)) {
          allWorkerBlocks.set(rec.worker_id, []);
        }
        allWorkerBlocks.get(rec.worker_id)!.push(rec);
      }

      const compliance = verifyAtomicSwapCompliance({
        legs,
        workersById,
        lockedShiftsById,
        allWorkerShifts,
        allWorkerBlocks,
      });

      if (!compliance.valid) {
        throw new ConflictException({
          message: 'Atomic swap rejected by transactional compliance guard',
          violations: compliance.violations,
        });
      }

      // Atomically reassign every leg's shift
      for (const leg of legs) {
        await client.query(
          `UPDATE shifts
           SET worker_id = $1, status = 'ASSIGNED', version = version + 1
           WHERE id = $2`,
          [leg.to_worker_id, leg.shift_id],
        );
      }

      // Mark open swap requests for these shifts as EXECUTED
      await client.query(
        `UPDATE swap_requests
         SET status = 'EXECUTED'
         WHERE shift_id = ANY($1::int[]) AND status = 'OPEN'`,
        [shiftIds],
      );

      // Mark this proposal EXECUTED
      await client.query(
        `UPDATE swap_proposals
         SET status = 'EXECUTED', executed_at = NOW()
         WHERE id = $1`,
        [proposalId],
      );

      // Expire any other PROPOSED proposals that reference any transferred shift
      await client.query(
        `UPDATE swap_proposals
         SET status = 'EXPIRED'
         WHERE id <> $1
           AND status = 'PROPOSED'
           AND EXISTS (
             SELECT 1 FROM jsonb_array_elements(legs_json) AS elem
             WHERE (elem->>'shift_id')::int = ANY($2::int[])
           )`,
        [proposalId, shiftIds],
      );

      // Write immutable audit trail
      const auditRes = await client.query(
        `INSERT INTO swap_audit_log
           (proposal_id, cycle_length, legs_json, worker_hours_snapshot, compliance_verified, executed_by)
         VALUES ($1, $2, $3::jsonb, $4::jsonb, TRUE, $5)
         RETURNING *`,
        [
          proposalId,
          proposal.cycle_length,
          JSON.stringify(legs),
          JSON.stringify(compliance.workerHoursSnapshot),
          executedBy,
        ],
      );

      return {
        audit: auditRes.rows[0],
        workerHoursSnapshot: compliance.workerHoursSnapshot,
      };
    });

    this.gateway.emitSwapExecuted({
      proposalId,
      auditId: result.audit.id,
      cycleLength: result.audit.cycle_length,
      workerHoursSnapshot: result.workerHoursSnapshot,
    });
    this.gateway.emitBoardUpdated({
      action: 'swap_executed',
      proposalId,
    });

    return result;
  }

  async getAuditLog() {
    const res = await this.db.query(
      `SELECT id, proposal_id, cycle_length, legs_json, worker_hours_snapshot,
              compliance_verified, executed_by, executed_at
       FROM swap_audit_log
       ORDER BY executed_at DESC, id DESC
       LIMIT 50`,
    );
    return res.rows;
  }
}
