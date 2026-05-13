import pg from 'pg';
import 'dotenv/config';

async function setupUltraLive() {
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    console.log('🚀 Setting up Ultra-Live Database Sync...');

    // 1. Create the Notification Function
    await pool.query(`
      CREATE OR REPLACE FUNCTION notify_victim_changes()
      RETURNS trigger AS $$
      BEGIN
        PERFORM pg_notify('victim_updates', row_to_json(NEW)::text);
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);

    // 2. Attach the Trigger to the victims table
    await pool.query(`
      DROP TRIGGER IF EXISTS victim_changed_trigger ON victims;
      CREATE TRIGGER victim_changed_trigger
      AFTER INSERT OR UPDATE ON victims
      FOR EACH ROW EXECUTE FUNCTION notify_victim_changes();
    `);

    console.log('✅ Database Triggers Active. The DB will now broadcast every change.');
  } catch (error) {
    console.error('❌ Failed to setup DB triggers:', error);
  } finally {
    await pool.end();
  }
}

setupUltraLive();
