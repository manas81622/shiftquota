import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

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

  private readonly timeoutMs = Number(process.env.SOLVER_TIMEOUT_MS || 20_000);
  private readonly logger = new Logger(SolverClientService.name);

  async solveCycles(payload: unknown): Promise<SolveCyclesResponse> {
    let resp: Response;
    try {
      resp = await fetch(this.baseUrl + '/solve/cycles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        // Bound how long a discover request can hold an API worker.
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (err) {
      // Details (URL, cause) are logged server-side only; the global filter
      // returns a generic 503 message to the client.
      this.logger.error(
        'Solver unreachable at ' + this.baseUrl + ': ' + (err as Error).message,
      );
      throw new ServiceUnavailableException('Solver service unavailable');
    }

    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      this.logger.error('Solver error ' + resp.status + ': ' + text.slice(0, 2000));
      throw new ServiceUnavailableException('Solver service unavailable');
    }

    return (await resp.json()) as SolveCyclesResponse;
  }
}
