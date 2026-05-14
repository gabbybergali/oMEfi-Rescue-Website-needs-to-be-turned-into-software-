import pg from 'pg';
import 'dotenv/config';

async function resetSystem() {
  console.log('🧹 Initializing System to ZERO...');
  
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
  });

  const client = await pool.connect();

  try {
    // 1. Wipe the victims (Active) table
    await client.query('TRUNCATE TABLE victims RESTART IDENTITY CASCADE;');
    console.log('✅ Active Alerts cleared.');

    // 2. Wipe the victim_history table
    await client.query('TRUNCATE TABLE victim_history RESTART IDENTITY CASCADE;');
    console.log('✅ Historical Logs cleared.');

    console.log('\n🚀 SUCCESS: The system has been reset to zero. Your dashboard is now ready for a fresh mission.');
  } catch (err) {
    console.error('❌ Reset Failed:', err);
  } finally {
    client.release();
    await pool.end();
    process.exit(0);
  }
}

resetSystem();
