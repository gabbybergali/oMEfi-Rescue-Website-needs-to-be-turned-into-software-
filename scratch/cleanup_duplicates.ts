import { db } from '../server/db';
import { victims, victimHistory } from '../server/db/schema';
import { eq, desc, and, ne } from 'drizzle-orm';

async function cleanup() {
  console.log('🧹 Starting Database Duplicate Cleanup...');
  
  // 1. Get all victims
  const allVictims = await db.select().from(victims);
  const deviceMap = new Map<string, any[]>();
  
  allVictims.forEach(v => {
    if (!deviceMap.has(v.id)) deviceMap.set(v.id, []);
    deviceMap.get(v.id)?.push(v);
  });
  
  console.log(`📊 Found ${allVictims.length} total records across ${deviceMap.size} unique devices.`);

  for (const [deviceId, records] of deviceMap.entries()) {
    if (records.length > 1) {
      console.log(`⚠️ Device ${deviceId} has ${records.length} duplicates. Merging...`);
      
      // Sort by timestamp descending (newest first)
      const sorted = records.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
      const newest = sorted[0];
      const toDelete = sorted.slice(1);

      for (const old of toDelete) {
        console.log(`   - Archiving UID ${old.uid} to history and deleting...`);
        
        // Move to history if not already there
        await db.insert(victimHistory).values({
          victimId: old.id,
          latitude: old.latitude,
          longitude: old.longitude,
          address: old.address,
          timestamp: old.timestamp
        });

        // Delete the duplicate
        await db.delete(victims).where(eq(victims.uid, old.uid));
      }
    }
  }

  console.log('✅ Database Cleanup Complete. Only unique active records remain.');
  process.exit(0);
}

cleanup().catch(err => {
  console.error('❌ Cleanup failed:', err);
  process.exit(1);
});
