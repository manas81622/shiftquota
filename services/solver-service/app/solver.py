from __future__ import annotations

import os
import time
from collections import defaultdict
from datetime import date, datetime

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp

from .models import (
    ClassBlockInput,
    ComplianceCheckRequest,
    ComplianceCheckResponse,
    ShiftInput,
    SolveRequest,
    SolveResponse,
    SwapLeg,
    SwapProposalCandidate,
    WorkerComplianceDetail,
    WorkerInput,
)

F1_LEGAL_WEEKLY_CAP = 20.0
EPS = 1e-6

# Resource caps (override with env vars). MAX_CANDIDATES bounds how many
# proposal candidates a single solve may materialize; MILP_TIME_LIMIT_S bounds
# the branch-and-bound search inside scipy.optimize.milp.
MAX_CANDIDATES = int(os.environ.get("SOLVER_MAX_CANDIDATES", "20000"))
MILP_TIME_LIMIT_S = float(os.environ.get("SOLVER_MILP_TIME_LIMIT_S", "10"))


class SolverLimitExceeded(Exception):
    """Raised when a solve would exceed MAX_CANDIDATES."""


def effective_weekly_cap(worker: WorkerInput) -> float:
    if worker.visa_status == "F1":
        return min(float(worker.weekly_hour_cap), F1_LEGAL_WEEKLY_CAP)
    return float(worker.weekly_hour_cap)


def intervals_overlap(a_start: datetime, a_end: datetime, b_start: datetime, b_end: datetime) -> bool:
    return a_start < b_end and b_start < a_end


def rest_gap_hours(a_start: datetime, a_end: datetime, b_start: datetime, b_end: datetime) -> float:
    if intervals_overlap(a_start, a_end, b_start, b_end):
        return -1.0
    if a_end <= b_start:
        return (b_start - a_end).total_seconds() / 3600.0
    return (a_start - b_end).total_seconds() / 3600.0


def has_exam_conflict(shift: ShiftInput, blocks: list[ClassBlockInput]) -> bool:
    return any(
        b.kind == "EXAM" and intervals_overlap(shift.starts_at, shift.ends_at, b.starts_at, b.ends_at)
        for b in blocks
    )


