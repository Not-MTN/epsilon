import {resetPassword} from '@/lib/server/account';
import {clientIp, guard, json, normEmail, readJson} from '@/lib/server/http';
import {respond} from '../_util/respond';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  return guard(async () => {
    const b = await readJson(req);
    const email = normEmail(b.email);
    const code = String(b.code ?? '').trim();
    const password = String(b.password ?? '');
    if (!email || !/^\d{5}$/.test(code)) return json({error: 'otp_invalid'}, 400);
    if (password.length < 8 || password.length > 200) return json({error: 'weak_password'}, 400);
    return respond(await resetPassword(email, code, password, clientIp(req)));
  });
}
