import pg from 'pg';
const { Pool } = pg;
const databaseUrl = new URL(process.env.DATABASE_URL);
databaseUrl.searchParams.delete('sslmode');
export const db = new Pool({ connectionString: databaseUrl.toString(), ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: true } : false });
export async function query(text, params = []) { return db.query(text, params); }