def evaluate_worker_transfer(
    worker: WorkerInput,
    worker_shifts: list[ShiftInput],
    worker_blocks: list[ClassBlockInput],
    incoming_shifts: list[ShiftInput],
    outgoing_shift_ids: set[int],
) -> WorkerComplianceDetail:
    violations: list[str] = []
    cap = effective_weekly_cap(worker)
    remaining_shifts = [s for s in worker_shifts if s.id not in outgoing_shift_ids]

    # 1. Station qualification check for all incoming shifts
    quals = set(worker.qualifications)
    for inc in incoming_shifts:
        if inc.station not in quals:
            violations.append(
                f"Worker {worker.name} lacks station qualification '{inc.station}'"
            )

    # 2. Class & Exam overlap check
    for inc in incoming_shifts:
        for block in worker_blocks:
            if intervals_overlap(inc.starts_at, inc.ends_at, block.starts_at, block.ends_at):
                violations.append(
                    f"Shift #{inc.id} overlaps {block.kind} {block.course_code}"
                )

    # 3. Shift overlap & minimum rest gap check (against remaining shifts + pairwise among incoming)
    all_post_shifts = remaining_shifts + incoming_shifts
    for idx, inc in enumerate(incoming_shifts):
        for rem in remaining_shifts:
            gap = rest_gap_hours(inc.starts_at, inc.ends_at, rem.starts_at, rem.ends_at)
            if gap < 0:
                violations.append(f"Shift #{inc.id} overlaps existing shift #{rem.id}")
            elif gap + EPS < worker.min_rest_hours:
                violations.append(
                    f"Rest gap between shift #{inc.id} and #{rem.id} is {gap:.2f}h (< {worker.min_rest_hours:.1f}h)"
                )
        for other in incoming_shifts[idx + 1 :]:
            gap = rest_gap_hours(inc.starts_at, inc.ends_at, other.starts_at, other.ends_at)
            if gap < 0:
                violations.append(f"Incoming shifts #{inc.id} and #{other.id} overlap")
            elif gap + EPS < worker.min_rest_hours:
                violations.append(
                    f"Rest gap between incoming shifts #{inc.id} and #{other.id} is {gap:.2f}h (< {worker.min_rest_hours:.1f}h)"
                )

    # 4. Weekly hour cap check across all affected billing weeks (strict F-1 20.0h cap)
    hours_before_by_week: dict[date, float] = defaultdict(float)
    for s in worker_shifts:
        hours_before_by_week[s.week_start] += float(s.duration_hours)

    hours_after_by_week: dict[date, float] = defaultdict(float)
    for s in all_post_shifts:
        hours_after_by_week[s.week_start] += float(s.duration_hours)

    affected_weeks = sorted(
        {s.week_start for s in incoming_shifts}
        | {s.week_start for s in worker_shifts if s.id in outgoing_shift_ids}
    )
    primary_week = incoming_shifts[0].week_start if incoming_shifts else (
        affected_weeks[0] if affected_weeks else None
    )

    for wk in affected_weeks:
        wk_after = round(hours_after_by_week[wk], 4)
        if wk_after > cap + EPS:
            label = "F-1 20.0h legal cap" if worker.visa_status == "F1" else f"{cap:.1f}h cap"
            violations.append(
                f"Week {wk.isoformat()} hours {wk_after:.2f}h exceeds {label}"
            )

    hours_before = round(hours_before_by_week[primary_week], 2) if primary_week else 0.0
    hours_after = round(hours_after_by_week[primary_week], 2) if primary_week else 0.0
    delta = round(hours_after - hours_before, 2)

    return WorkerComplianceDetail(
        worker_id=worker.id,
        worker_name=worker.name,
        visa_status=worker.visa_status,
        effective_cap=cap,
        hours_before=hours_before,
        hours_after=hours_after,
        delta_hours=delta,
        passed=len(violations) == 0,
        violations=violations,
    )


def check_proposal_compliance(req: ComplianceCheckRequest) -> ComplianceCheckResponse:
    workers_by_id = {w.id: w for w in req.workers}
    shifts_by_id = {s.id: s for s in req.shifts}
    shifts_by_worker: dict[int, list[ShiftInput]] = defaultdict(list)
    for s in req.shifts:
        shifts_by_worker[s.worker_id].append(s)

    blocks_by_worker: dict[int, list[ClassBlockInput]] = defaultdict(list)
    for b in req.class_blocks:
        blocks_by_worker[b.worker_id].append(b)

    global_violations: list[str] = []
    incoming_by_worker: dict[int, list[ShiftInput]] = defaultdict(list)
    outgoing_by_worker: dict[int, set[int]] = defaultdict(set)
    seen_shifts: set[int] = set()

    for leg in req.legs:
        if leg.shift_id in seen_shifts:
            global_violations.append(f"Duplicate shift #{leg.shift_id} in swap legs")
            continue
        seen_shifts.add(leg.shift_id)

        shift = shifts_by_id.get(leg.shift_id)
        if shift is None:
            global_violations.append(f"Shift #{leg.shift_id} not found")
            continue
        if shift.worker_id != leg.from_worker_id:
            global_violations.append(
                f"Shift #{leg.shift_id} owner mismatch (expected {leg.from_worker_id}, got {shift.worker_id})"
            )
        if leg.from_worker_id == leg.to_worker_id:
            global_violations.append(f"Self-transfer on shift #{leg.shift_id}")
            continue
        if leg.from_worker_id not in workers_by_id or leg.to_worker_id not in workers_by_id:
            global_violations.append(f"Unknown worker in leg for shift #{leg.shift_id}")
            continue

        outgoing_by_worker[leg.from_worker_id].add(leg.shift_id)
        incoming_by_worker[leg.to_worker_id].append(shift)

    involved_worker_ids = sorted(set(incoming_by_worker.keys()) | set(outgoing_by_worker.keys()))
    details: list[WorkerComplianceDetail] = []
    for wid in involved_worker_ids:
        w = workers_by_id[wid]
        detail = evaluate_worker_transfer(
            worker=w,
            worker_shifts=shifts_by_worker[wid],
            worker_blocks=blocks_by_worker[wid],
            incoming_shifts=incoming_by_worker[wid],
            outgoing_shift_ids=outgoing_by_worker[wid],
        )
        details.append(detail)
        global_violations.extend(detail.violations)

    return ComplianceCheckResponse(
        valid=len(global_violations) == 0 and len(req.legs) > 0,
        worker_compliance=details,
        violations=global_violations,
    )


