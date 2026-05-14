import { pool } from '../server/db/index';

async function checkDatabase() {
  console.log("--- DATABASE INTEGRITY CHECK ---");
  try {
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'victims'
      );
    `);
    
    if (tableCheck.rows[0].exists) {
      console.log("✅ Table 'victims' exists.");
      const countCheck = await pool.query("SELECT COUNT(*) FROM victims;");
      console.log(`📊 Current record count: ${countCheck.rows[0].count}`);
      
      if (parseInt(countCheck.rows[0].count) > 0) {
        const latest = await pool.query("SELECT * FROM victims ORDER BY uid DESC LIMIT 1;");
        console.log("📍 Latest record in DB:", latest.rows[0].first_name, latest.rows[0].last_name);
      } else {
        console.log("❓ Table is EMPTY.");
      }
    } else {
      console.log("❌ Table 'victims' DOES NOT EXIST!");
    }
  } catch (err) {
    console.error("❌ Database connection error:", err);
  } finally {
    await pool.end();
  }
}

checkDatabase();
