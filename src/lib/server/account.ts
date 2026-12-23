import {randomUUID} from 'node:crypto';
import {query} from './db';
import {requireCloud} from './config';
import {generateOtp, hashOtp, hashPassword, isExpired, otpMatches, verifyPassword} from './crypto';
import {hit} from './rateLimit';
import {sendOtpEmail} from './mail';
import {EMPTY_SNAPSHOT, mergeSnapshots, parseSnapshot, type SyncSnapshot} from '../sync';
import {issueSession, verifyToken} from './sessions';

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export type UserRow = {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
  grade: number;
  track: string;
  skin: string;
  theme: string;
  email_verified: boolean;
  session_epoch: number;
};

export type PublicUser = {id: string; email: string; name: string; grade: number; track: string; skin: string; theme: string; emailVerified: boolean};

export function publicUser(u: UserRow): PublicUser {
  return {id: u.id, email: u.email, name: u.display_name, grade: u.grade, track: u.track, skin: u.skin, theme: u.theme, emailVerified: u.email_verified};
}

export type Outcome<T = Record<string, unknown>> = {status: number; body: T; cookie?: string; clearCookie?: boolean; maxAgeSec?: number};

/** A fixed dummy hash so login timing does not reveal whether an email exists. */
let dummyHash: Promise<string> | null = null;
const getDummy = () => (dummyHash ??= hashPassword('not-a-real-password-epsilon'));

export async function userByEmail(email: string): Promise<UserRow | null> {
  const rows = await query<UserRow>('SELECT * FROM users WHERE email = $1', [email]);
  return rows[0] ?? null;
}

export async function userById(id: string): Promise<UserRow | null> {
  const rows = await query<UserRow>('SELECT * FROM users WHERE id = $1', [id]);
  return rows[0] ?? null;
}

/** Returns the authenticated user for a request cookie, or null (bad signature, expired, revoked by epoch). */
export async function currentUser(cookieValue: string | undefined): Promise<UserRow | null> {
  const {secret} = requireCloud();
  const payload = verifyToken(cookieValue, secret);
  if (!payload || typeof payload.sub !== 'string') return null;
  const u = await userById(payload.sub);
  if (!u || u.session_epoch !== payload.ver) return null;
  return u;
}

function sessionFor(u: UserRow): string {
  const {secret} = requireCloud();
  return issueSession(u.id, u.session_epoch, secret);
}

export async function sendOtp(u: {email: string}, purpose: 'verify' | 'reset', ip: string): Promise<Outcome> {
  const secret = requireCloud().secret;
  const perEmail = hit(`otp:${purpose}:${u.email}`, 3, 10 * 60 * 1000);
  const perIp = hit(`otp-ip:${ip}`, 10, 60 * 60 * 1000);
  if (!perEmail.ok || !perIp.ok) return {status: 429, body: {error: 'rate_limited', retryAfter: Math.max(perEmail.retryAfterSec, perIp.retryAfterSec)}};
  const code = generateOtp();
  const expiresAt = new Date(Date.now() + OTP_TTL_MS).toISOString();
  await query('UPDATE email_otps SET consumed_at = now() WHERE email = $1 AND purpose = $2 AND consumed_at IS NULL', [u.email, purpose]);
  await query('INSERT INTO email_otps (email, code_hash, purpose, expires_at) VALUES ($1, $2, $3, $4)', [u.email, hashOtp(code, purpose, u.email, secret), purpose, expiresAt]);
  await sendOtpEmail(u.email, code, purpose);
  return {status: 200, body: {ok: true, expiresInSec: OTP_TTL_MS / 1000}};
}

