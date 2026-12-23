/** Idempotent schema. Mirrored in db/schema.sql for manual setup in the Neon console. */
export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
    password_hash TEXT NOT NULL,
    display_name TEXT NOT NULL DEFAULT 'دانش‌آموز',
    grade SMALLINT NOT NULL DEFAULT 10,
    track TEXT NOT NULL DEFAULT 'math',
    skin TEXT NOT NULL DEFAULT 'hybrid',
    theme TEXT NOT NULL DEFAULT 'light',
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    session_epoch INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS email_otps (
    id BIGSERIAL PRIMARY KEY,
    email TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    purpose TEXT NOT NULL CHECK (purpose IN ('verify', 'reset')),
    expires_at TIMESTAMPTZ NOT NULL,
    attempts INT NOT NULL DEFAULT 0,
    consumed_at TIMESTAMPTZ
  )`,
  `CREATE INDEX IF NOT EXISTS email_otps_lookup ON email_otps (email, purpose)`,
  `CREATE TABLE IF NOT EXISTS passkeys (
    credential_id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    public_key TEXT NOT NULL,
    counter BIGINT NOT NULL DEFAULT 0,
    transports TEXT,
    device_name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS auth_challenges (
    id BIGSERIAL PRIMARY KEY,
    user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    email TEXT,
    challenge TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('register', 'login')),
    expires_at TIMESTAMPTZ NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS study_sync_snapshots (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    payload_json JSONB NOT NULL,
    client_updated_at BIGINT NOT NULL DEFAULT 0,
    server_updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    revision INT NOT NULL DEFAULT 0
  )`,
  `ALTER TABLE users ADD COLUMN IF NOT EXISTS session_epoch INT NOT NULL DEFAULT 0`,
];
