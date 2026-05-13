# Serial Handler Setup Guide

## Quick Start

### Step 1: Install Dependencies

Add `serialport` to your backend:

```bash
cd server
npm install serialport
```

### Step 2: Update Environment Variables

Create/update `.env` file in the root directory:

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# Serial Port Configuration
SERIAL_PORT=COM3
SERIAL_BAUD_RATE=9600
AUTO_CONNECT=false
```

### Step 3: Verify Arduino Connection

Check available serial ports:

```bash
# Using the API
curl http://localhost:3000/serial/ports

# Or list manually:
# - Windows: Check Device Manager
# - Linux: ls /dev/ttyUSB* or ls /dev/ttyACM*
# - macOS: ls /dev/tty.usb* or ls /dev/cu.usb*
```

Common port names:
- **Windows**: COM1, COM2, COM3, COM4, etc.
- **Linux**: /dev/ttyUSB0, /dev/ttyUSB1, /dev/ttyACM0, etc.
- **macOS**: /dev/tty.usbserial-XXXXX, /dev/cu.SLAB_USBtoUART, etc.

### Step 4: Start Backend Server

```bash
npm run dev
```

You should see:
```
🚀 Server running on http://localhost:3000
```

### Step 5: Connect to Arduino Receiver

**Option A: Using API**
```bash
curl -X POST http://localhost:3000/serial/connect \
  -H "Content-Type: application/json" \
  -d '{"port": "COM3", "baudRate": 9600}'
```

**Option B: Auto-connect (Manual)**
Edit `server/index.ts` to auto-initialize:
```typescript
// After creating the app...
const serialHandler = new SerialHandler(io);
await serialHandler.initialize(process.env.SERIAL_PORT || 'COM3', 9600);
```

### Step 6: Start Frontend

In another terminal:
```bash
npm run dev
```

The frontend will auto-connect to the Socket.io server and start receiving alerts.

---

## Testing the Data Flow

### Test 1: Check Serial Connection Status

```bash
curl http://localhost:3000/serial/status
```

Expected response:
```json
{
  "success": true,
  "isConnected": true,
  "alertCount": 0,
  "handler": "initialized"
}
```

### Test 2: Simulate an Emergency Alert

**Via Arduino Receiver Serial:**
If you have the Arduino receiver connected and working, press the emergency button on the transmitter.

**Via Manual Serial Input:**
Use a serial terminal to send a test packet:
```
[ALERT_START]
{"packet":{"deviceID":"oMEfi01","userName":"Test User","packetID":1,"timestamp":"2024-05-04 14:30:25","latitude":13.405967,"longitude":123.373144,"status":"Active","signalQuality":"Good"}}
[ALERT_END]
```

### Test 3: Check Database for Alerts

```bash
curl http://localhost:3000/victims
```

Should return array of victim records created from packets.

### Test 4: Monitor Socket.io Events

Open browser console and run:
```javascript
const socket = io('http://localhost:3000');

socket.on('emergency:alert', (data) => {
  console.log('New alert:', data);
});

socket.on('victim:alert', (data) => {
  console.log('Full alert details:', data);
});

socket.on('serial:connected', (data) => {
  console.log('Serial connected:', data);
});
```

---

## Troubleshooting

### Error: "Port COM3 not found"

**Solution:**
1. Check Device Manager for correct port number
2. Verify USB cable is connected
3. Install CH340 or FTDI drivers if needed
4. Try a different USB port

```bash
# List ports on Windows
wmic logicaldisk get name

# List ports on Linux
ls /dev/tty*

