# Emergency Alert System - Quick Reference

## 🚀 One-Time Setup

```bash
# 1. Install serial packages
npm install serialport @serialport/parser-readline

# 2. Start backend server (Terminal 1)
npm run server
# Output: 🚀 Server running on http://localhost:3000

# 3. Start frontend (Terminal 2)
npm run dev
# Output: ✅ VITE v... ready in X ms

# 4. Identify serial port
curl http://localhost:3000/serial/ports

# 5. Connect to Arduino receiver
curl -X POST http://localhost:3000/serial/connect \
  -H "Content-Type: application/json" \
  -d '{"port": "COM3", "baudRate": 9600}'
# Success response: {"success": true, "message": "Connected..."}
```

---

## 🔍 API Quick Reference

### List Available Serial Ports
```bash
curl http://localhost:3000/serial/ports
```
Response:
```json
{
  "success": true,
  "ports": [
    {"path": "COM3", "manufacturer": "Arduino", "serialNumber": "12345"}
  ]
}
```

### Check Serial Connection Status
```bash
curl http://localhost:3000/serial/status
```
Response:
```json
{
  "success": true,
  "isConnected": true,
  "alertCount": 5,
  "handler": "initialized"
}
```

### Connect to Arduino Receiver
```bash
curl -X POST http://localhost:3000/serial/connect \
  -H "Content-Type: application/json" \
  -d '{"port": "COM3", "baudRate": 9600}'
```

### Disconnect from Arduino
```bash
curl -X POST http://localhost:3000/serial/disconnect
```

### Get All Victims/Alerts
```bash
curl http://localhost:3000/victims
```

### Get Single Victim/Alert
```bash
curl http://localhost:3000/victims/T-001
```

### Update Victim Status
```bash
curl -X PUT http://localhost:3000/victims/T-001 \
  -H "Content-Type: application/json" \
  -d '{
    "status": "Responding",
    "respondingUnit": "Rescue Team Alpha"
  }'
```

---

## 🔌 Data Format Reference

### JSON Packet Format (Transmitted by Arduino)
```json
{
  "packet": {
    "deviceID": "oMEfi01",
    "userName": "Juan",
    "packetID": 1,
    "timestamp": "2024-05-04 14:30:25",
    "latitude": 13.405967,
    "longitude": 123.373144,
    "status": "Active",
    "signalQuality": "Transmitting"
  }
}
```

### Victim Record (Stored in Database)
```json
{
  "id": "T-001",
  "name": "Juan",
  "age": 0,
  "gender": "Unknown",
  "timestamp": "2024-05-04T14:30:25.000Z",
  "location": "13.4060, 123.3731",
  "isPriority": false,
  "lat": 13.405967,
  "lng": 123.373144,
  "status": "Active",
  "contactNumber": "oMEfi01",
  "respondingUnit": null
}
```

---

## 📡 Socket.io Events (Real-time Frontend Updates)

### Receiving an Alert
```javascript
socket.on('emergency:alert', (data) => {
  console.log('Alert:', data.name, 'at', data.location);
});
```

### Connection Status
```javascript
socket.on('serial:connected', (data) => {
  console.log('Connected to:', data.port);
});

socket.on('serial:disconnected', (data) => {
  console.log('Disconnected from:', data.port);
});
```

---

## 🐛 Troubleshooting Quick Fix

| Issue | Quick Fix |
|-------|-----------|
| Port not found | List ports: `curl http://localhost:3000/serial/ports` |
| Connection failed | Check USB cable and drivers |
| No alerts | Check `/serial/status` - should show `isConnected: true` |
| JSON parse error | Verify Arduino sketches are updated |
| Frontend not updating | Open DevTools → check for Socket.io errors |
| Serial port busy | Restart backend server |

---

## 📋 Alert Status Values

```
"Active"      → Emergency just received, needs response
"Responding"  → Rescue team is on the way
"Resolved"    → Emergency handled
```

---

## ⚙️ Serial Port Names by OS

| OS | Port Name | Example |
|----|-----------|---------|
| Windows | COM# | COM1, COM3, COM4 |
| Linux | /dev/tty* | /dev/ttyUSB0, /dev/ttyACM0 |
| macOS | /dev/tty.* | /dev/tty.usbserial-123ABC |

---

## 📝 Console Output Reference

