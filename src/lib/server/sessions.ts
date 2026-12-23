import {signToken, verifyToken} from './crypto';

export const SESSION_COOKIE = 'epsilon_session';
export const SESSION_DAYS = 30;
const DAY = 24 * 60 * 60;

/** Token = signed {sub, ver, iat, exp}. `ver` must equal users.session_epoch, so logout/reset revokes every older token. */
export function issueSession(userId: string, epoch: number, secret: string, nowSec = Math.floor(Date.now() / 1000)): string {
  return signToken({sub: userId, ver: epoch, iat: nowSec, exp: nowSec + SESSION_DAYS * DAY}, secret);
}

/** Rolling renewal: a session with less than half its life left is re-issued on each authenticated request. */
export function shouldRoll(payload: {iat: number; exp: number}, nowSec = Math.floor(Date.now() / 1000)): boolean {
  return payload.exp - nowSec < (SESSION_DAYS * DAY) / 2;
}

export function sessionCookieOptions(maxAgeSec: number) {
  return {httpOnly: true, secure: true, sameSite: 'lax' as const, path: '/', maxAge: maxAgeSec};
}

export {verifyToken};