/** Checks the latest live OTP. Increments attempts on failure and burns the code after OTP_MAX_ATTEMPTS. */
export async function checkOtp(email: string, purpose: 'verify' | 'reset', code: string): Promise<'ok' | 'invalid' | 'expired' | 'locked'> {
  const secret = requireCloud().secret;
  const rows = await query<{id: string; code_hash: string; expires_at: string; attempts: number}>(
    'SELECT id, code_hash, expires_at, attempts FROM email_otps WHERE email = $1 AND purpose = $2 AND consumed_at IS NULL ORDER BY id DESC LIMIT 1',
    [email, purpose],
  );
  const row = rows[0];
  if (!row) return 'invalid';
  if (row.attempts >= OTP_MAX_ATTEMPTS) return 'locked';
  if (isExpired(new Date(row.expires_at).getTime())) return 'expired';
  if (!/^\d{5}$/.test(code) || !otpMatches(code, purpose, email, secret, row.code_hash)) {
    await query('UPDATE email_otps SET attempts = attempts + 1 WHERE id = $1', [row.id]);
    return row.attempts + 1 >= OTP_MAX_ATTEMPTS ? 'locked' : 'invalid';
  }
  await query('UPDATE email_otps SET consumed_at = now() WHERE id = $1', [row.id]);
  return 'ok';
}

export async function register(email: string, password: string, name: string, ip: string): Promise<Outcome> {
  const perIp = hit(`register-ip:${ip}`, 10, 60 * 60 * 1000);
  if (!perIp.ok) return {status: 429, body: {error: 'rate_limited', retryAfter: perIp.retryAfterSec}};
  const existing = await userByEmail(email);
  if (existing?.email_verified) return {status: 409, body: {error: 'email_taken'}};
  const hash = await hashPassword(password);
  if (existing) {
    await query('UPDATE users SET password_hash = $2, display_name = $3, updated_at = now() WHERE id = $1', [existing.id, hash, name]);
  } else {
    await query('INSERT INTO users (id, email, password_hash, display_name) VALUES ($1, $2, $3, $4)', [randomUUID(), email, hash, name]);
  }
  const sent = await sendOtp({email}, 'verify', ip);
  if (sent.status !== 200) return sent;
  return {status: 201, body: {ok: true, needsVerification: true, email}};
}

export async function verifyEmail(email: string, code: string, ip: string): Promise<Outcome> {
  const perEmail = hit(`verify:${email}`, 10, 15 * 60 * 1000);
  const perIp = hit(`verify-ip:${ip}`, 30, 15 * 60 * 1000);
  if (!perEmail.ok || !perIp.ok) return {status: 429, body: {error: 'rate_limited'}};
  const r = await checkOtp(email, 'verify', code);
  if (r !== 'ok') return {status: r === 'locked' ? 423 : 400, body: {error: `otp_${r}`}};
  const u = await userByEmail(email);
  if (!u) return {status: 400, body: {error: 'otp_invalid'}};
  await query('UPDATE users SET email_verified = TRUE, updated_at = now() WHERE id = $1', [u.id]);
  const fresh = {...u, email_verified: true};
  return {status: 200, body: {ok: true, user: publicUser(fresh)}, cookie: sessionFor(fresh)};
}

export async function login(email: string, password: string, ip: string): Promise<Outcome> {
  const perIp = hit(`login-ip:${ip}`, 30, 15 * 60 * 1000);
  const perEmail = hit(`login:${email}`, 10, 15 * 60 * 1000);
  if (!perIp.ok || !perEmail.ok) return {status: 429, body: {error: 'rate_limited', retryAfter: Math.max(perIp.retryAfterSec, perEmail.retryAfterSec)}};
  const u = await userByEmail(email);
  const ok = await verifyPassword(password, u?.password_hash ?? (await getDummy()));
  if (!u || !ok) return {status: 401, body: {error: 'invalid_credentials'}};
  if (!u.email_verified) return {status: 403, body: {error: 'email_not_verified', email}};
  return {status: 200, body: {ok: true, user: publicUser(u)}, cookie: sessionFor(u)};
}

