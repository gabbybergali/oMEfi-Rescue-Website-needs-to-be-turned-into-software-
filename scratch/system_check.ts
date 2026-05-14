import { db } from '../server/db';
import { sql } from 'drizzle-orm';
import { victims } from '../server/db/schema';
import { SerialPort } from 'serialport';

async function runChecks() {
  console.log('--- SYSTEM CHECK START ---');

  // 1. DB Connection
  try {
    await db.execute(sql`SELECT 1`);
    console.log('✅ DB Connection: OK');
  } catch (e: any) {
    console.log('❌ DB Connection: FAILED', e.message);
  }

  // 2. Table Presence
  try {
    const res = await db.select().from(victims);
    console.log('📊 Victim Count:', res.length);
    if (res.length > 0) {
      console.log('📝 Latest Victim ID:', res[res.length - 1].id);
    }
  } catch (e: any) {
    console.log('❌ Table Check: FAILED', e.message);
  }

  // 3. Serial Port
  try {
    const ports = await SerialPort.list();
    const com4 = ports.find(p => p.path === 'COM4');
    if (com4) {
      console.log('📡 COM4 Detected: YES (Manufacturer: ' + com4.manufacturer + ')');
    } else {
      console.log('❌ COM4 Detected: NO (Check USB cable)');
    }
  } catch (e: any) {
    console.log('❌ Port List Check: FAILED', e.message);
  }

  // 4. Server Port 3000
  try {
    const response = await fetch('http://127.0.0.1:3000/health');
    if (response.ok) {
      const health = await response.json();
      console.log('🚀 Server Health Check: OK', JSON.stringify(health));
    } else {
      console.log('❌ Server Health Check: HTTP ' + response.status);
    }
  } catch (e: any) {
    console.log('❌ Server Health Check: FAILED (Is npm run server running?)');
  }

  console.log('--- SYSTEM CHECK END ---');
  process.exit(0);
}

runChecks();
