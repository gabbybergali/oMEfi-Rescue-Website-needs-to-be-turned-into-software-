import { Router } from 'express';
import { SerialHandler } from '../services/serialHandler';
import { Server } from 'socket.io';

let serialHandler: SerialHandler | null = null;

export function createSerialRoutes(io: Server, existingHandler?: SerialHandler) {
  if (existingHandler) serialHandler = existingHandler;
  const router = Router();

  /**
   * GET /serial/ports - List available serial ports
   */
  router.get('/ports', async (req, res) => {
    try {
      const ports = await SerialHandler.listAvailablePorts();
      res.json({
        success: true,
        ports: ports.map((port) => ({
          path: port.path,
          manufacturer: port.manufacturer || 'Unknown',
          serialNumber: port.serialNumber || 'N/A',
          pnpId: port.pnpId || 'N/A',
        })),
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to list serial ports',
      });
    }
  });

  /**
   * GET /serial/status - Get current serial connection status
   */
  router.get('/status', (req, res) => {
    res.json({
      success: true,
      isConnected: serialHandler?.getStatus() ?? false,
      alertCount: serialHandler?.getAlertCount() ?? 0,
      handler: serialHandler ? 'initialized' : 'not initialized',
    });
  });

  /**
   * POST /serial/connect - Start serial connection
   * Body: { port?: string, baudRate?: number }
   * Defaults: port = 'COM3', baudRate = 9600
   */
  router.post('/connect', async (req: any, res) => {
    try {
      const { port = 'COM3', baudRate = 9600 } = req.body;

      if (serialHandler && serialHandler.getStatus()) {
        return res.status(409).json({
          success: false,
          error: 'Serial connection already active',
        });
      }

      // Create new serial handler
      serialHandler = new SerialHandler(io);
      await serialHandler.initialize(port, baudRate);

      res.json({
        success: true,
        message: `Connected to ${port} at ${baudRate} baud`,
        port: port,
        baudRate: baudRate,
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      res.status(500).json({
        success: false,
        error: 'Failed to connect to serial port',
        details: errorMsg,
      });
    }
  });

  /**
   * POST /serial/disconnect - Stop serial connection
   */
  router.post('/disconnect', async (req, res) => {
    try {
      if (!serialHandler) {
        return res.status(404).json({
          success: false,
          error: 'No active serial connection',
        });
      }

      await serialHandler.close();
      serialHandler = null;

      res.json({
        success: true,
        message: 'Serial connection closed',
      });
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      res.status(500).json({
        success: false,
        error: 'Failed to disconnect',
        details: errorMsg,
      });
    }
  });

  /**
   * GET /serial/test-inject - Manually inject a test alert to verify DB/Socket pipeline
   */
  router.get('/test-inject', async (req, res) => {
    try {
      const { db } = await import('../db');
      const { victims } = await import('../db/schema');
      
      const testVictim = await db.insert(victims).values({
        id: "TEST-MANUAL",
        firstName: "Manual",
        middleName: "Test",
        lastName: "Success",
        age: 99,
        sex: "M",
        medicalStatus: "None",
        latitude: 13.4059,
        longitude: 123.3731,
        status: "Active",
        timestamp: new Date()
      }).returning();

      io.emit('victim:created', testVictim[0]);
      
      res.json({
        success: true,
        message: "Manual test alert injected successfully!",
        data: testVictim[0]
      });
    } catch (error) {
      res.status(500).json({ success: false, error: String(error) });
    }
  });

  return router;
}

export { SerialHandler };