export async function resetPassword(email: string, code: string, password: string, ip: string): Promise<Outcome> {
  const perEmail = hit(`reset:${email}`, 10, 15 * 60 * 1000);
  const perIp = hit(`reset-ip:${ip}`, 30, 15 * 60 * 1000);
  if (!perEmail.ok || !perIp.ok) return {status: 429, body: {error: 'rate_limited'}};
  const r = await checkOtp(email, 'reset', code);
  if (r !== 'ok') return {status: r === 'locked' ? 423 : 400, body: {error: `otp_${r}`}};
  const u = await userByEmail(email);
  if (!u) return {status: 400, body: {error: 'otp_invalid'}};
  const hash = await hashPassword(password);
  // Bumping session_epoch signs out every existing session for this account.
  await query('UPDATE users SET password_hash = $2, session_epoch = session_epoch + 1, email_verified = TRUE, updated_at = now() WHERE id = $1', [u.id, hash]);
  return {status: 200, body: {ok: true}};
}

export async function logout(u: UserRow | null): Promise<Outcome> {
  if (u) await query('UPDATE users SET session_epoch = session_epoch + 1, updated_at = now() WHERE id = $1', [u.id]);
  return {status: 200, body: {ok: true}, clearCookie: true};
}

export async function updateProfile(u: UserRow, patch: Record<string, unknown>): Promise<Outcome> {
  const name = typeof patch.name === 'string' ? patch.name.trim().slice(0, 60) : u.display_name;
  const grade = [10, 11, 12].includes(Number(patch.grade)) ? Number(patch.grade) : u.grade;
  const track = ['math', 'experimental', 'humanities', 'art', 'technical'].includes(String(patch.track)) ? String(patch.track) : u.track;
  const skin = ['hybrid', 'paper', 'ink', 'mint', 'sunset', 'graphite'].includes(String(patch.skin)) ? String(patch.skin) : u.skin;
  const theme = patch.theme === 'dark' || patch.theme === 'light' ? String(patch.theme) : u.theme;
  if (!name) return {status: 400, body: {error: 'name_required'}};
  const rows = await query<UserRow>(
    'UPDATE users SET display_name = $2, grade = $3, track = $4, skin = $5, theme = $6, updated_at = now() WHERE id = $1 RETURNING *',
    [u.id, name, grade, track, skin, theme],
  );
  return {status: 200, body: {ok: true, user: publicUser(rows[0])}};
}

/** Last-writer-wins on the server side, guarded by revision and client timestamps. */
export async function getSnapshot(userId: string): Promise<{snapshot: SyncSnapshot; revision: number}> {
  const rows = await query<{payload_json: unknown; revision: number}>('SELECT payload_json, revision FROM study_sync_snapshots WHERE user_id = $1', [userId]);
  if (!rows[0]) return {snapshot: {...EMPTY_SNAPSHOT}, revision: 0};
  return {snapshot: parseSnapshot(rows[0].payload_json) ?? {...EMPTY_SNAPSHOT}, revision: rows[0].revision};
}

export async function putSnapshot(userId: string, snapshot: SyncSnapshot): Promise<{snapshot: SyncSnapshot; revision: number}> {
  // Optimistic concurrency: retry the merge when another device wrote between read and write.
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await getSnapshot(userId);
    const merged = mergeSnapshots(current.snapshot, snapshot);
    const rows = await query<{revision: number}>(
      `INSERT INTO study_sync_snapshots (user_id, payload_json, client_updated_at, revision)
       VALUES ($1, $2, $3, 1)
       ON CONFLICT (user_id) DO UPDATE SET payload_json = EXCLUDED.payload_json, client_updated_at = EXCLUDED.client_updated_at,
         server_updated_at = now(), revision = study_sync_snapshots.revision + 1
       WHERE study_sync_snapshots.revision = $4
       RETURNING revision`,
      [userId, JSON.stringify(merged), merged.updatedAt, current.revision],
    );
    if (rows[0]) return {snapshot: merged, revision: rows[0].revision};
  }
  throw new Error('sync_conflict_retry_exhausted');
}

