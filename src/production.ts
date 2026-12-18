import { neon, Pool } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import { drizzle as drizzlePool } from 'drizzle-orm/neon-serverless';

import { createApp } from './app.js';
import { CASING } from './db/client.js';
import * as schema from './db/schema.js';

/** The values a deployment of the API is given by its host. */
export type ProductionEnv = {
  DATABASE_URL?: string;
  PUBLISH_DATABASE_URL?: string;
  PUBLISH_TOKEN?: string;
};

/**
 * The API as deployed: reading the name lists database over HTTP as the role
 * that only reads, and publishing as the role that publishes. A missing value
 * fails here, where it is seen.
 */
export function createProductionApp(env: ProductionEnv) {
  const url = env.DATABASE_URL;
  if (!url) throw new Error('Set DATABASE_URL to the name lists database.');
  const publishUrl = env.PUBLISH_DATABASE_URL;
  if (!publishUrl) {
    throw new Error(
      'Set PUBLISH_DATABASE_URL to the name lists database, as the role that publishes.'
    );
  }
  const publishToken = env.PUBLISH_TOKEN;
  if (!publishToken) {
    throw new Error('Set PUBLISH_TOKEN to the secret a publisher sends.');
  }

  return createApp(drizzle({ client: neon(url), schema, casing: CASING }), {
    token: publishToken,
    // Publishing needs a transaction, which takes a connection; it is opened
    // for the one request and closed after it.
    withDb: async (run) => {
      const pool = new Pool({ connectionString: publishUrl });
      try {
        return await run(drizzlePool({ client: pool, schema, casing: CASING }));
      } finally {
        await pool.end();
      }
    },
  });
}
