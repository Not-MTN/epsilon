import {sendOtp, userByEmail} from '@/lib/server/account';
import {clientIp, guard, json, normEmail, readJson} from '@/lib/server/http';
import {respond} from '../_util/respond';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  return guard(async () => {
    const b = await readJson(req);
    const email = normEmail(b.email);
    if (!email) return json({error: 'invalid_email'}, 400);
    const u = await userByEmail(email);
    // Identical reply whether or not the account exists.
    if (!u) return json({ok: true, expiresInSec: 600});
    return respond(await sendOtp({email}, 'reset', clientIp(req)));
  });
}
