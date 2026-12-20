// Intentionally not exposed as a public API. Run only against the intended database.
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const { z } = require('zod');

const config = z.object({
  DATABASE_URL: z.string().min(1),
  MANAGER_EMAIL: z.email().toLowerCase(),
  MANAGER_NAME: z.string().min(2).max(100),
  MANAGER_PASSWORD: z.string().min(12).max(64).refine(value => Buffer.byteLength(value, 'utf8') <= 72),
}).safeParse(process.env);

if (!config.success) {
  console.error('Set DATABASE_URL, MANAGER_EMAIL, MANAGER_NAME and a strong MANAGER_PASSWORD (12–64 characters, at most 72 bytes).');
  process.exit(1);
}

const pool = new Pool({ connectionString: config.data.DATABASE_URL });
async function createManager() {
  const passwordHash = await bcrypt.hash(config.data.MANAGER_PASSWORD, 12);
  const result = await pool.query(
    "INSERT INTO users (email, name, password_hash, team, role) VALUES ($1, $2, $3, 'GENERAL', 'MANAGER') ON CONFLICT (email) DO NOTHING RETURNING id",
    [config.data.MANAGER_EMAIL, config.data.MANAGER_NAME, passwordHash],
  );
  if (!result.rowCount) throw new Error('Email already exists; no account was modified.');
  console.log('Manager account created.');
}
createManager().catch(() => {
  console.error('Manager creation failed or email is already registered; no account was overwritten.');
  process.exitCode = 1;
}).finally(() => pool.end());
