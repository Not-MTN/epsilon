import {sendOtp, userByEmail} from '@/lib/server/account';
import {clientIp, guard, json, normEmail, readJson} from '@/lib/server/http';
import {respond} from '../_util/respond';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Same reply for unknown or ineligible emails, so this endpoint cannot enumerate accounts. */
export async function POST(req: Request) {
  return guard(async () => {
    const b = await readJson(req);
    const email = normEmail(b.email);
    const purpose = b.purpose === 'reset' ? 'reset' : 'verify';
    if (!email) return json({error: 'invalid_email'}, 400);
    const u = await userByEmail(email);
    const eligible = purpose === 'verify' ? !!u && !u.email_verified : !!u;
    if (!eligible) return json({ok: true, expiresInSec: 600});
    return respond(await sendOtp({email}, purpose, clientIp(req)));
  });
}
