import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();

const { Pool } = pg;

const connectionString =
  process.env.DATABASE_URL ||
  process.env.RENDER_DATABASE_URL ||
  process.env.INTERNAL_DATABASE_URL;

if (!connectionString) {
  console.error('Missing DATABASE_URL. Set it in your environment variables.');
}

const needsSSL =
  process.env.DATABASE_SSL === 'true' ||
  (connectionString && connectionString.includes('render.com'));

export const pool = new Pool({
  connectionString,
  ssl: needsSSL ? { rejectUnauthorized: false } : undefined
});