def solve_optimal_disjoint_batch(candidates: list[SwapProposalCandidate]) -> tuple[set[str], float]:
    """Binary ILP (maximum-weight disjoint packing) via scipy.optimize.milp.

    Selects the highest-value set of simultaneously executable proposals such that:
      - Every open shift is transferred at most once.
      - Every involved worker participates in at most one selected proposal,
        guaranteeing zero cross-proposal F-1 cap or rest-gap interference.
    """
    t0 = time.perf_counter()
    if not candidates:
        return set(), 0.0

    n = len(candidates)
    # Maximize priority_score -> minimize -priority_score
    c = np.array([-cand.priority_score for cand in candidates], dtype=float)

    shift_to_indices: dict[int, list[int]] = defaultdict(list)
    worker_to_indices: dict[int, list[int]] = defaultdict(list)

    for idx, cand in enumerate(candidates):
        wids: set[int] = set()
        for leg in cand.legs:
            shift_to_indices[leg.shift_id].append(idx)
            wids.add(leg.from_worker_id)
            wids.add(leg.to_worker_id)
        for wid in wids:
            worker_to_indices[wid].append(idx)

    rows: list[np.ndarray] = []
    for indices in list(shift_to_indices.values()) + list(worker_to_indices.values()):
        if len(indices) > 1:
            row = np.zeros(n, dtype=float)
            row[indices] = 1.0
            rows.append(row)

    if rows:
        A = np.vstack(rows)
        constraints = LinearConstraint(A, lb=-np.inf, ub=np.ones(len(rows), dtype=float))
    else:
        constraints = None

    res = milp(
        c=c,
        integrality=np.ones(n, dtype=int),
        bounds=Bounds(lb=0.0, ub=1.0),
        constraints=constraints,
        options={"time_limit": MILP_TIME_LIMIT_S},
    )

    selected: set[str] = set()
    if res.success and res.x is not None:
        for idx, val in enumerate(res.x):
            if val > 0.5:
                selected.add(candidates[idx].proposal_key)

    ilp_ms = round((time.perf_counter() - t0) * 1000.0, 3)
    return selected, ilp_ms


def _guard_candidate_count(count: int) -> None:
    if count > MAX_CANDIDATES:
        raise SolverLimitExceeded(
            f"candidate proposals exceeded limit of {MAX_CANDIDATES}"
        )