# List ports on macOS
ls /dev/tty.usb*
```

### Error: "Port already in use"

**Solution:**
1. Close other serial applications
2. Restart the backend server
3. Disconnect and reconnect the Arduino

```bash
# Kill process using the port (Linux/macOS)
lsof -i :3000 | grep LISTEN | awk '{print $2}' | xargs kill -9
```

### Error: "JSON parse error"

**Solution:**
1. Verify Arduino sketches are updated with JSON format
2. Check serial baud rate matches (should be 9600)
3. Ensure [ALERT_START] and [ALERT_END] markers are present

Add debug logging:
```typescript
// In serialHandler.ts, modify handleSerialData:
private async handleSerialData(line: string): Promise<void> {
  line = line.trim();
  console.log('[DEBUG] Received line:', line); // Add this
  
  if (!line) return;
  // ... rest of function
}
```

### Error: "Alerts not appearing on map"

**Solution:**
1. Verify Socket.io connection in browser console
2. Check browser DevTools Network tab for Socket.io messages
3. Ensure frontend is listening for correct event name
4. Check database has victim records

```javascript
// In browser console
socket.io.engine.on('message', (msg) => {
  console.log('Socket message:', msg);
});
```

### Error: "No response from API"

**Solution:**
1. Verify backend server is running on port 3000
2. Check CORS configuration in server
3. Verify routes are properly imported
4. Check for TypeScript compilation errors

```bash
# Restart with debug logging
DEBUG=* npm run dev
```

---

## Advanced Configuration

### Auto-Connect on Startup

**Option 1: Environment Variable Trigger**
```typescript
// In server/index.ts
if (process.env.AUTO_CONNECT === 'true') {
  const { SerialHandler } = await import('./services/serialHandler');
  const handler = new SerialHandler(io);
  handler.initialize(process.env.SERIAL_PORT || 'COM3');
}
```

**Option 2: Startup Command**
```bash
AUTO_CONNECT=true SERIAL_PORT=COM3 npm run dev
```

### Multiple Receivers

To support multiple Arduino receivers, modify the handler:
```typescript
// In server/index.ts
const handlers = new Map();

app.post('/serial/connect', async (req, res) => {
  const { deviceId, port } = req.body;
  const handler = new SerialHandler(io);
  await handler.initialize(port);
  handlers.set(deviceId, handler);
  // ...
});
```

### Custom Baud Rates

For faster data rates:
```bash
curl -X POST http://localhost:3000/serial/connect \
  -d '{"port": "COM3", "baudRate": 115200}'
```

Supported rates: 9600, 19200, 38400, 57600, 115200

### Event Filtering

Subscribe to specific event types:
```javascript
// Frontend: Listen only to high-priority alerts
socket.on('emergency:alert', (data) => {
  if (data.priority === 'high') {
    console.log('High priority alert!', data);
  }
});
```

---

## Performance Tips

1. **Increase Baud Rate**: Use 115200 for faster serial communication
2. **Reduce Log Output**: Disable verbose logging in production
3. **Database Indexing**: Add indexes on frequently queried fields
4. **Socket.io Namespace**: Use namespaces for different alert types

```typescript
// Namespace example
const emergencyNS = io.of('/emergency');
emergencyNS.emit('alert', alertData);
```

5. **Connection Pooling**: Use connection pool for database

---

## Monitoring & Debugging

### Enable Debug Logging

```bash
DEBUG=serialport:* npm run dev
```

### Backend Console Output Example

```
🚀 Server running on http://localhost:3000
🔌 Serial connection opened on COM3

[SERIAL] Alert packet incoming...
[SERIAL] [STAT] System Mode: LISTENING...
📍 [ALERT #1] Processing...
   Device: oMEfi01
   User: Juan
   Location: 13.4060, 123.3731
✅ Victim record created: T-001
```

### View Network Traffic

Use browser DevTools or Postman to monitor API calls:
```
GET /serial/status
POST /serial/connect
GET /victims
PUT /victims/:id
```

---

## Database Schema Reference

### Victims Table

```sql
CREATE TABLE victims (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  age INTEGER NOT NULL,
  gender TEXT NOT NULL,
  timestamp TIMESTAMP DEFAULT NOW(),
  location TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  is_priority BOOLEAN DEFAULT false,
  status TEXT DEFAULT 'Active',
  contact_number TEXT NOT NULL,
  responding_unit TEXT
);
```

---

## Next Steps

1. ✅ Install serialport package
2. ✅ Connect Arduino receiver via USB
3. ✅ Run backend server
4. ✅ Test with `/serial/connect` endpoint
5. ✅ Activate emergency button on transmitter
6. ✅ Verify alerts appear on frontend map
7. ✅ Test status updates and unit assignment

---

## Support

For issues or questions:
1. Check [DATA-FLOW.md](./DATA-FLOW.md) for architecture details
2. Review Arduino sketch comments for hardware setup
3. Check backend logs for error messages
4. Verify all dependencies are installed

**Version**: 1.0  
**Last Updated**: May 4, 2024
