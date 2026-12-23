import {login} from '@/lib/server/account';
import {clientIp, guard, json, normEmail, readJson} from '@/lib/server/http';
import {respond} from '../_util/respond';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  return guard(async () => {
    const b = await readJson(req);
    const email = normEmail(b.email);
    const password = String(b.password ?? '');
    if (!email || !password) return json({error: 'invalid_credentials'}, 400);
    return respond(await login(email, password, clientIp(req)));
  });
}
