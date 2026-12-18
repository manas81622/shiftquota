-- ShiftQuota PostgreSQL 17 Schema
-- Enforces F-1 20-hour/week legal work-hour caps at both DB constraint and transactional lock layers.

DROP TABLE IF EXISTS swap_audit_log CASCADE;
DROP TABLE IF EXISTS swap_proposals CASCADE;
DROP TABLE IF EXISTS swap_requests CASCADE;
DROP TABLE IF EXISTS shifts CASCADE;
DROP TABLE IF EXISTS class_blocks CASCADE;
DROP TABLE IF EXISTS workers CASCADE;

CREATE TABLE workers (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  visa_status TEXT NOT NULL CHECK (visa_status IN ('F1', 'DOMESTIC')),
  weekly_hour_cap NUMERIC(4, 2) NOT NULL CHECK (
    weekly_hour_cap > 0
    AND (
      (visa_status = 'F1' AND weekly_hour_cap <= 20.00)
      OR (visa_status = 'DOMESTIC' AND weekly_hour_cap <= 40.00)
    )
  ),
  min_rest_hours NUMERIC(4, 2) NOT NULL DEFAULT 8.00 CHECK (min_rest_hours >= 0 AND min_rest_hours <= 24.00),
  qualifications TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE class_blocks (
  id SERIAL PRIMARY KEY,
  worker_id INTEGER NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0=Mon .. 6=Sun
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('CLASS', 'EXAM')),
  course_code TEXT NOT NULL,
  CHECK (ends_at > starts_at)
);

CREATE TABLE shifts (
  id SERIAL PRIMARY KEY,
  worker_id INTEGER NOT NULL REFERENCES workers(id) ON DELETE RESTRICT,
  dining_hall TEXT NOT NULL,
  station TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  duration_hours NUMERIC(5, 2) GENERATED ALWAYS AS (
    ROUND((EXTRACT(EPOCH FROM (ends_at - starts_at)) / 3600.0)::NUMERIC, 2)
  ) STORED,
  week_start DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'ASSIGNED' CHECK (status IN ('ASSIGNED', 'OPEN_FOR_SWAP', 'COMPLETED')),
  version INTEGER NOT NULL DEFAULT 1,
  CHECK (ends_at > starts_at)
);

CREATE TABLE swap_requests (
  id SERIAL PRIMARY KEY,
  shift_id INTEGER NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
  requester_id INTEGER NOT NULL REFERENCES workers(id) ON DELETE CASCADE,
  preferred_stations TEXT[] NOT NULL DEFAULT '{}',
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'MATCHED', 'EXECUTED', 'CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE swap_proposals (
  id SERIAL PRIMARY KEY,
  cycle_length SMALLINT NOT NULL CHECK (cycle_length IN (1, 2, 3)),
  legs_json JSONB NOT NULL,
  is_optimal_batch BOOLEAN NOT NULL DEFAULT FALSE,
  priority_score NUMERIC(8, 3) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'PROPOSED' CHECK (status IN ('PROPOSED', 'ACCEPTED', 'EXECUTED', 'REJECTED', 'EXPIRED')),
  compliance_report JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  executed_at TIMESTAMPTZ
);

CREATE TABLE swap_audit_log (
  id SERIAL PRIMARY KEY,
  proposal_id INTEGER REFERENCES swap_proposals(id) ON DELETE SET NULL,
  cycle_length SMALLINT NOT NULL CHECK (cycle_length IN (1, 2, 3)),
  legs_json JSONB NOT NULL,
  worker_hours_snapshot JSONB NOT NULL,
  compliance_verified BOOLEAN NOT NULL DEFAULT TRUE,
  executed_by TEXT NOT NULL DEFAULT 'one-tap-console',
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast compliance queries, range lookups, and transactional locking
CREATE INDEX idx_class_blocks_worker_time ON class_blocks (worker_id, starts_at, ends_at);
CREATE INDEX idx_shifts_worker_week ON shifts (worker_id, week_start);
CREATE INDEX idx_shifts_time_range ON shifts (starts_at, ends_at);
CREATE INDEX idx_shifts_status ON shifts (status);
CREATE INDEX idx_swap_requests_status ON swap_requests (status);
CREATE INDEX idx_swap_requests_shift ON swap_requests (shift_id);
CREATE INDEX idx_swap_proposals_status ON swap_proposals (status);
CREATE INDEX idx_swap_audit_executed_at ON swap_audit_log (executed_at DESC);
