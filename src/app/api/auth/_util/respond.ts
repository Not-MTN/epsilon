import {NextResponse} from 'next/server';
import {SESSION_COOKIE, SESSION_DAYS, sessionCookieOptions} from '@/lib/server/sessions';
import type {Outcome} from '@/lib/server/account';
import {json} from '@/lib/server/http';

/** Converts a service Outcome into a JSON response, setting or clearing the epsilon_session cookie. */
export function respond(out: Outcome): NextResponse {
  const res = json(out.body, out.status);
  if (out.cookie) res.cookies.set(SESSION_COOKIE, out.cookie, sessionCookieOptions(SESSION_DAYS * 24 * 60 * 60));
  if (out.clearCookie) res.cookies.set(SESSION_COOKIE, '', sessionCookieOptions(0));
  return res;
}
