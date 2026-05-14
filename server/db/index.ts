import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema';
import 'dotenv/config';
import pg from 'pg';
import schedule from 'node-schedule';

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000, // Increased to 10s for stability
});

export const db = drizzle(pool, { schema });

// --- ULTRA-LIVE DATABASE SYNC ---
// Listen for direct database changes (NOTIFY/LISTEN)
const setupDbListener = async () => {
  const client = await pool.connect();
  try {
    await client.query('LISTEN victim_updates');
    console.log('📡 Ultra-Live Listener active on channel: victim_updates');

    client.on('notification', (msg) => {
      if (msg.channel === 'victim_updates' && msg.payload) {
        try {
          const payload = JSON.parse(msg.payload);
          console.log(`🔥 [DB SYNC] Real-time Alert: ${payload.first_name} ${payload.last_name} (${payload.id})`);
          
          // Re-map snake_case from Postgres to camelCase for the frontend
          const formatted = {
            uid: payload.uid,
            id: payload.id,
            firstName: payload.first_name,
            middleName: payload.middle_name,
            lastName: payload.last_name,
            age: payload.age,
            sex: payload.sex,
            medicalStatus: payload.medical_status,
            latitude: payload.latitude,
            longitude: payload.longitude,
            address: payload.address,
            status: payload.status,
            timestamp: new Date(payload.timestamp)
          };
          
          if (global.ioInstance) {
            global.ioInstance.emit('victim:created', formatted);
          }
        } catch (e) {
          console.error('❌ Error parsing DB notification:', e);
        }
      }
    });
  } catch (err) {
    console.error('Failed to setup DB listener:', err);
  }
};
setupDbListener();

// Periodic health check
schedule.scheduleJob('*/5 * * * * *', async () => {
  try {
    await pool.query('SELECT 1');
    console.log('Database connection healthy');
  } catch (error) {
    console.error('Database connection error:', error);
  }
});
