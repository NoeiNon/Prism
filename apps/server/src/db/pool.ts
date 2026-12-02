import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';

export interface DbExecutor {
  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params?: unknown[],
  ): Promise<QueryResult<T>>;
}

let poolInstance: Pool | null = null;

export function createPool(databaseUrl: string, ssl = false): Pool {
  return new Pool({
    connectionString: databaseUrl,
    ssl: ssl ? { rejectUnauthorized: false } : undefined,
    max: 15,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
}

export function getPool(databaseUrl?: string, ssl = false): Pool {
  if (!poolInstance) {
    if (!databaseUrl) {
      throw new Error('Database pool has not been initialized');
    }
    poolInstance = createPool(databaseUrl, ssl);
  }
  return poolInstance;
}

export async function withTransaction<T>(
  db: Pool,
  fn: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}
