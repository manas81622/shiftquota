"""Deterministic Simulation Benchmark for ShiftQuota Solver.

Measures exact 2-way-only vs 2-way+3-way vs full (1-way+2-way+3-way) swap fill rates,
graph + ILP solve latency (ms), and hard F-1 / rest / qualification invariant violation rate
across 3 realistic UB Campus Dining scales (40, 100, and 250 student workers).

All results are deterministic, reproducible (fixed RNG seeds), and clearly labeled as
synthetic campus-dining simulations.
"""
from __future__ import annotations

import json
import random
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "services" / "solver-service"))

from app.models import (  # noqa: E402
    ClassBlockInput,
    ComplianceCheckRequest,
    ShiftInput,
    SolveRequest,
    SwapRequestInput,
    WorkerInput,
)
from app.solver import check_proposal_compliance, solve_cycles, solve_optimal_disjoint_batch  # noqa: E402

EST = timezone(timedelta(hours=-5))
WEEK = date(2026, 12, 14)
HALLS = ["C3 Dining Center", "Goodyear Dining", "Putnam's", "Crossroads Culinary"]
STATIONS = ["cashier", "grill", "prep", "barista", "dishroom"]
COURSES = ["CSE 535", "CSE 531", "CSE 574", "CSE 565", "EAS 503", "MTH 309"]


def generate_campus_instance(num_workers: int, seed: int) -> SolveRequest:
    rng = random.Random(seed)
    workers: list[WorkerInput] = []
    class_blocks: list[ClassBlockInput] = []
    shifts: list[ShiftInput] = []
    swap_requests: list[SwapRequestInput] = []

    shift_id = 1
    block_id = 1
    req_id = 1

    for wid in range(1, num_workers + 1):
        # 60% F-1 international students (20h legal cap), 40% domestic (28h cap)
        is_f1 = rng.random() < 0.60
        visa = "F1" if is_f1 else "DOMESTIC"
        cap = 20.0 if is_f1 else 28.0
        # Each worker qualified for 2 stations (creates realistic partial qualification overlap)
        quals = sorted(rng.sample(STATIONS, 2))
        workers.append(
            WorkerInput(
                id=wid,
                name=f"Student_{wid}",
                visa_status=visa,
                weekly_hour_cap=cap,
                min_rest_hours=8.0,
                qualifications=quals,
            )
        )

        # 2-3 class/exam blocks per worker across Mon-Fri
        chosen_days = rng.sample(range(5), k=rng.randint(2, 3))
        worker_blocks: list[ClassBlockInput] = []
        for d in chosen_days:
            start_h = rng.choice([9, 11, 13, 15])
            b = ClassBlockInput(
                id=block_id,
                worker_id=wid,
                starts_at=datetime(2026, 12, 14 + d, start_h, 0, tzinfo=EST),
                ends_at=datetime(2026, 12, 14 + d, start_h + 2, 0, tzinfo=EST),
                kind="EXAM" if rng.random() < 0.35 else "CLASS",
                course_code=rng.choice(COURSES),
            )
            block_id += 1
            worker_blocks.append(b)
            class_blocks.append(b)

        # Assign 3-5 shifts of 4.0h each staying within cap (most F-1 near 16-20h)
        target_shifts = rng.choice([4, 5]) if is_f1 else rng.choice([4, 5, 6])
        shift_days = sorted(rng.sample(range(7), k=target_shifts))
        worker_shifts: list[ShiftInput] = []
        for d in shift_days:
            start_h = rng.choice([8, 10, 12, 14, 16])
            s = ShiftInput(
                id=shift_id,
                worker_id=wid,
                dining_hall=rng.choice(HALLS),
                station=rng.choice(quals),
                starts_at=datetime(2026, 12, 14 + d, start_h, 0, tzinfo=EST),
                ends_at=datetime(2026, 12, 14 + d, start_h + 4, 0, tzinfo=EST),
                duration_hours=4.0,
                week_start=WEEK,
                status="ASSIGNED",
            )
            shift_id += 1
            worker_shifts.append(s)
            shifts.append(s)

        # ~32% of workers post 1 shift to the swap board
        if rng.random() < 0.32 and worker_shifts:
            posted = rng.choice(worker_shifts)
            posted.status = "OPEN_FOR_SWAP"
            swap_requests.append(
                SwapRequestInput(
                    id=req_id,
                    shift_id=posted.id,
                    requester_id=wid,
                    preferred_stations=quals,
                    note="Schedule conflict",
                )
            )
            req_id += 1

    return SolveRequest(
        workers=workers,
        class_blocks=class_blocks,
        shifts=shifts,
        swap_requests=swap_requests,
        include_one_way_pickups=True,
        max_pickups_per_shift=5,
    )


