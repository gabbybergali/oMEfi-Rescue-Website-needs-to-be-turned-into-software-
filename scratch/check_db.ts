import { db } from './server/db';
import { victims } from './server/db/schema';
import { desc } from 'drizzle-orm';

async function check() {
  const latest = await db.select().from(victims).orderBy(desc(victims.createdAt)).limit(5);
  console.log(JSON.stringify(latest, null, 2));
  process.exit(0);
}

check();
