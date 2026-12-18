from __future__ import annotations

from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field


VisaStatus = Literal["F1", "DOMESTIC"]
BlockKind = Literal["CLASS", "EXAM"]
ShiftStatus = Literal["ASSIGNED", "OPEN_FOR_SWAP", "COMPLETED"]


class WorkerInput(BaseModel):
    id: int
    name: str
    visa_status: VisaStatus
    weekly_hour_cap: float
    min_rest_hours: float = 8.0
    qualifications: list[str] = Field(default_factory=list)


class ClassBlockInput(BaseModel):
    id: int | None = None
    worker_id: int
    starts_at: datetime
    ends_at: datetime
    kind: BlockKind
    course_code: str


class ShiftInput(BaseModel):
    id: int
    worker_id: int
    dining_hall: str
    station: str
    starts_at: datetime
    ends_at: datetime
    duration_hours: float
    week_start: date
    status: ShiftStatus = "ASSIGNED"


class SwapRequestInput(BaseModel):
    id: int
    shift_id: int
    requester_id: int
    preferred_stations: list[str] = Field(default_factory=list)
    note: str = ""


class SwapLeg(BaseModel):
    shift_id: int
    request_id: int | None = None
    from_worker_id: int
    from_worker_name: str
    to_worker_id: int
    to_worker_name: str
    dining_hall: str
    station: str
    starts_at: datetime
    ends_at: datetime
    duration_hours: float
    week_start: date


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
    workers: list[WorkerInput]
    class_blocks: list[ClassBlockInput] = Field(default_factory=list)
    shifts: list[ShiftInput]
    swap_requests: list[SwapRequestInput]
    include_one_way_pickups: bool = True
    max_pickups_per_shift: int = 5


class SolveResponse(BaseModel):
    direct_pickups: list[SwapProposalCandidate]
    cycles: list[SwapProposalCandidate]
    optimal_batch_keys: list[str]
    optimal_batch_shifts_resolved: int
    solve_latency_ms: float
    ilp_latency_ms: float
    stats: dict[str, int | float]


class ComplianceCheckRequest(BaseModel):
    workers: list[WorkerInput]
    class_blocks: list[ClassBlockInput] = Field(default_factory=list)
    shifts: list[ShiftInput]
    legs: list[SwapLeg]


class ComplianceCheckResponse(BaseModel):
    valid: bool
    worker_compliance: list[WorkerComplianceDetail]
    violations: list[str]
