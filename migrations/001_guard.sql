-- Cloudflare D1. Non-destructive, repeatable. No Postgres RLS syntax.
CREATE TABLE IF NOT EXISTS login_limits(bucket TEXT PRIMARY KEY, attempts INTEGER, until_ms INTEGER);
CREATE INDEX IF NOT EXISTS limits_until ON login_limits(until_ms);
CREATE INDEX IF NOT EXISTS sessions_uid ON sessions(uid);
CREATE INDEX IF NOT EXISTS sessions_expires ON sessions(expires);
CREATE INDEX IF NOT EXISTS consumed_expires ON consumed(expires);
