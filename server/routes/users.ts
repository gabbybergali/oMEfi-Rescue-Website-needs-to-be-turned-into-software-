import { Router } from 'express';
import { db } from '../db';
import { users } from '../db/schema';
import { eq } from 'drizzle-orm';
import { createUserSchema, updateUserSchema } from '../validation/user';

const router = Router();

// GET all users
router.get('/', async (req, res) => {
  try {
    const allUsers = await db.select().from(users);
    res.json(allUsers);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// GET user by ID
router.get('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const user = await db.select().from(users).where(eq(users.id, id));
    if (user.length === 0) return res.status(404).json({ error: 'User not found' });
    res.json(user[0]);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch user' });
  }
});

// POST create user
router.post('/', async (req, res) => {
  try {
    const validatedData = createUserSchema.parse(req.body);
    const newUser = await db.insert(users).values(validatedData).returning();
    res.status(201).json(newUser[0]);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ error: error.errors });
    }
    res.status(500).json({ error: 'Failed to create user' });
  }
});

// PUT update user
router.put('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const validatedData = updateUserSchema.parse(req.body);
    const updatedUser = await db
      .update(users)
      .set(validatedData)
      .where(eq(users.id, id))
      .returning();
    
    if (updatedUser.length === 0) return res.status(404).json({ error: 'User not found' });
    res.json(updatedUser[0]);
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return res.status(400).json({ error: error.errors });
    }
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// DELETE user
router.delete('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    const deletedUser = await db.delete(users).where(eq(users.id, id)).returning();
    if (deletedUser.length === 0) return res.status(404).json({ error: 'User not found' });
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

export default router;
