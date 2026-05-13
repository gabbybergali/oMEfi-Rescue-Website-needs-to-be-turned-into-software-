import { pool } from '../server/db';

async function setup() {
  const client = await pool.connect();
  try {
    console.log('🛠️ Setting up Database Triggers for Real-time Sync...');
    
    // 1. Create the notification function
    await client.query(`
      CREATE OR REPLACE FUNCTION notify_victim_update()
      RETURNS trigger AS $$
      BEGIN
        PERFORM pg_notify('victim_updates', row_to_json(NEW)::text);
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);

    // 2. Drop existing trigger if it exists
    await client.query(`DROP TRIGGER IF EXISTS victim_update_trigger ON victims;`);

    // 3. Create the trigger
    await client.query(`
      CREATE TRIGGER victim_update_trigger
      AFTER INSERT OR UPDATE ON victims
      FOR EACH ROW
      EXECUTE FUNCTION notify_victim_update();
    `);

    console.log('✅ Real-time Database Triggers established successfully!');
  } catch (err) {
    console.error('❌ Failed to setup triggers:', err);
  } finally {
    client.release();
    process.exit(0);
  }
}

setup();