def solve_cycles(req: SolveRequest) -> SolveResponse:
    t0 = time.perf_counter()

    workers_by_id = {w.id: w for w in req.workers}
    shifts_by_id = {s.id: s for s in req.shifts}
    shifts_by_worker: dict[int, list[ShiftInput]] = defaultdict(list)
    for s in req.shifts:
        shifts_by_worker[s.worker_id].append(s)

    blocks_by_worker: dict[int, list[ClassBlockInput]] = defaultdict(list)
    for b in req.class_blocks:
        blocks_by_worker[b.worker_id].append(b)

    # Filter valid open requests whose shift belongs to requester
    open_nodes = []
    for sr in req.swap_requests:
        shift = shifts_by_id.get(sr.shift_id)
        owner = workers_by_id.get(sr.requester_id)
        if shift is None or owner is None or shift.worker_id != owner.id:
            continue
        open_nodes.append((sr, owner, shift))

    open_nodes.sort(key=lambda item: item[0].id)

    exam_conflict_by_shift: dict[int, bool] = {
        shift.id: has_exam_conflict(shift, blocks_by_worker[owner.id])
        for _, owner, shift in open_nodes
    }

    # --- 1. Direct 1-Way Eligible Pickup Matches (replaces WhatsApp + UKG Pro hunting) ---
    direct_pickups: list[SwapProposalCandidate] = []
    if req.include_one_way_pickups:
        for sr, owner, shift in open_nodes:
            matches_for_shift: list[SwapProposalCandidate] = []
            for candidate_worker in req.workers:
                if candidate_worker.id == owner.id:
                    continue
                receiver_detail = evaluate_worker_transfer(
                    worker=candidate_worker,
                    worker_shifts=shifts_by_worker[candidate_worker.id],
                    worker_blocks=blocks_by_worker[candidate_worker.id],
                    incoming_shifts=[shift],
                    outgoing_shift_ids=set(),
                )
                if not receiver_detail.passed:
                    continue

                giver_detail = evaluate_worker_transfer(
                    worker=owner,
                    worker_shifts=shifts_by_worker[owner.id],
                    worker_blocks=blocks_by_worker[owner.id],
                    incoming_shifts=[],
                    outgoing_shift_ids={shift.id},
                )
                exam_hits = 1 if exam_conflict_by_shift[shift.id] else 0
                headroom = max(0.0, receiver_detail.effective_cap - receiver_detail.hours_after)
                priority = round(10.0 + 5.0 * exam_hits + min(headroom, 10.0) * 0.15, 3)

                leg = SwapLeg(
                    shift_id=shift.id,
                    request_id=sr.id,
                    from_worker_id=owner.id,
                    from_worker_name=owner.name,
                    to_worker_id=candidate_worker.id,
                    to_worker_name=candidate_worker.name,
                    dining_hall=shift.dining_hall,
                    station=shift.station,
                    starts_at=shift.starts_at,
                    ends_at=shift.ends_at,
                    duration_hours=shift.duration_hours,
                    week_start=shift.week_start,
                )
                matches_for_shift.append(
                    SwapProposalCandidate(
                        proposal_key=f"1w:{shift.id}:{owner.id}->{candidate_worker.id}",
                        cycle_length=1,
                        legs=[leg],
                        worker_compliance=[giver_detail, receiver_detail],
                        exam_conflicts_resolved=exam_hits,
                        priority_score=priority,
                    )
                )

            matches_for_shift.sort(key=lambda p: (-p.priority_score, p.legs[0].to_worker_id))
            direct_pickups.extend(matches_for_shift[: req.max_pickups_per_shift])
            _guard_candidate_count(len(direct_pickups))

    # --- 2. Directed Feasibility Graph for 2-Way & 3-Way Trade Cycles ---
    # Edge u -> v exists iff owner_v can legally take shift_u while giving up shift_v
    n_nodes = len(open_nodes)
    adj: dict[int, set[int]] = defaultdict(set)
    edge_compliance: dict[tuple[int, int], WorkerComplianceDetail] = {}

    for u in range(n_nodes):
        sr_u, owner_u, shift_u = open_nodes[u]
        for v in range(n_nodes):
            if u == v:
                continue
            sr_v, owner_v, shift_v = open_nodes[v]
            if owner_u.id == owner_v.id:
                continue
            detail_v = evaluate_worker_transfer(
                worker=owner_v,
                worker_shifts=shifts_by_worker[owner_v.id],
                worker_blocks=blocks_by_worker[owner_v.id],
                incoming_shifts=[shift_u],
                outgoing_shift_ids={shift_v.id},
            )
            if detail_v.passed:
                adj[u].add(v)
                edge_compliance[(u, v)] = detail_v

    cycles: list[SwapProposalCandidate] = []

    def make_leg(u_idx: int, v_idx: int) -> SwapLeg:
        sr_u, owner_u, shift_u = open_nodes[u_idx]
        _, owner_v, _ = open_nodes[v_idx]
        return SwapLeg(
            shift_id=shift_u.id,
            request_id=sr_u.id,
            from_worker_id=owner_u.id,
            from_worker_name=owner_u.name,
            to_worker_id=owner_v.id,
            to_worker_name=owner_v.name,
            dining_hall=shift_u.dining_hall,
            station=shift_u.station,
            starts_at=shift_u.starts_at,
            ends_at=shift_u.ends_at,
            duration_hours=shift_u.duration_hours,
            week_start=shift_u.week_start,
        )

    # Enumerate canonical 2-cycles (u < v, u -> v and v -> u)
    two_way_count = 0
    for u in range(n_nodes):
        for v in adj[u]:
            if v > u and u in adj[v]:
                legs = [make_leg(u, v), make_leg(v, u)]
                compliance = [edge_compliance[(v, u)], edge_compliance[(u, v)]]
                exam_hits = sum(
                    1 for idx in (u, v) if exam_conflict_by_shift[open_nodes[idx][2].id]
                )
                # Prefer resolving more shifts & exam conflicts; 2-way keeps F-1 hours intact
                priority = round(22.0 + 5.0 * exam_hits, 3)
                cycles.append(
                    SwapProposalCandidate(
                        proposal_key=f"2w:{open_nodes[u][2].id}<->{open_nodes[v][2].id}",
                        cycle_length=2,
                        legs=legs,
                        worker_compliance=compliance,
                        exam_conflicts_resolved=exam_hits,
                        priority_score=priority,
                    )
                )
                two_way_count += 1
                _guard_candidate_count(len(cycles))

    # Enumerate canonical 3-cycles (u < v, u < w, v != w, u -> v -> w -> u, distinct workers)
    three_way_count = 0
    for u in range(n_nodes):
        owner_u_id = open_nodes[u][1].id
        for v in adj[u]:
            if v <= u:
                continue
            owner_v_id = open_nodes[v][1].id
            for w in adj[v]:
                if w <= u or w == v:
                    continue
                if u not in adj[w]:
                    continue
                owner_w_id = open_nodes[w][1].id
                if len({owner_u_id, owner_v_id, owner_w_id}) < 3:
                    continue

                legs = [make_leg(u, v), make_leg(v, w), make_leg(w, u)]
                compliance = [
                    edge_compliance[(w, u)],
                    edge_compliance[(u, v)],
                    edge_compliance[(v, w)],
                ]
                exam_hits = sum(
                    1 for idx in (u, v, w) if exam_conflict_by_shift[open_nodes[idx][2].id]
                )
                priority = round(35.0 + 5.0 * exam_hits, 3)
                cycles.append(
                    SwapProposalCandidate(
                        proposal_key=(
                            f"3w:{open_nodes[u][2].id}->{open_nodes[v][2].id}->{open_nodes[w][2].id}"
                        ),
                        cycle_length=3,
                        legs=legs,
                        worker_compliance=compliance,
                        exam_conflicts_resolved=exam_hits,
                        priority_score=priority,
                    )
                )
                three_way_count += 1
                _guard_candidate_count(len(cycles))

    cycles.sort(key=lambda c: (-c.cycle_length, -c.priority_score, c.proposal_key))

    # --- 3. ILP Maximum-Weight Disjoint Packing across all candidate proposals ---
    all_candidates = cycles + direct_pickups
    optimal_keys, ilp_ms = solve_optimal_disjoint_batch(all_candidates)

    resolved_shifts: set[int] = set()
    for cand in all_candidates:
        if cand.proposal_key in optimal_keys:
            cand.in_optimal_batch = True
            for leg in cand.legs:
                resolved_shifts.add(leg.shift_id)

    total_ms = round((time.perf_counter() - t0) * 1000.0, 3)

    return SolveResponse(
        direct_pickups=direct_pickups,
        cycles=cycles,
        optimal_batch_keys=sorted(optimal_keys),
        optimal_batch_shifts_resolved=len(resolved_shifts),
        solve_latency_ms=total_ms,
        ilp_latency_ms=ilp_ms,
        stats={
            "open_requests": n_nodes,
            "feasible_edges": sum(len(vs) for vs in adj.values()),
            "direct_pickups_found": len(direct_pickups),
            "two_way_cycles_found": two_way_count,
            "three_way_cycles_found": three_way_count,
            "optimal_batch_size": len(optimal_keys),
            "optimal_batch_shifts_resolved": len(resolved_shifts),
        },
    )
