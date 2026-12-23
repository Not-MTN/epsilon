import {neon} from '@neondatabase/serverless';
import {SCHEMA_STATEMENTS} from './schema';
import {requireCloud} from './config';

type Sql = ReturnType<typeof neon>;
let client: Sql | null = null;
let migrated: Promise<void> | null = null;

function sql(): Sql {
  const {secret: _} = requireCloud(); // throws LocalOnlyError when not configured
  void _;
  if (!client) client = neon(process.env.DATABASE_URL as string);
  return client;
}

/** Runs the idempotent schema once per instance. A failure clears the memo so the next request retries. */
function ensureSchema(): Promise<void> {
  if (!migrated) {
    migrated = (async () => {
      const db = sql();
      for (const stmt of SCHEMA_STATEMENTS) await db.query(stmt, []);
    })().catch(err => {
      migrated = null;
      throw err;
    });
  }
  return migrated;
}

/** Parameterized query only. Values always travel as $1, $2 … never string-concatenated. */
export async function query<T = Record<string, any>>(text: string, params: unknown[] = []): Promise<T[]> {
  await ensureSchema();
  return (await sql().query(text, params)) as unknown as T[];
}
