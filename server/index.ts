import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import 'dotenv/config';
import userRoutes from './routes/users'; // Removed .js extension for TS compatibility
import victimRoutes from './routes/victims';
import { createSerialRoutes } from './routes/serial';
import { db } from './db';
import { victims } from './db/schema';

import { SerialHandler } from './services/serialHandler';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*', // Adjust for production
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});
global.ioInstance = io;

// Initialize Serial Handler and auto-connect
const serialHandler = new SerialHandler(io);
serialHandler.initialize('COM4', 9600)
  .then(() => console.log('📡 Auto-connected to LoRa Receiver on COM4'))
  .catch(err => console.error('⚠️ Could not auto-connect to serial:', err.message));

const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Inject io into request for routes to use
app.use((req: any, res, next) => {
  req.io = io;
  next();
});

// Routes
app.use('/users', userRoutes);
app.use('/victims', victimRoutes);
app.use('/serial', createSerialRoutes(io, serialHandler));

// Correct db query for victims
const dbHealthCheck = async () => {
  try {
    await db.select().from(victims).limit(1);
    return true;
  } catch (error) {
    console.error('Database health check failed:', error);
    return false;
  }
};

// Test victims query
const testDbVictims = async () => {
  try {
    const victim = await db.select().from(victims).limit(1);
    console.log('Test victim:', victim);
  } catch (error) {
    console.error('Error querying victims table:', error);
  }
};

testDbVictims();

// Enhanced Health Check
app.get('/health', async (req, res) => {
  const dbStatus = await dbHealthCheck();
  res.json({
    status: dbStatus ? 'ok' : 'error',
    database: dbStatus ? 'connected' : 'disconnected',
    socket: io.sockets.sockets.size,
  });
});

io.on('connection', (socket) => {
  console.log('🔌 Client connected:', socket.id);
  
  // Immediately sync the dashboard with the current hardware status
  if (serialHandler.isConnected) {
    socket.emit('serial:connected', { port: serialHandler.path || 'COM4', status: 'connected' });
  } else {
    socket.emit('serial:disconnected', { port: '' });
  }

  socket.on('disconnect', () => {
    console.log('🔌 Client disconnected');
  });
});

httpServer.listen(port, '0.0.0.0', () => {
  console.log(`🚀 Server running on http://0.0.0.0:${port}`);
});
