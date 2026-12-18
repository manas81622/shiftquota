from __future__ import annotations

import logging
import os

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .models import (
    ComplianceCheckRequest,
    ComplianceCheckResponse,
    SolveRequest,
    SolveResponse,
)
from .solver import SolverLimitExceeded, check_proposal_compliance, solve_cycles

logger = logging.getLogger("shiftquota.solver")

# Reject oversized request bodies before JSON parsing (default 2 MiB).
MAX_BODY_BYTES = int(os.environ.get("SOLVER_MAX_BODY_BYTES", str(2 * 1024 * 1024)))


def _allowed_origins() -> list[str]:
    raw = os.environ.get(
        "CORS_ORIGINS", "http://localhost:3003,http://127.0.0.1:3003"
    )
    return [o.strip() for o in raw.split(",") if o.strip()]


app = FastAPI(
    title="ShiftQuota Multi-Way Shift-Swap & F-1 Compliance Solver",
    version="1.0.0",
    description=(
        "Deterministic graph cycle-finding (1-way pickups, 2-way & 3-way swaps) "
        "and scipy.optimize.milp disjoint packing with hard F-1 20h/week enforcement."
    ),
)


@app.middleware("http")
async def limit_body_size(request: Request, call_next):
    length = request.headers.get("content-length")
    if length is not None:
        try:
            if int(length) > MAX_BODY_BYTES:
                return JSONResponse(status_code=413, content={"detail": "Request body too large"})
        except ValueError:
            return JSONResponse(status_code=400, content={"detail": "Invalid Content-Length"})
    return await call_next(request)


# Added last so it is the outermost middleware and applies CORS headers to errors too.
app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins(),
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.exception_handler(SolverLimitExceeded)
async def solver_limit_handler(request: Request, exc: SolverLimitExceeded) -> JSONResponse:
    logger.warning("Solver limit exceeded on %s: %s", request.url.path, exc)
    return JSONResponse(
        status_code=422,
        content={"detail": "Problem too large: candidate proposal limit exceeded"},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    # Log the traceback server-side; never return internals to the caller.
    logger.exception("Unhandled solver error on %s", request.url.path)
    return JSONResponse(status_code=500, content={"detail": "Internal solver error"})


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "shiftquota-solver"}


@app.post("/solve/cycles", response_model=SolveResponse)
def solve_cycles_endpoint(payload: SolveRequest) -> SolveResponse:
    return solve_cycles(payload)


@app.post("/compliance/check", response_model=ComplianceCheckResponse)
def compliance_check_endpoint(payload: ComplianceCheckRequest) -> ComplianceCheckResponse:
    return check_proposal_compliance(payload)
