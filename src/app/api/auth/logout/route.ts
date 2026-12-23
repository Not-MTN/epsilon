import {cookies} from 'next/headers';
import {currentUser, logout} from '@/lib/server/account';
import {SESSION_COOKIE} from '@/lib/server/sessions';
import {guard} from '@/lib/server/http';
import {respond} from '../_util/respond';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST() {
  return guard(async () => respond(await logout(await currentUser((await cookies()).get(SESSION_COOKIE)?.value))));
}
