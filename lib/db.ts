import { Pool, type PoolClient, type QueryResultRow } from 'pg';

const globalDb = globalThis as typeof globalThis & { dailyPool?: Pool };
const pool = globalDb.dailyPool ?? new Pool({connectionString:process.env.DATABASE_URL, max: 8});
globalDb.dailyPool = pool;
export async function query<T extends QueryResultRow = QueryResultRow>(sql: string, values: unknown[] = [], client?: PoolClient) {
  return (await (client ?? pool).query<T>(sql, values)).rows;
}
export async function transaction<T>(run:(client:PoolClient)=>Promise<T>) {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await run(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally { client.release(); }
}
export const closeDb = () => pool.end();
export function businessTransaction<T>(run:(client:PoolClient)=>Promise<T>) {
  return transaction(async client => {
    // Serialize prototype schedule, capacity, commitment and operations writes.
    await client.query('select pg_advisory_xact_lock(912042)');
    return run(client);
  });
}

