from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .models import (
    ComplianceCheckRequest,
    ComplianceCheckResponse,
    SolveRequest,
    SolveResponse,
)
from .solver import check_proposal_compliance, solve_cycles

app = FastAPI(
    title="ShiftQuota Multi-Way Shift-Swap & F-1 Compliance Solver",
    version="1.0.0",
    description=(
        "Deterministic graph cycle-finding (1-way pickups, 2-way & 3-way swaps) "
        "and scipy.optimize.milp disjoint packing with hard F-1 20h/week enforcement."
    ),
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "shiftquota-solver"}


@app.post("/solve/cycles", response_model=SolveResponse)
def solve_cycles_endpoint(payload: SolveRequest) -> SolveResponse:
    return solve_cycles(payload)


@app.post("/compliance/check", response_model=ComplianceCheckResponse)
def compliance_check_endpoint(payload: ComplianceCheckRequest) -> ComplianceCheckResponse:
    return check_proposal_compliance(payload)
