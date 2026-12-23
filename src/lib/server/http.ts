import {NextResponse} from 'next/server';
import {LocalOnlyError} from './config';
import {MailNotConfigured} from './mail';

export function json(body: Record<string, unknown>, status = 200, headers?: Record<string, string>) {
  return NextResponse.json(body, {status, headers: {'Cache-Control': 'no-store', ...headers}});
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return (fwd || req.headers.get('x-real-ip') || 'unknown').slice(0, 64);
}

export async function readJson(req: Request): Promise<Record<string, any>> {
  try {
    const v = await req.json();
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

export function normEmail(v: unknown): string {
  return String(v ?? '').trim().toLowerCase().slice(0, 254);
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Wraps a route so no failure leaks as HTTP 500. Local-only mode and infrastructure
 * problems map to 503 with a stable machine code the client can act on.
 */
export async function guard(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof LocalOnlyError) return json({error: 'local_only'}, 503);
    if (err instanceof MailNotConfigured) return json({error: 'mail_not_configured'}, 503);
    console.error('[epsilon-api]', err instanceof Error ? err.message : 'unknown');
    return json({error: 'service_unavailable'}, 503);
  }
}
