# Emergency Alert Data Flow Architecture

## Overview

This document describes the complete data flow from the Arduino transmitter through the LoRa receiver to the backend and finally to the frontend visualization.

```
┌─────────────────────────────────────────────────────────────┐
│                    DATA FLOW PIPELINE                        │
└─────────────────────────────────────────────────────────────┘

   [Transmitter]      [Receiver]        [Backend]          [Frontend]
   (Arduino Tx)  ---> (Arduino Rx) ---> (Node.js)  ---->  (React App)
   
   GPS Data           JSON Parsing      Serial Handler    Real-time
   + Timestamp        + Validation      + Database Ops    Visualization
   + Device ID        + Serial Output   + Socket.io Emit  + Map Display
   + User Info                          + API Response    + Alert List
```

## Stage 1: Transmitter (Arduino Sketch)

### File: `sketch_may2Tx/sketch_may2Tx.ino`

The transmitter collects data and sends it as a JSON payload via LoRa radio.

#### Data Collection:
- **Device ID**: Unique identifier for the emergency device (e.g., "oMEfi01")
- **User Name**: Person activating the alert (e.g., "Juan")
- **Packet ID**: Sequential packet counter (incremented per alert)
- **Timestamp**: Current date/time from RTC (DS3231)
- **GPS Coordinates**: Latitude and longitude from GPS module
- **Status**: Alert status ("Active", "Responding", "Resolved")

#### JSON Format Transmitted:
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

#### Key Functions:
- `sendAlert()` - Triggered by button press, collects all data and sends JSON
- `dtostrf()` - Converts floating-point GPS coordinates to strings

#### Serial Output:
```
[TXN] Device: oMEfi01
[TXN] Time  : 2024-05-04 14:30:25
[TXN] Lat   : 13.405967
[TXN] Lon   : 123.373144
[TXN] Payload Size: 156 bytes
[TXN] LoRa transmission SUCCESS!
[TXN] Payload: {...JSON...}
```

---

## Stage 2: Receiver (Arduino Sketch)

### File: `sketch_may2Rx/sketch_may2Rx.ino`

The receiver listens for LoRa packets, validates them, and forwards them to the backend.

#### Reception Process:
1. **Packet Parsing**: Reads incoming LoRa data
2. **JSON Validation**: Checks for required fields and proper format
3. **Signal Strength**: Captures RSSI (Received Signal Strength Indicator)
4. **Serial Forwarding**: Sends validated JSON to serial port for backend

#### Output Format:
The receiver wraps JSON packets with markers for easy parsing:

```
[ALERT_START]
{"packet":{"deviceID":"oMEfi01","userName":"Juan",...}}
[ALERT_END]

--- PACKET SUMMARY ---
  > deviceID: "oMEfi01"
  > userName: "Juan"
  > packetID: 1
  > timestamp: "2024-05-04 14:30:25"
  > latitude: 13.405967
  > longitude: 123.373144
  > status: "Active"
=====================================
```

#### Key Functions:
- `processIncomingAlert()` - Parses and validates incoming packets
- `printJsonField()` - Extracts and displays specific JSON fields

#### Validation Checks:
- JSON structure (starts with `{`, ends with `}`)
- Required fields present: `deviceID`, `userName`
- Valid decimal numbers for coordinates

---

## Stage 3: Backend Processing

### Serial Handler Service
### File: `server/services/serialHandler.ts`

This service handles the connection to the Arduino receiver via serial port.

#### Key Features:
- **Automatic Port Detection**: Connects to specified serial port (default: COM3)
- **Line-by-Line Parsing**: Uses `ReadlineParser` to process serial data
- **JSON Parsing**: Validates and extracts JSON packets
- **Database Integration**: Stores alerts in the database
- **Real-time Events**: Emits Socket.io events for frontend updates

#### Alert Processing Flow:
```typescript
Serial Input
    ↓
String Validation
    ↓
JSON Parsing
    ↓
Database Insertion (victims table)
    ↓
Socket.io Event Emission
    ↓
Frontend Real-time Update
```

#### Created Victim Record Structure:
```typescript
{
  id: "T-001",                    // Auto-generated ID
  name: "Juan",                   // From packet
  age: 0,                         // Default (can be updated)
  gender: "Unknown",              // Default
  timestamp: Date,                // Parsed from packet
  location: "13.4060, 123.3731",  // Generated from coordinates
  lat: 13.405967,                 // From GPS
  lng: 123.373144,                // From GPS
  isPriority: false,              // Parsed from deviceID
  status: "Active",               // From packet
  contactNumber: "oMEfi01",       // Device ID as contact
  respondingUnit: null            // To be assigned later
}
```

