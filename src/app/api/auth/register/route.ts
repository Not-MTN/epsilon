import {register} from '@/lib/server/account';
import {EMAIL_RE, clientIp, guard, json, normEmail, readJson} from '@/lib/server/http';
import {respond} from '../_util/respond';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  return guard(async () => {
    const b = await readJson(req);
    const email = normEmail(b.email);
    const password = String(b.password ?? '');
    const name = String(b.name ?? 'دانش‌آموز').trim().slice(0, 60) || 'دانش‌آموز';
    if (!EMAIL_RE.test(email)) return json({error: 'invalid_email'}, 400);
    if (password.length < 8 || password.length > 200) return json({error: 'weak_password'}, 400);
    return respond(await register(email, password, name, clientIp(req)));
  });
}
