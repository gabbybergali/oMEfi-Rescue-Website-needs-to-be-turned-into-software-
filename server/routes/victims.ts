import { Router } from 'express';
import { db } from '../db';
import { victims, victimHistory } from '../db/schema';
import { eq, desc, sql } from 'drizzle-orm';

const router = Router();

// GET total signal count
router.get('/count', async (req, res) => {
  try {
    const result = await db.select({ count: sql<number>`count(*)` }).from(victimHistory);
    res.json({ count: Number(result[0].count) });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch count' });
  }
});

// GET all movement history
router.get('/history', async (req, res) => {
  try {
    const history = await db.select().from(victimHistory).orderBy(desc(victimHistory.timestamp)).limit(100);
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch history' });
  }
});

// GET history for a specific victim
router.get('/history/:deviceId', async (req, res) => {
  try {
    const deviceId = req.params.deviceId;
    const history = await db.select()
      .from(victimHistory)
      .where(eq(victimHistory.victimId, deviceId))
      .orderBy(desc(victimHistory.timestamp));
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch victim history' });
  }
});

// GET all victims
router.get('/', async (req, res) => {
  try {
    const allVictims = await db.select().from(victims);
    res.json(allVictims);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch victims' });
  }
});

// GET victim by ID
router.get('/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const victim = await db.select().from(victims).where(eq(victims.id, id));
    if (victim.length === 0) return res.status(404).json({ error: 'Victim not found' });
    res.json(victim[0]);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch victim' });
  }
});

// POST create victim
router.post('/', async (req: any, res) => {
  try {
    const data = { ...req.body };
    if (data.timestamp && typeof data.timestamp === 'string') {
      data.timestamp = new Date(data.timestamp);
    }
    const newVictim = await db.insert(victims).values(data).returning();
    const victim = newVictim[0];
    
    // Emit event
    req.io.emit('victim:created', victim);
    
    res.status(201).json(victim);
  } catch (error) {
    console.error('Error creating victim:', error);
    res.status(500).json({ error: 'Failed to create victim', details: error instanceof Error ? error.message : String(error) });
  }
});

// PUT update victim
router.put('/:id', async (req: any, res) => {
  try {
    const id = req.params.id;
    const updatedVictim = await db
      .update(victims)
      .set(req.body)
      .where(eq(victims.id, id))
      .returning();
    
    if (updatedVictim.length === 0) return res.status(404).json({ error: 'Victim not found' });
    const victim = updatedVictim[0];

    // Emit event
    req.io.emit('victim:updated', victim);

    res.json(victim);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update victim' });
  }
});

// DELETE victim
router.delete('/:id', async (req: any, res) => {
  try {
    const id = req.params.id;
    const deletedVictim = await db.delete(victims).where(eq(victims.id, id)).returning();
    if (deletedVictim.length === 0) return res.status(404).json({ error: 'Victim not found' });

    // Emit event
    req.io.emit('victim:deleted', id);

    res.json({ message: 'Victim deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete victim' });
  }
});

export default router;
