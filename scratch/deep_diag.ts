import { db, pool } from '../server/db';
import { victims } from '../server/db/schema';
import { sql } from 'drizzle-orm';

async function deepSystemDiagnostic() {
  console.log("🚀 STARTING DEEP SYSTEM DIAGNOSTIC...");
  
  try {
    // 1. Connection Check
    const time = await pool.query('SELECT NOW()');
    console.log("✅ Database Connection: SUCCESS");
    console.log("📅 Database Time:", time.rows[0].now);

    // 2. Schema Check
    const tables = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
    `);
    console.log("📋 Tables found:", tables.rows.map(r => r.table_name).join(", "));

    // 3. Forced Sync Check (Does 'victims' match our schema?)
    try {
      console.log("🧪 Testing 'victims' table insertion...");
      const testVictim = await db.insert(victims).values({
        id: "TEST-001",
        firstName: "Diagnostic",
        middleName: "Test",
        lastName: "User",
        age: 99,
        sex: "M",
        medicalStatus: "None",
        latitude: 14.5995,
        longitude: 120.9842,
        address: "Diagnostic Test Location",
        status: "Active",
        timestamp: new Date()
      }).returning();
      
      console.log("✅ TEST INSERT: SUCCESS");
      console.log("🆔 New Record UID:", testVictim[0].uid);
      
      // 4. Verify Persistent Storage
      const verify = await db.select().from(victims).where(sql`uid = ${testVictim[0].uid}`);
      if (verify.length > 0) {
        console.log("💎 PERSISTENCE VERIFIED: Data is physically in the DB.");
      } else {
        console.log("❌ PERSISTENCE FAILURE: Insert reported success but query returned nothing!");
      }
      
    } catch (insertErr: any) {
      console.error("❌ TEST INSERT: FAILED");
      console.error("📋 Error Details:", insertErr.message);
    }

  } catch (err: any) {
    console.error("❌ CRITICAL DB ERROR:", err.message);
  } finally {
    await pool.end();
    console.log("🏁 Diagnostic Finished.");
    process.exit(0);
  }
}

deepSystemDiagnostic();
