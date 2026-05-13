import { db } from '../server/db';
import { victims } from '../server/db/schema';
import 'dotenv/config';

async function simulateAlert() {
  console.log('🧪 Simulating a direct database insertion...');
  try {
    const result = await db.insert(victims).values({
      id: 'SIM-001',
      firstName: 'Simulated',
      middleName: 'Test',
      lastName: 'Victim',
      age: 30,
      sex: 'M',
      medicalStatus: 'None',
      latitude: 13.4060,
      longitude: 123.3731,
      address: 'Simulated Location, Nabua',
      status: 'Active',
      timestamp: new Date(),
    }).returning();

    console.log('✅ Simulation SUCCESS! Data ID:', result[0].uid);
    console.log('Check your web platform now. If this appears, the DB is working perfectly.');
  } catch (error) {
    console.error('❌ Simulation FAILED:', error);
  } finally {
    process.exit();
  }
}

simulateAlert();
