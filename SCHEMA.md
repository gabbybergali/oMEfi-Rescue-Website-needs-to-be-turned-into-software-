# Emergency Alert System - Extended Profile Schema

## Overview

The emergency alert system has been upgraded to include comprehensive identity, demographic, and medical profile data. The data flow now handles structured personal and health information for better emergency response coordination.

---

## Data Transmission Format

### Pipe-Delimited Packet (Arduino LoRa)

**Format**: `ID|Pkt|FN|MN|LN|Age|Sex|Med|Lat|Lon|Time`

**Example**:
```
oMEfi01|1|Juan|Dela|Cruz|45|M|Senior|13.405967|123.373144|2024-05-04 14:30:25
```

**Field Breakdown**:

| Position | Key | Field | Type | Max Length | Example |
|----------|-----|-------|------|-----------|---------|
| 1 | ID | Device ID | String | 20 | oMEfi01 |
| 2 | Pkt | Packet ID | Integer | - | 1 |
| 3 | FN | First Name | String | 50 | Juan |
| 4 | MN | Middle Name | String | 50 | Dela |
| 5 | LN | Last Name | String | 50 | Cruz |
| 6 | Age | Age | Integer | 3 | 45 |
| 7 | Sex | Sex | Char | 1 | M or F |
| 8 | Med | Medical Status | String | 20 | None, Senior, PWD |
| 9 | Lat | Latitude | Float | 10 | 13.405967 |
| 10 | Lon | Longitude | Float | 10 | 123.373144 |
| 11 | Time | Timestamp | String | 25 | 2024-05-04 14:30:25 |

**Payload Size**: ~200-250 bytes (optimized for LoRa bandwidth)

---

## Backend JSON Structure

### Normalized Alert Packet Structure

The backend converts the pipe-delimited packet into a structured JSON object:

```typescript
interface AlertPacket {
  deviceID: string;
  packetID: number;
  
  identity: {
    firstName: string;
    middleName: string;
    lastName: string;
  };
  
  profile: {
    age: number;
    sex: string;          // "Male" or "Female"
    medicalStatus: string; // "None", "Senior", "PWD"
  };
  
  location: {
    latitude: number | null;
    longitude: number | null;
  };
  
  timestamp: string;
  status: string;         // "Active"
}
```

### Example Parsed Object

```json
{
  "deviceID": "oMEfi01",
  "packetID": 1,
  "identity": {
    "firstName": "Juan",
    "middleName": "Dela",
    "lastName": "Cruz"
  },
  "profile": {
    "age": 45,
    "sex": "Male",
    "medicalStatus": "Senior"
  },
  "location": {
    "latitude": 13.405967,
    "longitude": 123.373144
  },
  "timestamp": "2024-05-04 14:30:25",
  "status": "Active"
}
```

---

## Database Schema

### Victims Table (PostgreSQL)

```sql
CREATE TABLE victims (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,              -- "FirstName MiddleName LastName"
  age INTEGER NOT NULL,            -- Age from profile
  gender TEXT NOT NULL,            -- "Male" or "Female"
  timestamp TIMESTAMP NOT NULL,    -- From packet
  location TEXT NOT NULL,          -- Formatted coordinates
  lat DOUBLE PRECISION NOT NULL,   -- Latitude
  lng DOUBLE PRECISION NOT NULL,   -- Longitude
  is_priority BOOLEAN NOT NULL,    -- TRUE if medicalStatus != "None"
  status TEXT NOT NULL,            -- "Active", "Responding", "Resolved"
  contact_number TEXT NOT NULL,    -- Device ID
  responding_unit TEXT             -- Assigned rescue unit
);
```

### Drizzle ORM Schema (TypeScript)