### Serial Routes API
### File: `server/routes/serial.ts`

REST API endpoints for managing serial connections.

#### Endpoints:

**1. GET /serial/ports**
- Lists all available serial ports
- Returns: Array of ports with manufacturer and serial number
```bash
curl http://localhost:3000/serial/ports
```
Response:
```json
{
  "success": true,
  "ports": [
    {
      "path": "COM3",
      "manufacturer": "Arduino",
      "serialNumber": "12345678"
    }
  ]
}
```

**2. GET /serial/status**
- Returns current connection status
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

**3. POST /serial/connect**
- Connects to Arduino receiver
```bash
curl -X POST http://localhost:3000/serial/connect \
  -H "Content-Type: application/json" \
  -d '{"port": "COM3", "baudRate": 9600}'
```
Response:
```json
{
  "success": true,
  "message": "Connected to COM3 at 9600 baud",
  "port": "COM3",
  "baudRate": 9600
}
```

**4. POST /serial/disconnect**
- Closes serial connection
```bash
curl -X POST http://localhost:3000/serial/disconnect
```
Response:
```json
{
  "success": true,
  "message": "Serial connection closed"
}
```

---

## Stage 4: Socket.io Events

### Server → Frontend Real-time Communication

The backend emits Socket.io events to notify connected clients of new alerts.

#### Events Emitted:

**1. `serial:connected`**
```javascript
{
  port: "COM3",
  status: "connected"
}
```

**2. `serial:error`**
```javascript
{
  error: "Port already in use"
}
```

**3. `serial:disconnected`**
```javascript
{
  port: "COM3"
}
```

**4. `victim:alert` (Primary Event)**
```javascript
{
  alert: { /* victim record from database */ },
  packet: { /* original packet data */ },
  receivedAt: new Date()
}
```

**5. `emergency:alert` (Summary Event)**
```javascript
{
  id: "T-001",
  name: "Juan",
  location: "13.4060, 123.3731",
  timestamp: new Date(),
  latitude: 13.405967,
  longitude: 123.373144,
  signalStrength: "received",
  status: "Active"
}
```

---

## Stage 5: Frontend Integration

### File: `src/app/App.tsx`

The React frontend receives Socket.io events and updates the UI in real-time.

#### Socket.io Listener Setup:
```typescript
import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';

export function App() {
  const [alerts, setAlerts] = useState([]);
  
  useEffect(() => {
    const socket = io('http://localhost:3000');
    
    // Listen for new alerts
    socket.on('emergency:alert', (alert) => {
      console.log('New alert received:', alert);
      setAlerts(prev => [alert, ...prev]);
    });
    
    // Listen for connection status
    socket.on('serial:connected', (data) => {
      console.log('Serial connection established:', data);
    });
    
    return () => socket.disconnect();
  }, []);
  
  return (
    <div>
      {alerts.map(alert => (
        <AlertCard key={alert.id} alert={alert} />
      ))}
    </div>
  );
}
```

#### Data Display Components:
- **AlertCard.tsx**: Displays alert summary with priority indicators
- **AlertDetailModal.tsx**: Shows full alert details
- **EmergencyMap.tsx**: Renders map with alert locations
- **AlertDetailModal.tsx**: Displays:
  - Alert status (Active/Responding/Resolved)
  - Location and coordinates
  - Timestamp and "time ago"
  - Contact number
  - Responding unit assignment

---

## Complete Example: Alert Creation Flow

### Scenario: User presses emergency button on transmitter

```
STEP 1: Arduino Transmitter
├─ Button pressed
├─ Collect GPS data
├─ Get current time from RTC
├─ Build JSON payload
└─ Send via LoRa (433 MHz)

STEP 2: Arduino Receiver
├─ Receives LoRa packet
├─ Parse JSON
├─ Validate structure
├─ Print to Serial:
│  ├─ [ALERT_START]
│  ├─ JSON payload
│  └─ [ALERT_END]
└─ Signal received (LED blink)

STEP 3: Backend Serial Handler
├─ Read from COM3 serial port
├─ Detect [ALERT_START] marker
├─ Parse JSON data
├─ Extract fields:
│  ├─ deviceID: "oMEfi01"
│  ├─ userName: "Juan"
│  ├─ latitude: 13.405967
│  ├─ longitude: 123.373144
│  └─ timestamp: "2024-05-04 14:30:25"
├─ Generate victim ID: "T-001"
├─ Insert into database
└─ Emit Socket.io events

STEP 4: Frontend React App
├─ Receive 'emergency:alert' event
├─ Update alerts array
├─ Re-render components
├─ Display AlertCard with:
│  ├─ Priority badge (if applicable)
│  ├─ Location on map
│  ├─ "Time ago" indicator
│  └─ Status badge (Active)
└─ Send notification to user

STEP 5: User Action
├─ Click "View Details" button
├─ Open AlertDetailModal
├─ See full incident information
├─ Update status to "Responding"
├─ Assign responding unit
└─ Save changes (API call to PUT /victims/:id)
```

