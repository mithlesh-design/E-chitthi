import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not set. Provision Postgres and add it to .env.local");
}

// node-postgres works against any Postgres (Neon, Supabase, RDS, local) and
// supports transactions. SSL is enabled when the connection string asks for it.
const pool = new Pool({
  connectionString,
  ssl: /sslmode=require|neon\.tech/.test(connectionString)
    ? { rejectUnauthorized: false }
    : undefined,
});

export const db = drizzle(pool, { schema });
export type DB = typeof db;

// Either the base db or an open transaction — helpers accept this so they can
// participate in a caller's transaction. Defaults to `db` (its own connection).
export type Executor = NodePgDatabase<typeof schema> | Parameters<Parameters<typeof db.transaction>[0]>[0];