def run_benchmark() -> list[dict]:
    scales = [(40, 101), (100, 202), (250, 303)]
    results = []

    for num_workers, seed in scales:
        req = generate_campus_instance(num_workers, seed)
        open_count = len(req.swap_requests)

        # Run full solver (1-way + 2-way + 3-way)
        full_resp = solve_cycles(req)

        # Evaluate 2-way-only ILP packing
        two_way_only = [c for c in full_resp.cycles if c.cycle_length == 2]
        two_keys, _ = solve_optimal_disjoint_batch(two_way_only)
        two_resolved = len(
            {leg.shift_id for c in two_way_only if c.proposal_key in two_keys for leg in c.legs}
        )

        # Evaluate 2-way + 3-way ILP packing (no 1-way)
        cycles_only_keys, _ = solve_optimal_disjoint_batch(full_resp.cycles)
        cycles_resolved = len(
            {leg.shift_id for c in full_resp.cycles if c.proposal_key in cycles_only_keys for leg in c.legs}
        )

        # Verify 0% invariant violation rate on every proposal in full optimal disjoint batch
        violations = 0
        all_cands = full_resp.cycles + full_resp.direct_pickups
        selected = [c for c in all_cands if c.in_optimal_batch]
        for cand in selected:
            chk = check_proposal_compliance(
                ComplianceCheckRequest(
                    workers=req.workers,
                    class_blocks=req.class_blocks,
                    shifts=req.shifts,
                    legs=cand.legs,
                )
            )
            if not chk.valid:
                violations += 1

        results.append(
            {
                "workers": num_workers,
                "open_requests": open_count,
                "two_way_cycles_found": full_resp.stats["two_way_cycles_found"],
                "three_way_cycles_found": full_resp.stats["three_way_cycles_found"],
                "two_way_only_resolved": two_resolved,
                "two_way_only_fill_pct": round(100.0 * two_resolved / open_count, 1) if open_count else 0.0,
                "two_plus_three_resolved": cycles_resolved,
                "two_plus_three_fill_pct": round(100.0 * cycles_resolved / open_count, 1) if open_count else 0.0,
                "full_shiftquota_resolved": full_resp.optimal_batch_shifts_resolved,
                "full_shiftquota_fill_pct": round(100.0 * full_resp.optimal_batch_shifts_resolved / open_count, 1)
                if open_count
                else 0.0,
                "solve_latency_ms": full_resp.solve_latency_ms,
                "ilp_latency_ms": full_resp.ilp_latency_ms,
                "invariant_violations": violations,
            }
        )

    return results


if __name__ == "__main__":
    rows = run_benchmark()
    print("=== ShiftQuota Deterministic Campus-Dining Simulation Benchmark ===")
    header = (
        f"{'Workers':>7} | {'Open':>4} | {'2-Way Only':>14} | {'2+3-Way Cycles':>16} | "
        f"{'Full (1+2+3W)':>15} | {'Solve ms':>8} | {'ILP ms':>7} | {'Violations':>10}"
    )
    print(header)
    print("-" * len(header))
    for r in rows:
        print(
            f"{r['workers']:>7} | {r['open_requests']:>4} | "
            f"{r['two_way_only_resolved']:>3}/{r['open_requests']:<3} ({r['two_way_only_fill_pct']:>5.1f}%) | "
            f"{r['two_plus_three_resolved']:>3}/{r['open_requests']:<3} ({r['two_plus_three_fill_pct']:>5.1f}%) | "
            f"{r['full_shiftquota_resolved']:>3}/{r['open_requests']:<3} ({r['full_shiftquota_fill_pct']:>5.1f}%) | "
            f"{r['solve_latency_ms']:>8.2f} | {r['ilp_latency_ms']:>7.2f} | {r['invariant_violations']:>10}"
        )
    out_path = ROOT / "eval" / "benchmark_results.json"
    out_path.write_text(json.dumps(rows, indent=2) + "\n")
    print(f"\nSaved JSON results to {out_path}")
