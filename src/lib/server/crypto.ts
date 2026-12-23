import {createHash, createHmac, randomBytes, randomInt, scrypt as scryptCb, timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, keylen: number, opts: {N: number; r: number; p: number; maxmem: number}) => Promise<Buffer>;

const SCRYPT = {N: 16384, r: 8, p: 1, keylen: 64};

const b64u = (buf: Buffer | string) => Buffer.from(buf).toString('base64url');
const fromB64u = (s: string) => Buffer.from(s, 'base64url');

/** scrypt with a random 16-byte salt. Stored as `scrypt$N$r$p$salt$hash`. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, SCRYPT.keylen, {N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: 64 * 1024 * 1024});
  return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, b64u(salt), b64u(key)].join('$');
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
  const [, N, r, p, saltB64, hashB64] = parts;
  const expected = fromB64u(hashB64);
  const actual = await scrypt(password, fromB64u(saltB64), expected.length, {N: Number(N), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024});
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

/** Compact HMAC-SHA256 signed token: base64url(payload).base64url(signature). */
export function signToken(payload: Record<string, unknown>, secret: string): string {
  const body = b64u(JSON.stringify(payload));
  const sig = b64u(createHmac('sha256', secret).update(body).digest());
  return `${body}.${sig}`;
}

/** Returns the payload when the signature is valid and `exp` (seconds) is in the future; otherwise null. */
export function verifyToken(token: string | undefined | null, secret: string, nowSec = Math.floor(Date.now() / 1000)): Record<string, any> | null {
  if (!token || token.length > 2048) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = createHmac('sha256', secret).update(body).digest();
  const given = fromB64u(sig);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  let payload: Record<string, any>;
  try {
    payload = JSON.parse(fromB64u(body).toString('utf8'));
  } catch {
    return null;
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  return payload;
}

/** Five decimal digits, uniformly random (leading zeros kept). */
export function generateOtp(): string {
  return String(randomInt(0, 100000)).padStart(5, '0');
}

/** Keyed hash of an OTP bound to purpose and email so codes cannot be replayed across flows. */
export function hashOtp(code: string, purpose: string, email: string, secret: string): string {
  return createHmac('sha256', secret).update(`${purpose}:${email.toLowerCase()}:${code}`).digest('hex');
}

export function otpMatches(code: string, purpose: string, email: string, secret: string, storedHash: string): boolean {
  const a = Buffer.from(hashOtp(code, purpose, email, secret), 'hex');
  const b = Buffer.from(storedHash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function isExpired(expiresAtMs: number, nowMs = Date.now()): boolean {
  return nowMs >= expiresAtMs;
}

export function sha256Hex(s: string): string {
  return createHash('sha256').update(s).digest('hex');
}
