from __future__ import annotations

from datetime import date, datetime, timezone, timedelta

from fastapi.testclient import TestClient

from app.main import app
from app.models import (
    ClassBlockInput,
    ComplianceCheckRequest,
    ShiftInput,
    SolveRequest,
    SwapLeg,
    SwapRequestInput,
    WorkerInput,
)
from app.solver import check_proposal_compliance, evaluate_worker_transfer, solve_cycles

EST = timezone(timedelta(hours=-5))
WEEK = date(2026, 12, 14)


def dt(day: int, hour: int, minute: int = 0) -> datetime:
    return datetime(2026, 12, day, hour, minute, tzinfo=EST)


def test_f1_20h_exact_boundary_pass_and_fail() -> None:
    # F-1 worker at 19.5h/20.0h: +0.5h => 20.0h PASS; +1.0h => 20.5h FAIL
    worker = WorkerInput(
        id=1,
        name="F1 Boundary Student",
        visa_status="F1",
        weekly_hour_cap=20.0,
        min_rest_hours=8.0,
        qualifications=["cashier"],
    )
    existing = [
        ShiftInput(id=1, worker_id=1, dining_hall="C3", station="cashier", starts_at=dt(14, 10), ends_at=dt(14, 16, 30), duration_hours=6.5, week_start=WEEK),
        ShiftInput(id=2, worker_id=1, dining_hall="C3", station="cashier", starts_at=dt(15, 10), ends_at=dt(15, 16, 30), duration_hours=6.5, week_start=WEEK),
        ShiftInput(id=3, worker_id=1, dining_hall="C3", station="cashier", starts_at=dt(16, 10), ends_at=dt(16, 16, 30), duration_hours=6.5, week_start=WEEK),
    ]
    shift_half = ShiftInput(id=4, worker_id=2, dining_hall="C3", station="cashier", starts_at=dt(18, 10), ends_at=dt(18, 10, 30), duration_hours=0.5, week_start=WEEK)
    shift_one = ShiftInput(id=5, worker_id=2, dining_hall="C3", station="cashier", starts_at=dt(18, 10), ends_at=dt(18, 11, 0), duration_hours=1.0, week_start=WEEK)

    res_pass = evaluate_worker_transfer(worker, existing, [], [shift_half], set())
    assert res_pass.passed is True
    assert res_pass.hours_before == 19.5
    assert res_pass.hours_after == 20.0

    res_fail = evaluate_worker_transfer(worker, existing, [], [shift_one], set())
    assert res_fail.passed is False
    assert res_fail.hours_after == 20.5
    assert any("F-1 20.0h legal cap" in v for v in res_fail.violations)

    # Even if weekly_hour_cap is misconfigured above 20.0 for F1, solver hard-clamps to 20.0
    misconfigured_f1 = worker.model_copy(update={"weekly_hour_cap": 25.0})
    res_clamped = evaluate_worker_transfer(misconfigured_f1, existing, [], [shift_one], set())
    assert res_clamped.passed is False
    assert res_clamped.effective_cap == 20.0


def test_exam_conflict_rejection() -> None:
    worker = WorkerInput(id=1, name="Exam Student", visa_status="F1", weekly_hour_cap=20.0, qualifications=["grill"])
    blocks = [
        ClassBlockInput(id=1, worker_id=1, starts_at=dt(15, 14), ends_at=dt(15, 16), kind="EXAM", course_code="CSE 535")
    ]
    incoming = ShiftInput(id=10, worker_id=2, dining_hall="C3", station="grill", starts_at=dt(15, 15), ends_at=dt(15, 19), duration_hours=4.0, week_start=WEEK)

    res = evaluate_worker_transfer(worker, [], blocks, [incoming], set())
    assert res.passed is False
    assert any("EXAM CSE 535" in v for v in res.violations)


def test_min_rest_gap_rejection_and_boundary() -> None:
    worker = WorkerInput(id=1, name="Rest Student", visa_status="DOMESTIC", weekly_hour_cap=28.0, min_rest_hours=8.0, qualifications=["prep"])
    existing = [
        ShiftInput(id=1, worker_id=1, dining_hall="Goodyear", station="prep", starts_at=dt(14, 16), ends_at=dt(14, 22), duration_hours=6.0, week_start=WEEK)
    ]
    # Next shift starts at 05:30 -> 7.5h gap (FAIL)
    too_soon = ShiftInput(id=2, worker_id=2, dining_hall="Goodyear", station="prep", starts_at=dt(15, 5, 30), ends_at=dt(15, 9, 30), duration_hours=4.0, week_start=WEEK)
    # Next shift starts at 06:00 -> 8.0h gap (PASS)
    exact_gap = ShiftInput(id=3, worker_id=2, dining_hall="Goodyear", station="prep", starts_at=dt(15, 6, 0), ends_at=dt(15, 10, 0), duration_hours=4.0, week_start=WEEK)

    res_fail = evaluate_worker_transfer(worker, existing, [], [too_soon], set())
    assert res_fail.passed is False
    assert any("Rest gap" in v for v in res_fail.violations)

    res_pass = evaluate_worker_transfer(worker, existing, [], [exact_gap], set())
    assert res_pass.passed is True


