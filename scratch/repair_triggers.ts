import pg from 'pg';
import 'dotenv/config';

async function repairTriggers() {
  console.log('🔧 Repairing Database Real-Time Triggers...');
  
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
  });

  const client = await pool.connect();

  try {
    // 1. Create or Replace the Notification Function
    await client.query(`
      CREATE OR REPLACE FUNCTION notify_victim_update()
      RETURNS trigger AS $$
      BEGIN
        PERFORM pg_notify('victim_updates', row_to_json(NEW)::text);
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);

    // 2. Drop the old trigger if it exists
    await client.query(`DROP TRIGGER IF EXISTS victim_update_trigger ON victims;`);

    // 3. Create a new trigger that fires on BOTH INSERT and UPDATE
    await client.query(`
      CREATE TRIGGER victim_update_trigger
      AFTER INSERT OR UPDATE ON victims
      FOR EACH ROW
      EXECUTE FUNCTION notify_victim_update();
    `);

    console.log('✅ SUCCESS: Database triggers are now monitoring both NEW alerts and LOCATION changes.');
  } catch (err) {
    console.error('❌ Trigger Repair Failed:', err);
  } finally {
    client.release();
    await pool.end();
    process.exit(0);
  }
}

repairTriggers();
