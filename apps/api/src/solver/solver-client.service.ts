import { Injectable, ServiceUnavailableException } from '@nestjs/common';

export interface SolverLeg {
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

export interface SolverWorkerCompliance {
  worker_id: number;
  worker_name: string;
  visa_status: 'F1' | 'DOMESTIC';
  effective_cap: number;
  hours_before: number;
  hours_after: number;
  delta_hours: number;
  passed: boolean;
  violations: string[];
}

export interface SolverProposalCandidate {
  proposal_key: string;
  cycle_length: 1 | 2 | 3;
  legs: SolverLeg[];
  worker_compliance: SolverWorkerCompliance[];
  exam_conflicts_resolved: number;
  priority_score: number;
  in_optimal_batch: boolean;
}

export interface SolveCyclesResponse {
  direct_pickups: SolverProposalCandidate[];
  cycles: SolverProposalCandidate[];
  optimal_batch_keys: string[];
  optimal_batch_shifts_resolved: number;
  solve_latency_ms: number;
  ilp_latency_ms: number;
  stats: Record<string, number>;
}

@Injectable()
export class SolverClientService {
  private readonly baseUrl =
    process.env.SOLVER_URL || 'http://127.0.0.1:8003';

  async solveCycles(payload: unknown): Promise<SolveCyclesResponse> {
    let resp: Response;
    try {
      resp = await fetch(`${this.baseUrl}/solve/cycles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      throw new ServiceUnavailableException(
        `Solver service unreachable at ${this.baseUrl}: ${(err as Error).message}`,
      );
    }

    if (!resp.ok) {
      const text = await resp.text();
      throw new ServiceUnavailableException(
        `Solver service error (${resp.status}): ${text}`,
      );
    }

    return (await resp.json()) as SolveCyclesResponse;
  }
}