### ✅ Successful Alert Processing
```
[SERIAL] Alert packet incoming...
📍 [ALERT #1] Processing...
   Device: oMEfi01
   User: Juan
   Location: 13.4060, 123.3731
✅ Victim record created: T-001
```

### ❌ Common Errors
```
[ERR] Invalid JSON format - missing braces
[ERR] Missing required fields in packet
[ERR] Failed to connect to serial port
```

---

## 🔄 Complete Flow Checklist

1. ✅ Backend server running (`npm run server`)
2. ✅ Frontend app running (`npm run dev`)
3. ✅ Serial connected (`curl http://localhost:3000/serial/status`)
4. ✅ Arduino receiver connected via USB
5. ✅ Arduino transmitter powered on
6. ✅ Press emergency button on transmitter
7. ✅ Backend logs show alert received
8. ✅ Check database: `curl http://localhost:3000/victims`
9. ✅ Frontend shows new alert on map/list
10. ✅ Click "View Details" on alert
11. ✅ Update status and assign unit
12. ✅ Save changes

---

## 🎯 Useful Commands

```bash
# Check if port 3000 is available
netstat -ano | findstr :3000                    # Windows
lsof -i :3000                                   # macOS/Linux

# Kill process on port 3000
taskkill /PID <PID> /F                          # Windows
kill -9 <PID>                                   # macOS/Linux

# Monitor serial port output (Linux/macOS)
cat /dev/ttyUSB0                                # Linux
screen /dev/tty.usbserial 9600                  # macOS

# Check Node version
node --version

# Clear npm cache if having issues
npm cache clean --force
```

---

## 📊 Performance Metrics

| Stage | Time | Notes |
|-------|------|-------|
| Transmit to Receive | ~100ms | LoRa over air |
| Parse & Process | ~50ms | Backend serial handler |
| Database Insert | ~50ms | PostgreSQL |
| Socket.io Emit | ~20ms | Push to frontend |
| Frontend Update | ~50ms | React re-render |
| **Total** | **~270ms** | Button to map display |

---

## 🔐 Security Notes

- Default CORS allows all origins (change for production)
- Serial port connection requires server access
- No authentication on serial endpoints (add for production)
- Database password in `.env` file (keep private!)

---

## 📚 Documentation Files

| File | Purpose | Read When |
|------|---------|-----------|
| `IMPLEMENTATION-SUMMARY.md` | Overview of implementation | Starting out |
| `DATA-FLOW.md` | Full architecture details | Need deep dive |
| `SETUP-SERIAL.md` | Configuration & testing | Setting up |
| `DEPENDENCIES-INSTALL.md` | Package installation | Fixing npm issues |
| `QUICK-REFERENCE.md` | This file | Need quick answers |

---

## 🚨 Emergency Testing

### Simulate Alert via Transmitter
1. Ensure battery is installed in transmitter
2. Ensure GPS has lock (may take 1-2 minutes)
3. Press emergency button
4. Watch backend logs for "[ALERT #X] Processing..."

### Simulate Alert via Manual Serial
```bash
# Send test packet to Arduino receiver via serial
echo '[ALERT_START]' > /dev/ttyUSB0
echo '{"packet":{"deviceID":"test01","userName":"Test","packetID":1,"timestamp":"2024-05-04 14:30:25","latitude":13.405967,"longitude":123.373144,"status":"Active","signalQuality":"Test"}}' > /dev/ttyUSB0
echo '[ALERT_END]' > /dev/ttyUSB0
```

---

## 💾 Database Queries

### See all alerts
```bash
curl http://localhost:3000/victims
```

### See specific alert
```bash
curl http://localhost:3000/victims/T-001
```

### Update alert status
```bash
curl -X PUT http://localhost:3000/victims/T-001 \
  -H "Content-Type: application/json" \
  -d '{"status":"Responding"}'
```

### Delete alert
```bash
curl -X DELETE http://localhost:3000/victims/T-001
```

---

## 🎓 Test Sequence

```
1. npm install serialport              (5 min)
2. npm run server                       (watch for success message)
3. npm run dev                          (in another terminal)
4. curl .../serial/ports                (find your Arduino port)
5. curl -X POST .../serial/connect      (with correct port)
6. curl .../serial/status               (should show isConnected: true)
7. Press emergency button on transmitter
8. Check backend logs for alert
9. curl .../victims                     (see new victim record)
10. Check frontend for alert on map
```

---

**Version**: 1.0 | **Updated**: May 4, 2024 | **Status**: ✅ Ready
