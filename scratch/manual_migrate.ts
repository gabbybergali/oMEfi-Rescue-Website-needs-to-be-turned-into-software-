import pg from 'pg';
import 'dotenv/config';

async function migrate() {
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    console.log('Adding "address" column to "victims" table...');
    await pool.query('ALTER TABLE victims ADD COLUMN IF NOT EXISTS address TEXT;');
    console.log('Successfully added "address" column.');
  } catch (error) {
    console.error('Failed to add column:', error);
  } finally {
    await pool.end();
  }
}

migrate();
