import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Pool } from 'pg';

async function run() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const seedsDir = join(__dirname, 'seeds');
  const files = (await readdir(seedsDir))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  for (const file of files) {
    await pool.query(await readFile(join(seedsDir, file), 'utf8'));
  }

  await pool.end();
}

void run();