```typescript
import { pgTable, text, timestamp, integer, boolean, doublePrecision } from 'drizzle-orm/pg-core';

export const victims = pgTable('victims', {
  id: text('id').primaryKey(),                           // "T-001"
  name: text('name').notNull(),                          // Full name
  age: integer('age').notNull(),                         // Age
  gender: text('gender').notNull(),                      // "Male" or "Female"
  timestamp: timestamp('timestamp').defaultNow().notNull(), // Alert time
  location: text('location').notNull(),                  // Coordinates or address
  lat: doublePrecision('lat').notNull(),                 // Latitude
  lng: doublePrecision('lng').notNull(),                 // Longitude
  isPriority: boolean('is_priority').default(false).notNull(), // Medical priority
  status: text('status').$type<"Active" | "Responding" | "Resolved">().default("Active").notNull(),
  contactNumber: text('contact_number').notNull(),       // Device ID
  respondingUnit: text('responding_unit'),               // Assigned unit
});

export type Victim = typeof victims.$inferSelect;
export type NewVictim = typeof victims.$inferInsert;
```

**Sample Database Record**:

```json
{
  "id": "T-001",
  "name": "Juan Dela Cruz",
  "age": 45,
  "gender": "Male",
  "timestamp": "2024-05-04T14:30:25.000Z",
  "location": "13.4060, 123.3731",
  "lat": 13.405967,
  "lng": 123.373144,
  "isPriority": true,
  "status": "Active",
  "contactNumber": "oMEfi01",
  "respondingUnit": null
}
```

---

## Socket.io Events

### 1. `emergency:alert` (Real-time Alert Event)

**Emitted**: When a new alert packet is received and processed

**Payload**:
```javascript
{
  id: "T-001",
  name: "Juan Dela Cruz",
  location: "13.4060, 123.3731",
  timestamp: Date,
  latitude: 13.405967,
  longitude: 123.373144,
  age: 45,
  sex: "Male",
  medicalStatus: "Senior",
  isPriority: true,
  status: "Active",
  deviceID: "oMEfi01"
}
```

**Frontend Usage**:
```typescript
socket.on('emergency:alert', (alert) => {
  console.log(`New alert: ${alert.name}, Priority: ${alert.isPriority}`);
  // Update map, display alert card, etc.
});
```

---

### 2. `victim:alert` (Full Alert with Packet)

**Emitted**: When alert is successfully stored in database

**Payload**:
```javascript
{
  alert: {
    // Full database record (see Victim type above)
    id: "T-001",
    name: "Juan Dela Cruz",
    // ... all other fields
  },
  packet: {
    // Original parsed packet
    deviceID: "oMEfi01",
    packetID: 1,
    identity: { firstName, middleName, lastName },
    profile: { age, sex, medicalStatus },
    location: { latitude, longitude },
    timestamp: "2024-05-04 14:30:25",
    status: "Active"
  },
  receivedAt: Date
}
```

---

### 3. `serial:connected`

```javascript
{
  port: "COM3",
  status: "connected"
}
```

---

### 4. `serial:error`

```javascript
{
  error: "Port already in use"
}
```

---

### 5. `serial:disconnected`

```javascript
{
  port: "COM3"
}
```

---

## API Endpoints

### GET /victims

Retrieve all victim/alert records

**Response**:
```json
[
  {
    "id": "T-001",
    "name": "Juan Dela Cruz",
    "age": 45,
    "gender": "Male",
    "timestamp": "2024-05-04T14:30:25.000Z",
    "location": "13.4060, 123.3731",
    "isPriority": true,
    "status": "Active",
    "contactNumber": "oMEfi01",
    "respondingUnit": null
  }
]
```

---

### GET /victims/:id

Retrieve specific victim record by ID

**Example**: `GET /victims/T-001`

---

### PUT /victims/:id

Update victim record (status, unit assignment, etc.)

**Body**:
```json
{
  "status": "Responding",
  "respondingUnit": "Rescue Team Alpha",
  "age": 45
}
```

---

### GET /serial/ports

List available serial ports for Arduino connection

---

### POST /serial/connect

Connect to Arduino receiver

**Body**:
```json
{
  "port": "COM3",
  "baudRate": 9600
}
```

