import {cookies} from 'next/headers';
import {currentUser, getSnapshot, putSnapshot} from '@/lib/server/account';
import {SESSION_COOKIE} from '@/lib/server/sessions';
import {guard, json, readJson} from '@/lib/server/http';
import {parseSnapshot} from '@/lib/sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BYTES = 512 * 1024;

async function authed() {
  return currentUser((await cookies()).get(SESSION_COOKIE)?.value);
}

export async function GET() {
  return guard(async () => {
    const u = await authed();
    if (!u) return json({error: 'unauthorized'}, 401);
    const {snapshot, revision} = await getSnapshot(u.id);
    return json({snapshot, revision});
  });
}

/** Body: {snapshot}. Responds with the merged snapshot, which the client adopts. */
export async function POST(req: Request) {
  return guard(async () => {
    const u = await authed();
    if (!u) return json({error: 'unauthorized'}, 401);
    if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES) return json({error: 'payload_too_large'}, 413);
    const body = await readJson(req);
    const incoming = parseSnapshot(body.snapshot);
    if (!incoming) return json({error: 'invalid_snapshot'}, 400);
    const {snapshot, revision} = await putSnapshot(u.id, incoming);
    return json({snapshot, revision});
  });
}