---

## Setup Instructions

### Prerequisites
```bash
npm install serialport
```

### Configuration

#### 1. Identify Arduino Serial Port
On the backend, list available ports:
```bash
curl http://localhost:3000/serial/ports
```

#### 2. Start Backend Server
```bash
npm run dev  # or your dev script
```

#### 3. Connect to Arduino Receiver
```bash
curl -X POST http://localhost:3000/serial/connect \
  -H "Content-Type: application/json" \
  -d '{"port": "COM3", "baudRate": 9600}'
```

#### 4. Monitor Serial Output
The backend logs will show:
```
🔌 Serial connection opened on COM3
[SERIAL] Alert packet incoming...
📍 [ALERT #1] Processing...
   Device: oMEfi01
   User: Juan
   Location: 13.4060, 123.3731
✅ Victim record created: T-001
```

#### 5. Frontend Auto-connects
The React app automatically connects to Socket.io and starts receiving live alerts.

---

## Error Handling

### Common Issues

**Issue: "Port already in use"**
- Solution: Close other applications using the port, or try a different port

**Issue: "JSON parse error"**
- Check transmitter output format
- Verify Arduino sketches are updated
- Check serial port baud rate (should be 9600)

**Issue: "Missing required fields"**
- Ensure transmitter sends complete JSON
- Check for GPS lock before transmitting

**Issue: "No serial connection"**
- Verify Arduino receiver is connected and powered
- Check port name (COM3, COM4, /dev/ttyUSB0, etc.)
- Ensure drivers are installed for Arduino board

---

## Testing

### Manual Testing Flow

**1. Transmitter Simulation**
Create a JSON file and send via serial:
```bash
echo '{"packet":{"deviceID":"test01","userName":"Test User","packetID":1,"timestamp":"2024-05-04 14:30:25","latitude":13.405967,"longitude":123.373144,"status":"Active","signalQuality":"Testing"}}' > /dev/ttyUSB0
```

**2. API Testing**
```bash
# Get ports
curl http://localhost:3000/serial/ports

# Check status
curl http://localhost:3000/serial/status

# Connect
curl -X POST http://localhost:3000/serial/connect

# Check victims
curl http://localhost:3000/victims
```

**3. Socket.io Testing**
Use a WebSocket client to connect to `http://localhost:3000` and listen for events.

---

## Performance Considerations

1. **Serial Baud Rate**: Higher rates (115200) increase throughput but may cause connection issues
2. **Database Indexing**: Index victim ID and timestamp for faster queries
3. **Socket.io Scaling**: Consider namespaces for different alert types
4. **Payload Size**: Current JSON is ~160 bytes; optimize if needed

---

## Future Enhancements

1. **Bi-directional Communication**: Send commands back to transmitter
2. **Data Compression**: Use MessagePack for smaller payloads
3. **Error Correction**: Add CRC checksums for transmission reliability
4. **Multiple Receivers**: Support multiple Arduino receivers
5. **Data Logging**: Store raw packets for debugging and analysis
6. **Web Dashboard**: Visualize alert statistics and trends

---

## Files Modified/Created

```
sketch_may2Tx/sketch_may2Tx.ino          [UPDATED] - JSON transmission
sketch_may2Rx/sketch_may2Rx.ino          [UPDATED] - JSON parsing & forwarding
server/services/serialHandler.ts         [CREATED] - Serial connection manager
server/routes/serial.ts                  [CREATED] - Serial API endpoints
server/index.ts                          [UPDATED] - Added serial routes
DATA-FLOW.md                             [CREATED] - This documentation
```

---

**Version**: 1.0  
**Last Updated**: May 4, 2024  
**Author**: Emergency Response System  
**Status**: Production Ready ✅