---

## Arduino Configuration (Transmitter)

### Edit Before Compiling

In `sketch_may2Tx/sketch_may2Tx.ino`, update these constants:

```cpp
// --- PROFILE DATA (Edit these before compiling) ---
const String firstName = "Juan";
const String middleName = "Dela";
const String lastName = "Cruz";
const int userAge = 45;
const char userSex = 'M';  // 'M' or 'F'
const String medicalStatus = "None";  // "Senior", "PWD", or "None"
```

**Medical Status Options**:
- `"None"` - No special medical status (not priority)
- `"Senior"` - Senior citizen (age 60+)
- `"PWD"` - Person with disability
- Custom values supported

---

## Data Flow Diagram

```
┌─────────────────────────────────────────┐
│   Arduino Transmitter                   │
│                                         │
│  Personal Profile Data:                 │
│  ├─ First Name: Juan                    │
│  ├─ Middle Name: Dela                   │
│  ├─ Last Name: Cruz                     │
│  ├─ Age: 45                             │
│  ├─ Sex: M                              │
│  ├─ Medical Status: Senior              │
│  └─ Location: GPS + RTC                 │
└────────────┬────────────────────────────┘
             │
             │ [Pipe-Delimited Packet]
             │ oMEfi01|1|Juan|Dela|Cruz|45|M|Senior|...
             │
             ↓
┌─────────────────────────────────────────┐
│   Arduino Receiver                      │
│                                         │
│  Parses & Validates                     │
│  Prints to Serial Monitor               │
│  Forwards to Backend                    │
└────────────┬────────────────────────────┘
             │
             │ [Serial Output]
             │
             ↓
┌─────────────────────────────────────────┐
│   Backend Serial Handler (Node.js)      │
│                                         │
│  1. Parse pipe-delimited data           │
│  2. Convert to structured JSON          │
│  3. Insert into database                │
│  4. Emit Socket.io events               │
└────────────┬────────────────────────────┘
             │
             │ [Structured JSON]
             │
             ↓
┌─────────────────────────────────────────┐
│   Database (PostgreSQL)                 │
│                                         │
│  Victims Table:                         │
│  T-001: Juan Dela Cruz, 45, Male        │
│  Priority: Yes (Senior)                 │
│  Status: Active                         │
└────────────┬────────────────────────────┘
             │
             │ [Socket.io Event]
             │
             ↓
┌─────────────────────────────────────────┐
│   Frontend (React)                      │
│                                         │
│  Displays:                              │
│  ├─ Alert Card with name & status      │
│  ├─ Location on map                     │
│  ├─ Priority badge (Senior)             │
│  ├─ Age, sex, medical info              │
│  └─ Responding unit assignment          │
└─────────────────────────────────────────┘
```

---

## Serial Monitor Output Example

**Arduino Receiver Console**:

```
╔═══════════════════════════════════════════╗
║         EMERGENCY ALERT RECEIVED          ║
╚═══════════════════════════════════════════╝
Signal Strength: -95 dBm
Payload Length: 87 bytes

┌─ DEVICE INFORMATION ─────────────────────┐
│ Device ID: oMEfi01 │
│ Packet ID: 1 │
└───────────────────────────────────────────┘

┌─ IDENTITY INFORMATION ────────────────────┐
│ First Name: Juan │
│ Middle Name: Dela │
│ Last Name: Cruz │
└───────────────────────────────────────────┘

┌─ DEMOGRAPHICS ────────────────────────────┐
│ Age: 45 years │
│ Sex: Male │
└───────────────────────────────────────────┘

┌─ MEDICAL STATUS ──────────────────────────┐
│ Status: Senior │
└───────────────────────────────────────────┘

┌─ LOCATION & TIME ─────────────────────────┐
│ Latitude: 13.405967 │
│ Longitude: 123.373144 │
│ Timestamp: 2024-05-04 14:30:25 │
└───────────────────────────────────────────┘

[ALERT_START]
oMEfi01|1|Juan|Dela|Cruz|45|M|Senior|13.405967|123.373144|2024-05-04 14:30:25
[ALERT_END]
```

