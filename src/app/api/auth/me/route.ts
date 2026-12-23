import {cookies} from 'next/headers';
import {currentUser, publicUser, updateProfile} from '@/lib/server/account';
import {SESSION_COOKIE} from '@/lib/server/sessions';
import {guard, json, readJson} from '@/lib/server/http';
import {respond} from '../_util/respond';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function authed() {
  return currentUser((await cookies()).get(SESSION_COOKIE)?.value);
}

export async function GET() {
  return guard(async () => {
    const u = await authed();
    if (!u) return json({user: null}, 401);
    return json({user: publicUser(u)});
  });
}

export async function PATCH(req: Request) {
  return guard(async () => {
    const u = await authed();
    if (!u) return json({error: 'unauthorized'}, 401);
    return respond(await updateProfile(u, await readJson(req)));
  });
}