def test_station_qualification_rejection() -> None:
    worker = WorkerInput(id=1, name="Cashier Only", visa_status="F1", weekly_hour_cap=20.0, qualifications=["cashier"])
    grill_shift = ShiftInput(id=10, worker_id=2, dining_hall="C3", station="grill", starts_at=dt(15, 12), ends_at=dt(15, 16), duration_hours=4.0, week_start=WEEK)

    res = evaluate_worker_transfer(worker, [], [], [grill_shift], set())
    assert res.passed is False
    assert any("lacks station qualification 'grill'" in v for v in res.violations)


def test_pure_three_way_cycle_with_zero_two_way_cycles() -> None:
    # A (grill, prep) holds grill; B (grill, barista) holds barista; C (barista, prep) holds prep
    # All near F-1 20h cap so no 1-way pickups exist either!
    workers = [
        WorkerInput(id=1, name="Rohan", visa_status="F1", weekly_hour_cap=20.0, qualifications=["grill", "prep"]),
        WorkerInput(id=2, name="Priya", visa_status="F1", weekly_hour_cap=20.0, qualifications=["grill", "barista"]),
        WorkerInput(id=3, name="Lucas", visa_status="F1", weekly_hour_cap=20.0, qualifications=["barista", "prep"]),
    ]
    shifts = [
        # Base 16h each + 4h open shift = 20.0h each
        ShiftInput(id=1, worker_id=1, dining_hall="C3", station="grill", starts_at=dt(14, 10), ends_at=dt(14, 18), duration_hours=8.0, week_start=WEEK),
        ShiftInput(id=2, worker_id=1, dining_hall="C3", station="prep",  starts_at=dt(18, 10), ends_at=dt(18, 18), duration_hours=8.0, week_start=WEEK),
        ShiftInput(id=3, worker_id=1, dining_hall="C3", station="grill", starts_at=dt(15, 14), ends_at=dt(15, 18), duration_hours=4.0, week_start=WEEK, status="OPEN_FOR_SWAP"),

        ShiftInput(id=4, worker_id=2, dining_hall="Putnams", station="barista", starts_at=dt(14, 10), ends_at=dt(14, 18), duration_hours=8.0, week_start=WEEK),
        ShiftInput(id=5, worker_id=2, dining_hall="C3",      station="grill",   starts_at=dt(18, 10), ends_at=dt(18, 18), duration_hours=8.0, week_start=WEEK),
        ShiftInput(id=6, worker_id=2, dining_hall="Putnams", station="barista", starts_at=dt(17, 12), ends_at=dt(17, 16), duration_hours=4.0, week_start=WEEK, status="OPEN_FOR_SWAP"),

        ShiftInput(id=7, worker_id=3, dining_hall="Goodyear", station="prep",    starts_at=dt(14, 10), ends_at=dt(14, 18), duration_hours=8.0, week_start=WEEK),
        ShiftInput(id=8, worker_id=3, dining_hall="Putnams",  station="barista", starts_at=dt(18, 10), ends_at=dt(18, 18), duration_hours=8.0, week_start=WEEK),
        ShiftInput(id=9, worker_id=3, dining_hall="Goodyear", station="prep",    starts_at=dt(16, 10), ends_at=dt(16, 14), duration_hours=4.0, week_start=WEEK, status="OPEN_FOR_SWAP"),
    ]
    requests = [
        SwapRequestInput(id=1, shift_id=3, requester_id=1),
        SwapRequestInput(id=2, shift_id=6, requester_id=2),
        SwapRequestInput(id=3, shift_id=9, requester_id=3),
    ]

    resp = solve_cycles(SolveRequest(workers=workers, shifts=shifts, swap_requests=requests))
    assert len(resp.direct_pickups) == 0
    assert resp.stats["two_way_cycles_found"] == 0
    assert resp.stats["three_way_cycles_found"] == 1
    assert len(resp.cycles) == 1
    assert resp.cycles[0].cycle_length == 3
    assert resp.cycles[0].in_optimal_batch is True
    assert resp.optimal_batch_shifts_resolved == 3