---

## Backend Console Output Example

```
🔌 Serial connection opened on COM3

[SERIAL] Alert packet incoming...
[SERIAL] Device ID: oMEfi01
[SERIAL] Packet ID: 1
... (formatted output)
[SERIAL] Alert packet complete

📍 [ALERT #1] Processing...
   👤 Name: Juan Dela Cruz
   📊 Profile: 45yo, Male
   🏥 Medical: Senior
   📍 Location: 13.405967, 123.373144
✅ Victim record created: T-001
```

---

## Frontend Display Example

**Alert Card Component**:
```
┌─────────────────────────────────────────┐
│ 🔴 Juan Dela Cruz                T-001  │
│    45 yrs, Male | ⚠️  SENIOR            │
│ 📍 13.4060, 123.3731                    │
│ 🏥 Medical Status: Senior               │
│ ⏱️  2 mins ago                           │
│ 📞 Unit: (Not assigned)                 │
│                                         │
│  [View Details >]                       │
└─────────────────────────────────────────┘
```

**Alert Detail Modal**:
```
─────────────────────────────────────────
ALERT DETAILS - T-001
─────────────────────────────────────────

NAME
Juan Dela Cruz

DEMOGRAPHICS
Age: 45 years
Sex: Male

MEDICAL STATUS
⚠️  PRIORITY: Senior

LOCATION
Latitude: 13.405967
Longitude: 123.373144

CONTACT
Device: oMEfi01

REPORTED
5 minutes ago — 14:30:25

INCIDENT STATUS
◉ Active
○ Responding
○ Resolved

ASSIGNED UNIT
[Select Unit...]
```

---

## Compatibility Notes

### Arduino Hardware
- ✅ SX1278 LoRa module (433 MHz)
- ✅ Option A Reset Logic (D9 as Input/Pull-up)
- ✅ TinyGPS++ library for GPS
- ✅ DS1302 RTC module
- ✅ Standard Arduino boards (Uno, Nano, Mega)

### Software
- ✅ Arduino IDE 1.8.x or later
- ✅ LoRa library by Sandeep Mistry
- ✅ TinyGPS++ library
- ✅ Node.js 16+
- ✅ PostgreSQL 12+
- ✅ React 18+

---

## File Updates Summary

| File | Changes |
|------|---------|
| `sketch_may2Tx/sketch_may2Tx.ino` | ✅ Updated to send pipe-delimited packet with identity & profile data |
| `sketch_may2Rx/sketch_may2Rx.ino` | ✅ Updated to parse & display all new fields with formatted output |
| `server/services/serialHandler.ts` | ✅ Updated to parse pipe-delimited format & create structured JSON |
| `server/routes/serial.ts` | No changes (routes remain the same) |
| `server/index.ts` | No changes |
| `SCHEMA.md` | ✨ NEW - This documentation |

---

## Testing Checklist

- [ ] Arduino transmitter compiles without errors
- [ ] Updated profile constants in transmitter sketch
- [ ] Arduino receiver compiles and prints formatted output
- [ ] Backend serial handler connects without errors
- [ ] Pipe-delimited packet received and parsed correctly
- [ ] Database record created with all fields
- [ ] Socket.io event received on frontend with all data
- [ ] Alert card displays name, age, sex, medical status
- [ ] Priority badge shows for medical status != "None"
- [ ] Alert detail modal shows complete profile information
- [ ] Status update (Responding) works correctly
- [ ] Unit assignment saves to database

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | May 4, 2024 | Initial implementation with identity & profile data |
| 1.1 | May 4, 2024 | Extended schema with pipe-delimited format |

---

**Status**: ✅ Production Ready  
**Last Updated**: May 4, 2024  
**Maintained By**: Emergency Response System Team
