from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Literal

from pydantic import BaseModel, Field, model_validator


VisaStatus = Literal["F1", "DOMESTIC"]
BlockKind = Literal["CLASS", "EXAM"]
ShiftStatus = Literal["ASSIGNED", "OPEN_FOR_SWAP", "COMPLETED"]

# Hard upper bounds on request size. They keep a single request from turning the
# O(n^2) edge build / O(n^3) 3-cycle enumeration into a CPU or memory DoS, while
# staying far above any realistic UB Campus Dining instance (the 250-worker
# benchmark has 79 open requests).
MAX_WORKERS = 1_000
MAX_SHIFTS = 5_000
MAX_CLASS_BLOCKS = 5_000
MAX_SWAP_REQUESTS = 300
MAX_LEGS = 10

PgId = Field(ge=1, le=2_147_483_647)


def _as_utc(value: datetime) -> datetime:
    """Treat naive datetimes as UTC so aware/naive comparisons never raise."""
    if value.tzinfo is None or value.tzinfo.utcoffset(value) is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


class WorkerInput(BaseModel):
    id: int = PgId
    name: str = Field(max_length=120)
    visa_status: VisaStatus
    weekly_hour_cap: float = Field(gt=0, le=168)
    min_rest_hours: float = Field(default=8.0, ge=0, le=24)
    qualifications: list[str] = Field(default_factory=list, max_length=50)


class ClassBlockInput(BaseModel):
    id: int | None = Field(default=None, ge=1, le=2_147_483_647)
    worker_id: int = PgId
    starts_at: datetime
    ends_at: datetime
    kind: BlockKind
    course_code: str = Field(max_length=40)

    @model_validator(mode="after")
    def _normalize(self) -> "ClassBlockInput":
        self.starts_at = _as_utc(self.starts_at)
        self.ends_at = _as_utc(self.ends_at)
        return self


class ShiftInput(BaseModel):
    id: int = PgId
    worker_id: int = PgId
    dining_hall: str = Field(max_length=120)
    station: str = Field(max_length=60)
    starts_at: datetime
    ends_at: datetime
    duration_hours: float = Field(ge=0, le=24)
    week_start: date
    status: ShiftStatus = "ASSIGNED"

    @model_validator(mode="after")
    def _normalize(self) -> "ShiftInput":
        self.starts_at = _as_utc(self.starts_at)
        self.ends_at = _as_utc(self.ends_at)
        if self.ends_at <= self.starts_at:
            raise ValueError("shift ends_at must be after starts_at")
        # Never trust a caller-supplied duration for the F-1 cap check: derive it
        # from the timestamps, mirroring the DB generated column
        # ROUND(EXTRACT(EPOCH FROM (ends_at - starts_at)) / 3600, 2).
        self.duration_hours = round(
            (self.ends_at - self.starts_at).total_seconds() / 3600.0, 2
        )
        return self


class SwapRequestInput(BaseModel):
    id: int = PgId
    shift_id: int = PgId
    requester_id: int = PgId
    preferred_stations: list[str] = Field(default_factory=list, max_length=20)
    note: str = Field(default="", max_length=500)


class SwapLeg(BaseModel):
    shift_id: int = PgId
    request_id: int | None = Field(default=None, ge=1, le=2_147_483_647)
    from_worker_id: int = PgId
    from_worker_name: str = Field(max_length=120)
    to_worker_id: int = PgId
    to_worker_name: str = Field(max_length=120)
    dining_hall: str = Field(max_length=120)
    station: str = Field(max_length=60)
    starts_at: datetime
    ends_at: datetime
    duration_hours: float = Field(ge=0, le=24)
    week_start: date

    @model_validator(mode="after")
    def _normalize(self) -> "SwapLeg":
        self.starts_at = _as_utc(self.starts_at)
        self.ends_at = _as_utc(self.ends_at)
        return self


class WorkerComplianceDetail(BaseModel):
    worker_id: int
    worker_name: str
    visa_status: VisaStatus
    effective_cap: float
    hours_before: float
    hours_after: float
    delta_hours: float
    passed: bool
    violations: list[str] = Field(default_factory=list)


class SwapProposalCandidate(BaseModel):
    proposal_key: str
    cycle_length: Literal[1, 2, 3]
    legs: list[SwapLeg]
    worker_compliance: list[WorkerComplianceDetail]
    exam_conflicts_resolved: int
    priority_score: float
    in_optimal_batch: bool = False


class SolveRequest(BaseModel):
    workers: list[WorkerInput] = Field(max_length=MAX_WORKERS)
    class_blocks: list[ClassBlockInput] = Field(default_factory=list, max_length=MAX_CLASS_BLOCKS)
    shifts: list[ShiftInput] = Field(max_length=MAX_SHIFTS)
    swap_requests: list[SwapRequestInput] = Field(max_length=MAX_SWAP_REQUESTS)
    include_one_way_pickups: bool = True
    max_pickups_per_shift: int = Field(default=5, ge=1, le=50)


class SolveResponse(BaseModel):
    direct_pickups: list[SwapProposalCandidate]
    cycles: list[SwapProposalCandidate]
    optimal_batch_keys: list[str]
    optimal_batch_shifts_resolved: int
    solve_latency_ms: float
    ilp_latency_ms: float
    stats: dict[str, int | float]


class ComplianceCheckRequest(BaseModel):
    workers: list[WorkerInput] = Field(max_length=MAX_WORKERS)
    class_blocks: list[ClassBlockInput] = Field(default_factory=list, max_length=MAX_CLASS_BLOCKS)
    shifts: list[ShiftInput] = Field(max_length=MAX_SHIFTS)
    legs: list[SwapLeg] = Field(max_length=MAX_LEGS)


class ComplianceCheckResponse(BaseModel):
    valid: bool
    worker_compliance: list[WorkerComplianceDetail]
    violations: list[str]
