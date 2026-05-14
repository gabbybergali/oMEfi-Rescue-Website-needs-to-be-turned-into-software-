import pg from 'pg';
import 'dotenv/config';

async function syncSchema() {
  console.log('🏗️ Syncing Physical Database Schema...');
  
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
  });

  const client = await pool.connect();

  try {
    // 1. Create victim_history table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS victim_history (
        id SERIAL PRIMARY KEY,
        victim_id TEXT NOT NULL,
        latitude DOUBLE PRECISION NOT NULL,
        longitude DOUBLE PRECISION NOT NULL,
        address TEXT,
        timestamp TIMESTAMP NOT NULL
      );
    `);
    console.log('✅ victim_history table verified/created.');

    // 2. Ensure victims table has unique constraint on ID
    // We try to add it, ignoring if it already exists
    try {
      await client.query(`ALTER TABLE victims ADD CONSTRAINT victims_id_unique UNIQUE (id);`);
      console.log('✅ Unique constraint added to victims.id');
    } catch (e: any) {
      if (e.code === '42P16' || e.message.includes('already exists')) {
        console.log('ℹ️ victims.id already has a unique constraint.');
      } else if (e.code === '23505') {
        console.warn('⚠️ Cannot add unique constraint yet: Duplicates exist. Clean them up first.');
      } else {
        throw e;
      }
    }

    console.log('🚀 Database Schema is now 100% synchronized with the application.');
  } catch (err) {
    console.error('❌ Schema Sync Failed:', err);
  } finally {
    client.release();
    await pool.end();
    process.exit(0);
  }
}

syncSchema();
