import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Pool } from 'pg';

async function run() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const migrationsDir = join(__dirname, 'migrations');
  const files = (await readdir(migrationsDir))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  await pool.query(`
    create table if not exists schema_migrations (
      id text primary key,
      applied_at timestamptz not null default now()
    )
  `);

  for (const file of files) {
    const existing = await pool.query(
      'select id from schema_migrations where id = $1',
      [file],
    );
    if (existing.rowCount) {
      continue;
    }

    await pool.query(await readFile(join(migrationsDir, file), 'utf8'));
    await pool.query('insert into schema_migrations (id) values ($1)', [file]);
  }

  await pool.end();
}

void run();
