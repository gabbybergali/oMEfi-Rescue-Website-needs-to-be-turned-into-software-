import { SerialHandler } from '../server/services/serialHandler';
import { Server } from 'socket.io';
import { createServer } from 'http';

// Mock Socket.io Server
const httpServer = createServer();
const io = new Server(httpServer);

const handler = new SerialHandler(io);

const testPayload = "T-001|Juan|Dela|Cruz|45|M|None|13.405967|123.373144|2026-05-14 08:11:19";

console.log("--- STARTING OMEFI PIPELINE SIMULATION ---");
console.log("Testing transmission from Rx Serial -> Backend -> DB -> Socket");

async function runTest() {
  console.log("\n1. Simulating serial lines from Rx...");
  
  // Simulate the new protocol with markers
  await (handler as any).handleSerialData("[ALERT_START]");
  await (handler as any).handleSerialData(testPayload);
  await (handler as any).handleSerialData("[ALERT_END]");
  
  console.log("\n2. Simulation complete.");
  console.log("Check server logs to see if DB insert was successful.");
  process.exit(0);
}

runTest().catch(console.error);
