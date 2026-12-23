/**
 * Deployment switches. The app must build and run before any env var exists:
 * without DATABASE_URL every auth/sync route answers `local_only` (503), never 500.
 */
export class LocalOnlyError extends Error {
  constructor() {
    super('local_only');
    this.name = 'LocalOnlyError';
  }
}

export function databaseUrl(): string | null {
  const v = process.env.DATABASE_URL?.trim();
  return v ? v : null;
}

/** Cloud mode needs a database and a signing secret of at least 32 characters. */
export function authSecret(): string | null {
  const v = process.env.AUTH_SECRET?.trim();
  return v && v.length >= 32 ? v : null;
}

export function cloudConfigured(): boolean {
  return !!databaseUrl() && !!authSecret();
}

export function mailConfigured(): boolean {
  return !!process.env.RESEND_API_KEY?.trim();
}

export function requireCloud(): {secret: string} {
  const secret = authSecret();
  if (!databaseUrl() || !secret) throw new LocalOnlyError();
  return {secret};
}
