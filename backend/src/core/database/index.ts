import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { ConfigService } from '@nestjs/config';
import { Env } from '../../common/config/env';
import * as schema from './schema';

export const createDrizzleClient = (config: ConfigService<Env, true>) => {
  const databaseUrl = config.get<string>('DATABASE_URL');

  const pool = new Pool({
    connectionString: databaseUrl,
    max: process.env.VERCEL ? 3 : 10,
    connectionTimeoutMillis: 8000,
    idleTimeoutMillis: 10000,
  });

  return drizzle(pool, { schema });
};
