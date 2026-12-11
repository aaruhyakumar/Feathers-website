import fs from "fs";
import path from "path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { Pool } from "pg";
import * as schema from "./schema";

export type AppDb = NodePgDatabase<typeof schema>;

interface DbState {
  db: AppDb;
  driver: "postgres" | "pglite";
  execSql: (sqlText: string) => Promise<void>;
  readyPromise: Promise<void> | null;
}

const globalForDb = globalThis as unknown as {
  __feathersDbState?: DbState;
};

function createDbState(): DbState {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (databaseUrl) {
    const pool = new Pool({ connectionString: databaseUrl });
    const db = drizzlePg(pool, { schema });
    return {
      db,
      driver: "postgres",
      execSql: async (sqlText: string) => {
        await pool.query(sqlText);
      },
      readyPromise: null,
    };
  }

  const dataDir = path.join(process.cwd(), ".data", "feathers-pg");
  fs.mkdirSync(dataDir, { recursive: true });
  const client = new PGlite(dataDir);
  const db = drizzlePglite(client, { schema }) as unknown as AppDb;

  return {
    db,
    driver: "pglite",
    execSql: async (sqlText: string) => {
      await client.exec(sqlText);
    },
    readyPromise: null,
  };
}

export function getDbState(): DbState {
  if (!globalForDb.__feathersDbState) {
    globalForDb.__feathersDbState = createDbState();
  }
  return globalForDb.__feathersDbState;
}

export function getDb(): AppDb {
  return getDbState().db;
}

export { schema };
