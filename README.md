# ShiftQuota

Multi-way shift-swap solver and F-1 20-hour weekly cap console built to replace the manual UKG Pro + WhatsApp group loop at University at Buffalo Campus Dining (CDS).

![TypeScript](https://img.shields.io/badge/TypeScript-NestJS%20%2B%20Next.js%2015-3178C6?style=flat-square)
![Python](https://img.shields.io/badge/Python-FastAPI%20%2B%20SciPy%20MILP-3776AB?style=flat-square)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17%20Row%20Locking-4169E1?style=flat-square)
![Socket.IO](https://img.shields.io/badge/Socket.IO-Live%20Board-0F172A?style=flat-square)

---

## Why I Built This

Working shifts at UB Campus Dining (C3, Goodyear, Putnam's, Crossroads), trading a shift around an exam usually takes two apps and a lot of waiting: you post the open shift in UKG Pro, text an unofficial WhatsApp group hoping a friend is free, and wait for someone to jump back into UKG Pro to claim it.

If you are an F-1 international student, it is even tighter. You have a hard **20-hour/week legal work cap**. If you are already scheduled for 19.0 or 19.5 hours, you cannot pick up an extra shift without violating your visa rules, and a direct 2-way swap often fails because the person who can cover your Tuesday grill shift does not need the Thursday shift you can work.

ShiftQuota handles the whole loop in one place:
- Finds eligible **1-way pickups** from coworkers who are actually free around their UB classes and exams, qualified for that station, meet the 8-hour rest gap, and stay at or under 20.0h/week.
- Searches a directed feasibility graph for **2-way (`A <-> B`)** and **3-way (`A -> B -> C -> A`)** net-zero-hour trade cycles, then packs the best non-overlapping batch with a binary ILP (`scipy.optimize.milp`).
- Executes pickups and multi-party swaps in a single PostgreSQL transaction with row-level locking so concurrent clicks cannot double-book a shift or push an F-1 student past 20.0 hours.

---

## Console Screenshots

### Swap Cycles & One-Tap Board
Visualizes 3-way and 2-way trade cycles with each worker's pre- and post-swap weekly hours, ILP optimal batch markers, open dining requests, and the live Socket.IO + `swap_audit_log` stream.

![ShiftQuota Swap Cycles Console](docs/screenshots/01-swap-cycles-console.png)

### F-1 Hour-Cap Monitor
Tracks weekly scheduled hours against the 20.0h F-1 legal limit marker alongside station qualifications and UB class/exam blocks.

![ShiftQuota F-1 Hour-Cap Monitor](docs/screenshots/02-f1-hour-cap-monitor.png)

### Multi-Scale Benchmarks & Concurrency Proof
Compares 2-way-only, 2+3-way, and full 1+2+3-way fill rates across 40, 100, and 250 workers alongside the live 20-way PostgreSQL stress test results.

![ShiftQuota Benchmarks and Concurrency Proof](docs/screenshots/03-benchmarks-concurrency.png)

---

## Architecture

```
+-------------------------------+       Socket.IO + REST       +---------------------------------------+
|  Next.js 15 Console (:3003)   | <--------------------------> |  NestJS + Socket.IO API (:4003)       |
|  - 1W / 2W / 3W Cycle Graphs  |                              |  - Atomic SELECT ... FOR UPDATE       |
|  - F-1 20h Hour-Cap Monitor   |                              |  - Lock Order: workers -> shifts      |
|  - One-Tap Swap Execution     |                              |  - Immutable swap_audit_log           |
+-------------------------------+                              +------------------+--------------------+
                                                                                  |
                                              +-----------------------------------+-----------------------------------+
                                              |                                                                       |
                                              v                                                                       v
                         +-----------------------------------------+                      +--------------------------------------+
                         |  Python FastAPI Solver (:8003)          |                      |  PostgreSQL 17 (shiftquota)          |
                         |  - 1-Way Eligible Pickup Matcher        |                      |  - CHECK (F1 => cap <= 20.00)        |
                         |  - 2-Way & 3-Way Cycle Enumeration      |                      |  - workers, class_blocks, shifts     |
                         |  - scipy.optimize.milp Disjoint Packing |                      |  - swap_requests, swap_proposals     |
                         +-----------------------------------------+                      +--------------------------------------+
```

---

## Defense-in-Depth F-1 20-Hour Invariant

1. **Database Schema Guard (`db/init.sql`)**: A PostgreSQL `CHECK` constraint enforces `(visa_status = 'F1' AND weekly_hour_cap <= 20.00)` at the table level.
2. **Solver Pre-Filter (`services/solver-service/app/solver.py`)**: Every candidate 1-way pickup and 2-way/3-way cycle edge checks station qualifications, UB class/exam overlaps, `>= 8.0h` rest gaps, and post-swap weekly hours before ILP selection.
3. **Transactional Execution Guard (`apps/api/src/swaps/swaps.service.ts`)**: Before committing any swap, NestJS opens a PostgreSQL transaction, locks all involved `workers`, `shifts`, and `swap_proposals` rows with `SELECT ... FOR UPDATE`, re-sums weekly hours inside the transaction, and rolls back with HTTP `409 Conflict` if any cap or assignment changed in flight. Every committed swap writes an immutable snapshot to `swap_audit_log`.

---

## Verified Benchmarks

### Multi-Scale Solver Simulation (`eval/benchmark_solver.py`)

Deterministic UB campus dining simulation (55% F-1 staff capped at 20.0h/week, 45% domestic staff capped at 28.0h/week, 8h minimum rest gap, class/exam conflict blocks):

| Scale (Workers) | Open Requests | 2-Way Only Fill | 2+3-Way Cycle Fill | Full ShiftQuota (1+2+3W) | Total Solve Time | ILP Time | Invariant Violations |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **40** | 12 | 4 / 12 (33.3%) | 4 / 12 (33.3%) | **11 / 12 (91.7%)** | 13.60 ms | 6.93 ms | **0%** |
| **100** | 31 | 24 / 31 (77.4%) | 28 / 31 (90.3%) | **31 / 31 (100.0%)** | 59.52 ms | 17.77 ms | **0%** |
| **250** | 79 | 72 / 79 (91.1%) | 78 / 79 (98.7%) | **79 / 79 (100.0%)** | 1379.51 ms | 1103.59 ms | **0%** |

At 100 workers, adding 3-way cycles raises cycle-only fill rate from 77.4% to 90.3%, and combining 1-way pickups with 2-way/3-way ILP packing reaches 100.0% in 59.52 ms with 0% constraint violations across all scales.

### Live 20-Way PostgreSQL Concurrency Stress Test (`apps/api/test/concurrency.ts`)

Run in-process against the NestJS `SwapsService` transaction logic and a live PostgreSQL 17 database (`npm run test:concurrency` in `apps/api`, ideally pointed at a disposable copy of the database via `DATABASE_URL`). The harness calls `SwapsService.executeProposal` directly, so outcomes are counted as resolved promises vs. thrown `ConflictException`s; on the HTTP controller those map to `200 OK` and `409 Conflict` respectively.

Latest observed run (PostgreSQL 17, disposable copy database):
- **Trial 1 (F-1 20.0h Cap Race)**: 20 simultaneous distinct 2.0h shift pickups targeting one F-1 worker already at `18.0h / 20.0h` resulted in **1 winner** and **19 ConflictExceptions** (HTTP `200` / `409` on the controller), final F-1 hours **`20.00h`**, and **0 cap breaches** in `55.28 ms`.
- **Trial 2 (Double-Booking Race)**: 20 simultaneous workers claiming the exact same open shift resulted in **1 winner** and **19 ConflictExceptions** (HTTP `200` / `409` on the controller), and **0 double-bookings** in `14.01 ms`.
- **Deadlock Counter**: `pg_stat_database.deadlocks` delta for the test database = **`0`**.

---

## Notes & Debugging

During the first run of the 20-way concurrency stress test, PostgreSQL threw an AB-BA deadlock when concurrent requests locked `swap_proposals` first and `workers` second in different orders. Fixing it required enforcing a single global lock hierarchy inside `swaps.service.ts`. Locks are now taken **one row at a time** in a loop over IDs sorted ascending in application code, so the acquisition order is explicit and does not depend on the order in which the PostgreSQL planner happens to return rows from a multi-row `WHERE id = ANY(...)` scan:

```
1. for id in sorted(worker_ids):  SELECT ... FROM workers WHERE id = $id FOR UPDATE
2. for id in sorted(shift_ids):   SELECT ... FROM shifts  WHERE id = $id FOR UPDATE
3. SELECT ... FROM swap_proposals WHERE id = $proposal_id FOR UPDATE
```

Because every transaction acquires locks in the same global order (workers ASC, then shifts ASC, then the proposal), no two transactions can wait on each other cyclically. After switching to deterministic ascending-ID lock acquisition, re-running both 20-way concurrency trials kept `pg_stat_database.deadlocks` at `0`.

Concurrent solver discovery runs are additionally serialized with a transaction-scoped `pg_advisory_xact_lock`, so two overlapping expire-old + insert-new transactions cannot leave duplicate `PROPOSED` rows.

---

## Write-Endpoint Authentication

Mutating endpoints (`POST /swaps/requests`, `POST /swaps/discover`, `POST /swaps/proposals/:id/execute`) are protected by `ApiAuthGuard` (`apps/api/src/common/guards/api-auth.guard.ts`):

- Send the shared secret as `x-api-key: <key>` or `Authorization: Bearer <key>`; it is compared with `SHIFTQUOTA_API_KEY` using constant-time `crypto.timingSafeEqual` (over SHA-256 digests, so differing lengths are handled safely). Missing or wrong keys get `401 Unauthorized`.
- `DEMO_AUTH_BYPASS=true` allows unauthenticated requests and is intended **only** for the local interactive demo (see `.env.example`).
- If neither `SHIFTQUOTA_API_KEY` nor `DEMO_AUTH_BYPASS=true` is set, write endpoints fail closed with `503`.
- Read endpoints (`GET /workers`, `/shifts`, `/swaps/proposals`, `/swaps/audit`, `/health`) stay public.
- The console (`apps/web/src/lib/api.ts`) sends `x-api-key` when `NEXT_PUBLIC_SHIFTQUOTA_API_KEY` is set at build time and shows a clear message on `401`. Because `NEXT_PUBLIC_*` values ship in the browser bundle, use that only for non-public consoles; public deployments should inject the key through a trusted server-side proxy.

---

## Running Locally

```bash
# 0. (Optional) create the Python virtualenv used by the solver commands below
python3 -m venv .venv && .venv/bin/pip install -r services/solver-service/requirements.txt

# 1. Initialize and seed PostgreSQL
PGPASSWORD=hybrid psql -h 127.0.0.1 -U hybrid -d shiftquota -f db/init.sql
PGPASSWORD=hybrid psql -h 127.0.0.1 -U hybrid -d shiftquota -f db/seed.sql

# 2. Start Python Solver (:8003)
cd services/solver-service && ../../.venv/bin/uvicorn app.main:app --port 8003

# 3. Start NestJS + Socket.IO API (:4003)
cd apps/api && npm run build && DEMO_AUTH_BYPASS=true npm start   # or set SHIFTQUOTA_API_KEY=...

# 4. Start Next.js 15 Console (:3003)
cd apps/web && npm run build && npm start
```

Or run the full stack with Docker Compose:

```bash
cp .env.example .env   # then set a strong POSTGRES_PASSWORD (DEMO_AUTH_BYPASS=true keeps the local demo clickable)
docker compose up --build
```

### Running Tests

```bash
# Python solver & F-1 invariant tests
cd services/solver-service && ../../.venv/bin/pytest

# NestJS API unit tests
cd apps/api && npm test
```

## License

MIT (c) 2026 Manas Dhivare. See [LICENSE](LICENSE).
