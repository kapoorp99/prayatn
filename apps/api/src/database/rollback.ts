import { Pool } from 'pg';

const rollbacks: Record<string, string> = {
  '0005_resume_workspace.sql': `
    drop table if exists resume_analyses cascade;
    drop table if exists job_descriptions cascade;
    drop table if exists resume_versions cascade;
    drop table if exists resumes cascade;
  `,
  '0004_integrations.sql': `
    drop table if exists connected_accounts cascade;
    drop table if exists ai_provider_configs cascade;
    drop table if exists application_preferences cascade;
  `,
  '0003_restore_username.sql': `
    alter table users drop column if exists username;
    alter table users drop column if exists normalized_username;
    alter table users drop column if exists full_name;
  `,
  '0002_authentication.sql': `
    drop table if exists refresh_tokens cascade;
    drop table if exists users cascade;
  `,
  '0001_foundation.sql': `
    drop table if exists schema_migrations cascade;
  `
};

async function run() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error('Error: DATABASE_URL environment variable is not defined.');
    process.exit(1);
  }

  const pool = new Pool({ connectionString });
  try {
    const tableCheck = await pool.query(`
      select exists (
        select from information_schema.tables 
        where table_name = 'schema_migrations'
      )
    `);
    
    if (!tableCheck.rows[0].exists) {
      console.log('No migrations database table exists. Nothing to rollback.');
      return;
    }

    const lastMigrationResult = await pool.query<{ id: string }>(
      'select id from schema_migrations order by id desc limit 1'
    );
    
    if (lastMigrationResult.rows.length === 0) {
      console.log('No migrations to rollback.');
      return;
    }
    
    const lastMigration = lastMigrationResult.rows[0].id;
    console.log(`Rolling back migration: ${lastMigration}`);
    
    const query = rollbacks[lastMigration];
    if (query) {
      await pool.query(query);
    }
    
    // Check if we didn't just rollback schema_migrations table itself
    if (lastMigration !== '0001_foundation.sql') {
      await pool.query('delete from schema_migrations where id = $1', [lastMigration]);
    }
    console.log(`Successfully rolled back: ${lastMigration}`);
  } catch (err) {
    console.error('Rollback failed:', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

void run();