def test_ilp_disjoint_cycle_packing_selects_max_weight_non_overlapping() -> None:
    # 5 workers all qualified for cashier, 4h shifts on distinct days -> overlapping 2-way & 3-way cycles
    # ILP must select a 2-way + 3-way disjoint pair resolving all 5 shifts with 0 shared workers/shifts!
    workers = [
        WorkerInput(id=i, name=f"W{i}", visa_status="F1", weekly_hour_cap=20.0, qualifications=["cashier"])
        for i in range(1, 6)
    ]
    shifts = [
        ShiftInput(
            id=i,
            worker_id=i,
            dining_hall="C3",
            station="cashier",
            starts_at=dt(13 + i, 12),
            ends_at=dt(13 + i, 16),
            duration_hours=4.0,
            week_start=WEEK,
            status="OPEN_FOR_SWAP",
        )
        for i in range(1, 6)
    ]
    requests = [SwapRequestInput(id=i, shift_id=i, requester_id=i) for i in range(1, 6)]

    resp = solve_cycles(
        SolveRequest(workers=workers, shifts=shifts, swap_requests=requests, include_one_way_pickups=False)
    )
    selected = [c for c in resp.cycles if c.in_optimal_batch]
    # 5 shifts packed into one 3-cycle + one 2-cycle => all 5 resolved!
    assert resp.optimal_batch_shifts_resolved == 5
    seen_shifts: set[int] = set()
    seen_workers: set[int] = set()
    for c in selected:
        for leg in c.legs:
            assert leg.shift_id not in seen_shifts
            seen_shifts.add(leg.shift_id)
            seen_workers.add(leg.from_worker_id)
    assert len(seen_shifts) == 5
    assert len(seen_workers) == 5


def test_direct_one_way_pickup_and_api_endpoints() -> None:
    client = TestClient(app)
    assert client.get("/health").status_code == 200

    workers = [
        WorkerInput(id=1, name="Poster", visa_status="F1", weekly_hour_cap=20.0, qualifications=["cashier"]),
        WorkerInput(id=2, name="EligibleFriend", visa_status="F1", weekly_hour_cap=20.0, qualifications=["cashier"]),
        WorkerInput(id=3, name="CappedFriend", visa_status="F1", weekly_hour_cap=20.0, qualifications=["cashier"]),
    ]
    shifts = [
        ShiftInput(id=1, worker_id=1, dining_hall="C3", station="cashier", starts_at=dt(15, 14), ends_at=dt(15, 18), duration_hours=4.0, week_start=WEEK, status="OPEN_FOR_SWAP"),
        # EligibleFriend at 14h -> +4h = 18h (PASS)
        ShiftInput(id=2, worker_id=2, dining_hall="C3", station="cashier", starts_at=dt(14, 10), ends_at=dt(14, 17), duration_hours=7.0, week_start=WEEK),
        ShiftInput(id=3, worker_id=2, dining_hall="C3", station="cashier", starts_at=dt(17, 10), ends_at=dt(17, 17), duration_hours=7.0, week_start=WEEK),
        # CappedFriend at 18h -> +4h = 22h (FAIL)
        ShiftInput(id=4, worker_id=3, dining_hall="C3", station="cashier", starts_at=dt(14, 10), ends_at=dt(14, 19), duration_hours=9.0, week_start=WEEK),
        ShiftInput(id=5, worker_id=3, dining_hall="C3", station="cashier", starts_at=dt(17, 10), ends_at=dt(17, 19), duration_hours=9.0, week_start=WEEK),
    ]
    requests = [SwapRequestInput(id=1, shift_id=1, requester_id=1)]

    solve_payload = SolveRequest(workers=workers, shifts=shifts, swap_requests=requests).model_dump(mode="json")
    r = client.post("/solve/cycles", json=solve_payload)
    assert r.status_code == 200
    data = r.json()
    assert len(data["direct_pickups"]) == 1
    assert data["direct_pickups"][0]["legs"][0]["to_worker_id"] == 2

    # Check compliance endpoint on valid vs invalid leg
    valid_leg = data["direct_pickups"][0]["legs"][0]
    c_ok = client.post(
        "/compliance/check",
        json={
            "workers": solve_payload["workers"],
            "class_blocks": [],
            "shifts": solve_payload["shifts"],
            "legs": [valid_leg],
        },
    )
    assert c_ok.status_code == 200
    assert c_ok.json()["valid"] is True

    bad_leg = dict(valid_leg, to_worker_id=3, to_worker_name="CappedFriend")
    c_bad = client.post(
        "/compliance/check",
        json={
            "workers": solve_payload["workers"],
            "class_blocks": [],
            "shifts": solve_payload["shifts"],
            "legs": [bad_leg],
        },
    )
    assert c_bad.status_code == 200
    assert c_bad.json()["valid"] is False
