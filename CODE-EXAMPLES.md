# Extended Profile Data - Code Examples

## Complete Code Reference for Master Upgrade

---

## 1. Arduino Transmitter (`sketch_may2Tx.ino`)

### Configuration Section

```cpp
// --- PIN DEFINITIONS ---
#define LORA_NSS  10
#define LORA_RST  9    
#define LORA_DIO0 2
#define GPS_RX    4    
#define GPS_TX    3    
#define RTC_IO    7    // DAT
#define RTC_SCLK  6    // CLK
#define RTC_CE    8    // RST
#define BTN_PIN   A1   
#define LED_PIN   A0   

// --- OBJECTS ---
ThreeWire myWire(RTC_IO, RTC_SCLK, RTC_CE);
RtcDS1302<ThreeWire> Rtc(myWire);
SoftwareSerial gpsSerial(GPS_RX, GPS_TX);
TinyGPSPlus gps;

// --- USER DATA ---
const String deviceID = "oMEfi01";

// --- PROFILE DATA (Edit these before compiling) ---
const String firstName = "Juan";
const String middleName = "Dela";
const String lastName = "Cruz";
const int userAge = 45;
const char userSex = 'M';  // 'M' or 'F'
const String medicalStatus = "None";  // "Senior", "PWD", or "None"

unsigned int packetID = 0;
```

### Send Alert Function

```cpp
void sendAlert() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println(F("\n========== ALERT TRANSMISSION =========="));

  // Refresh GPS for 1 second
  unsigned long waitTime = millis();
  while (millis() - waitTime < 1000) {
    while (gpsSerial.available() > 0) gps.encode(gpsSerial.read());
  }

  packetID++;
  RtcDateTime now = Rtc.GetDateTime();

  // Format timestamp
  char timeBuffer[25];
  snprintf_P(timeBuffer, sizeof(timeBuffer), PSTR("%04u-%02u-%02u %02u:%02u:%02u"),
             now.Year(), now.Month(), now.Day(), now.Hour(), now.Minute(), now.Second());

  // --- BUILD PIPE-DELIMITED PACKET (Compact format for LoRa) ---
  // Format: ID|Pkt|FN|MN|LN|Age|Sex|Med|Lat|Lon|Time
  
  String packetData = "";
  
  // Device & Packet Info
  packetData += deviceID;
  packetData += "|";
  packetData += String(packetID);
  packetData += "|";
  
  // Identity Information
  packetData += firstName;
  packetData += "|";
  packetData += middleName;
  packetData += "|";
  packetData += lastName;
  packetData += "|";
  
  // Demographics
  packetData += String(userAge);
  packetData += "|";
  packetData += String(userSex);
  packetData += "|";
  
  // Medical Status
  packetData += medicalStatus;
  packetData += "|";
  
  // Location & Time
  if (gps.location.isValid()) {
    packetData += gps.location.lat(), 6;
    packetData += "|";
    packetData += gps.location.lng(), 6;
  } else {
    packetData += "NoFix";
    packetData += "|";
    packetData += "NoFix";
  }
  packetData += "|";
  packetData += String(timeBuffer);

  // DATA SUMMARY - Display what we're transmitting
  Serial.println(F("--- IDENTITY ---"));
  Serial.print(F("  Name: ")); Serial.print(firstName); Serial.print(F(" ")); Serial.print(middleName); Serial.print(F(" ")); Serial.println(lastName);
  Serial.print(F("  Age: ")); Serial.print(userAge); Serial.print(F(", Sex: ")); Serial.println(userSex);
  Serial.print(F("  Medical Status: ")); Serial.println(medicalStatus);
  
  Serial.println(F("--- LOCATION ---"));
  Serial.print(F("  Device: ")); Serial.println(deviceID);
  Serial.print(F("  Packet ID: ")); Serial.println(packetID);
  
  if (gps.location.isValid()) {
    Serial.print(F("  Latitude: ")); Serial.println(gps.location.lat(), 6);
    Serial.print(F("  Longitude: ")); Serial.println(gps.location.lng(), 6);
  } else {
    Serial.println(F("  GPS: SEARCHING FOR LOCK..."));
  }
  
  Serial.print(F("  Time: ")); Serial.println(timeBuffer);
  Serial.print(F("  Payload Size: ")); Serial.print(packetData.length()); Serial.println(F(" bytes"));

  // --- TRANSMIT via LoRa ---
  if (LoRa.beginPacket()) {
    LoRa.print(packetData);
    
    if (LoRa.endPacket()) {
      Serial.println(F("\n✅ LoRa Transmission SUCCESS!"));
      Serial.print(F("📡 Packet Data: "));
      Serial.println(packetData);
      
      // LED blink pattern for success
      for(int i=0; i<3; i++){
        digitalWrite(LED_PIN, LOW);
        delay(100);
        digitalWrite(LED_PIN, HIGH);
        delay(100);
      }
    } else {
      Serial.println(F("\n❌ LoRa Transmission FAILED!"));
    }
  } else {
    Serial.println(F("\n❌ Failed to begin LoRa packet!"));
  }

  digitalWrite(LED_PIN, LOW);
  Serial.println(F("=========================================\n"));
}
```

---

## 2. Arduino Receiver (`sketch_may2Rx.ino`)

### Process Incoming Alert Function

```cpp
void processIncomingAlert(String data, int signalStrength) {
  Serial.println(F("\n╔═══════════════════════════════════════════╗"));
  Serial.println(F("║         EMERGENCY ALERT RECEIVED          ║"));
  Serial.println(F("╚═══════════════════════════════════════════╝"));
  
  Serial.print(F("Signal Strength: ")); Serial.print(signalStrength); Serial.println(F(" dBm"));
  Serial.print(F("Payload Length: ")); Serial.print(data.length()); Serial.println(F(" bytes"));
  Serial.println(F(""));

  // Parse pipe-delimited data
  // Format: ID|Pkt|FN|MN|LN|Age|Sex|Med|Lat|Lon|Time
  
  String fields[11];
  int fieldCount = 0;
  int startIdx = 0;
  int pipeIdx = 0;

  // Split by pipe character
  while ((pipeIdx = data.indexOf('|', startIdx)) != -1 && fieldCount < 11) {
    fields[fieldCount] = data.substring(startIdx, pipeIdx);
    fieldCount++;
    startIdx = pipeIdx + 1;
  }
  
  // Get the last field
  if (fieldCount < 11) {
    fields[fieldCount] = data.substring(startIdx);
    fieldCount++;
  }

  // Display parsed data with formatting
  Serial.println(F("┌─ DEVICE INFORMATION ─────────────────────┐"));
  if (fieldCount > 0) {
    Serial.print(F("│ Device ID: ")); Serial.print(fields[0]); Serial.println(F(" │"));
  }
  if (fieldCount > 1) {
    Serial.print(F("│ Packet ID: ")); Serial.print(fields[1]); Serial.println(F(" │"));
  }
  Serial.println(F("└───────────────────────────────────────────┘"));

  Serial.println(F("┌─ IDENTITY INFORMATION ────────────────────┐"));
  if (fieldCount > 2) {
    Serial.print(F("│ First Name: ")); Serial.print(fields[2]); Serial.println(F(" │"));
  }
  if (fieldCount > 3) {
    Serial.print(F("│ Middle Name: ")); Serial.print(fields[3]); Serial.println(F(" │"));
  }
  if (fieldCount > 4) {
    Serial.print(F("│ Last Name: ")); Serial.print(fields[4]); Serial.println(F(" │"));
  }
  Serial.println(F("└───────────────────────────────────────────┘"));

  Serial.println(F("┌─ DEMOGRAPHICS ────────────────────────────┐"));
  if (fieldCount > 5) {
    Serial.print(F("│ Age: ")); Serial.print(fields[5]); Serial.println(F(" years │"));
  }
  if (fieldCount > 6) {
    Serial.print(F("│ Sex: ")); 
    if (fields[6] == "M") Serial.println(F("Male │"));
    else if (fields[6] == "F") Serial.println(F("Female │"));
    else Serial.print(fields[6]); Serial.println(F(" │"));
  }
  Serial.println(F("└───────────────────────────────────────────┘"));

  Serial.println(F("┌─ MEDICAL STATUS ──────────────────────────┐"));
  if (fieldCount > 7) {
    Serial.print(F("│ Status: ")); Serial.print(fields[7]); Serial.println(F(" │"));
  }
  Serial.println(F("└───────────────────────────────────────────┘"));

  Serial.println(F("┌─ LOCATION & TIME ─────────────────────────┐"));
  if (fieldCount > 8) {
    Serial.print(F("│ Latitude: ")); Serial.print(fields[8]); Serial.println(F(" │"));
  }
  if (fieldCount > 9) {
    Serial.print(F("│ Longitude: ")); Serial.print(fields[9]); Serial.println(F(" │"));
  }
  if (fieldCount > 10) {
    Serial.print(F("│ Timestamp: ")); Serial.print(fields[10]); Serial.println(F(" │"));
  }
  Serial.println(F("└───────────────────────────────────────────┘"));

  // Forward to backend for database processing
  Serial.println(F("[ALERT_START]"));
  Serial.println(data);
  Serial.println(F("[ALERT_END]"));
  
  Serial.println(F(""));
}
```

---

## 3. Backend Serial Handler (`server/services/serialHandler.ts`)

### Type Definitions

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
    sex: string;
    medicalStatus: string;
  };
  location: {
    latitude: number | null;
    longitude: number | null;
  };
  timestamp: string;
  status: string;
}
```

### Parse Function

```typescript
private parsePipeDelimitedPacket(data: string): AlertPacket | null {
  const fields = data.split('|');
  
  if (fields.length < 11) {
    console.error(`[PARSE] Expected 11 fields, got ${fields.length}`);
    return null;
  }

  try {
    return {
      deviceID: fields[0],
      packetID: parseInt(fields[1], 10),
      identity: {
        firstName: fields[2],
        middleName: fields[3],
        lastName: fields[4],
      },
      profile: {
        age: parseInt(fields[5], 10),
        sex: fields[6] === 'M' ? 'Male' : fields[6] === 'F' ? 'Female' : fields[6],
        medicalStatus: fields[7],
      },
      location: {
        latitude: fields[8] === 'NoFix' ? null : parseFloat(fields[8]),
        longitude: fields[9] === 'NoFix' ? null : parseFloat(fields[9]),
      },
      timestamp: fields[10],
      status: 'Active',
    };
  } catch (error) {
    console.error('[PARSE] Failed to parse packet:', error);
    return null;
  }
}
```

### Process Alert Function

```typescript
private async processAlert(alertPacket: AlertPacket): Promise<void> {
  try {
    this.alertCounter++;
    const fullName = `${alertPacket.identity.firstName} ${alertPacket.identity.middleName} ${alertPacket.identity.lastName}`.trim();
    const isPriority = alertPacket.profile.medicalStatus !== 'None';

    console.log(`\n📍 [ALERT #${this.alertCounter}] Processing...`);
    console.log(`   👤 Name: ${fullName}`);
    console.log(`   📊 Profile: ${alertPacket.profile.age}yo, ${alertPacket.profile.sex}`);
    console.log(`   🏥 Medical: ${alertPacket.profile.medicalStatus}`);
    console.log(`   📍 Location: ${alertPacket.location.latitude}, ${alertPacket.location.longitude}`);

    // Generate unique ID
    const victimId = `T-${String(this.alertCounter).padStart(3, '0')}`;

    // Build location string
    let location = fullName;
    if (alertPacket.location.latitude && alertPacket.location.longitude) {
      location = `${alertPacket.location.latitude.toFixed(4)}, ${alertPacket.location.longitude.toFixed(4)}`;
    }

    // Parse timestamp
    const timestamp = new Date(alertPacket.timestamp);

    // Create database record
    const newVictim = await db
      .insert(victims)
      .values({
        id: victimId,
        name: fullName,
        age: alertPacket.profile.age,
        gender: alertPacket.profile.sex,
        timestamp: timestamp,
        location: location,
        lat: alertPacket.location.latitude || 0,
        lng: alertPacket.location.longitude || 0,
        isPriority: isPriority,
        status: 'Active' as const,
        contactNumber: alertPacket.deviceID,
        respondingUnit: undefined,
      })
      .returning();

    console.log(`✅ Victim record created: ${victimId}`);

    // Emit Socket.io events
    if (this.io) {
      this.io.emit('emergency:alert', {
        id: victimId,
        name: fullName,
        location: location,
        timestamp: timestamp,
        latitude: alertPacket.location.latitude,
        longitude: alertPacket.location.longitude,
        age: alertPacket.profile.age,
        sex: alertPacket.profile.sex,
        medicalStatus: alertPacket.profile.medicalStatus,
        isPriority: isPriority,
        status: 'Active',
        deviceID: alertPacket.deviceID,
      });
    }

    // Full alert with all details
    if (this.io) {
      this.io.emit('victim:alert', {
        alert: newVictim[0],
        packet: alertPacket,
        receivedAt: new Date(),
      });
    }
  } catch (error) {
    console.error('❌ Failed to process alert:', error);
  }
}
```

---

## 4. Frontend Socket.io Integration (React)

### React Hook for Receiving Alerts

```typescript
import { useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';

export function useEmergencyAlerts() {
  const [alerts, setAlerts] = useState([]);
  const [isConnected, setIsConnected] = useState(false);
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    // Connect to backend
    const newSocket = io('http://localhost:3000');
    setSocket(newSocket);

    // Connection events
    newSocket.on('connect', () => {
      console.log('✅ Connected to backend');
      setIsConnected(true);
    });

    newSocket.on('disconnect', () => {
      console.log('❌ Disconnected from backend');
      setIsConnected(false);
    });

    // Serial events
    newSocket.on('serial:connected', (data) => {
      console.log(`Serial connected to ${data.port}`);
    });

    newSocket.on('serial:error', (data) => {
      console.error(`Serial error: ${data.error}`);
    });

    // Alert events
    newSocket.on('emergency:alert', (alert) => {
      console.log('📍 New emergency alert:', alert);
      setAlerts(prev => [alert, ...prev]);

      // Show notification
      if (Notification.permission === 'granted') {
        new Notification(`Emergency Alert: ${alert.name}`, {
          body: `${alert.age}yo, ${alert.sex} - ${alert.medicalStatus || 'Standard'}`,
          tag: alert.id,
        });
      }
    });

    return () => newSocket.disconnect();
  }, []);

  return { alerts, isConnected, socket };
}
```

### Usage in Component

```typescript
import { useEmergencyAlerts } from './hooks/useEmergencyAlerts';

export function EmergencyDashboard() {
  const { alerts, isConnected } = useEmergencyAlerts();

  return (
    <div className="dashboard">
      <header>
        <h1>Emergency Response System</h1>
        <p>Status: {isConnected ? '🟢 Connected' : '🔴 Disconnected'}</p>
      </header>

      <main>
        {alerts.length === 0 ? (
          <p>No active emergencies</p>
        ) : (
          <div className="alerts-list">
            {alerts.map(alert => (
              <AlertCard key={alert.id} alert={alert} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
```

### Enhanced Alert Card Component

```typescript
interface AlertCardProps {
  alert: {
    id: string;
    name: string;
    age: number;
    sex: string;
    medicalStatus: string;
    location: string;
    timestamp: Date;
    isPriority: boolean;
    status: string;
  };
}

export function AlertCard({ alert }: AlertCardProps) {
  return (
    <div className={`alert-card ${alert.isPriority ? 'priority' : ''}`}>
      {/* Header */}
      <div className="alert-header">
        <h2>{alert.name}</h2>
        <span className="alert-id">{alert.id}</span>
      </div>

      {/* Demographics */}
      <div className="demographics">
        <span className="age">{alert.age} years</span>
        <span className="sex">{alert.sex}</span>
        {alert.medicalStatus !== 'None' && (
          <span className={`medical-badge medical-${alert.medicalStatus.toLowerCase()}`}>
            {alert.medicalStatus}
          </span>
        )}
      </div>

      {/* Location */}
      <div className="location">
        <span className="icon">📍</span>
        <span className="coordinates">{alert.location}</span>
      </div>

      {/* Status */}
      <div className="status">
        <span className={`status-badge status-${alert.status.toLowerCase()}`}>
          {alert.status}
        </span>
      </div>

      {/* Actions */}
      <div className="actions">
        <button className="btn-details">View Details</button>
        <button className="btn-respond">Respond</button>
      </div>
    </div>
  );
}
```

---

## 5. Comparison: Old vs New Format

### Old Packet Format (Basic)
```
oMEfi01|1|Juan|13.405967|123.373144|2024-05-04 14:30:25
Fields: 6
Size: ~60 bytes
Data: Device, Name, GPS, Time
```

### New Packet Format (Extended)
```
oMEfi01|1|Juan|Dela|Cruz|45|M|Senior|13.405967|123.373144|2024-05-04 14:30:25
Fields: 11
Size: ~87 bytes
Data: Device, Name (3 parts), Demographics (2 parts), Medical, GPS, Time
```

### Old JSON Structure (Database)
```json
{
  "id": "T-001",
  "name": "Juan",
  "age": 0,
  "gender": "Unknown",
  "location": "13.4060, 123.3731",
  "isPriority": false,
  "status": "Active"
}
```

### New JSON Structure (Database)
```json
{
  "id": "T-001",
  "name": "Juan Dela Cruz",
  "age": 45,
  "gender": "Male",
  "location": "13.4060, 123.3731",
  "isPriority": true,
  "status": "Active"
}
```

---

## 6. Testing Examples

### Test Case 1: Senior Citizen Alert
```typescript
// Input packet
"oMEfi01|1|Maria|Santos|Reyes|72|F|Senior|13.405967|123.373144|2024-05-04 14:45:30"

// Expected output
{
  id: "T-001",
  name: "Maria Santos Reyes",
  age: 72,
  gender: "Female",
  isPriority: true,
  medicalStatus: "Senior",
  status: "Active"
}

// Frontend display
✓ Shows "SENIOR" badge in red
✓ Highlights with priority styling
✓ Notifies responders of medical priority
```

### Test Case 2: PWD Alert
```typescript
// Input packet
"oMEfi01|2|Jose|Miguel|Flores|35|M|PWD|13.405967|123.373144|2024-05-04 14:50:15"

// Expected output
{
  id: "T-002",
  name: "Jose Miguel Flores",
  age: 35,
  gender: "Male",
  isPriority: true,
  medicalStatus: "PWD",
  status: "Active"
}

// Frontend display
✓ Shows "PWD" badge in orange
✓ Different response protocol
✓ Special handling for accessibility needs
```

### Test Case 3: Regular Alert
```typescript
// Input packet
"oMEfi01|3|Anna|Rose|Garcia|28|F|None|13.405967|123.373144|2024-05-04 15:00:00"

// Expected output
{
  id: "T-003",
  name: "Anna Rose Garcia",
  age: 28,
  gender: "Female",
  isPriority: false,
  medicalStatus: "None",
  status: "Active"
}

// Frontend display
✓ No priority badge
✓ Standard response protocol
✓ Normal alert styling
```

---

## 7. Validation Functions

### Backend Validation

```typescript
function validateAlertPacket(fields: string[]): boolean {
  // Check field count
  if (fields.length !== 11) {
    console.error(`Invalid field count: ${fields.length}`);
    return false;
  }

  // Validate deviceID (non-empty)
  if (!fields[0]) return false;

  // Validate packetID (numeric)
  if (isNaN(parseInt(fields[1]))) return false;

  // Validate firstName, middleName, lastName (non-empty)
  if (!fields[2] || !fields[3] || !fields[4]) return false;

  // Validate age (numeric, 1-150)
  const age = parseInt(fields[5]);
  if (isNaN(age) || age < 1 || age > 150) return false;

  // Validate sex (M or F)
  if (fields[6] !== 'M' && fields[6] !== 'F') return false;

  // Validate medical status
  const validStatuses = ['None', 'Senior', 'PWD'];
  if (!validStatuses.includes(fields[7])) {
    console.warn(`Unknown medical status: ${fields[7]}`);
  }

  // Validate coordinates (numeric or NoFix)
  if (fields[8] !== 'NoFix' && isNaN(parseFloat(fields[8]))) return false;
  if (fields[9] !== 'NoFix' && isNaN(parseFloat(fields[9]))) return false;

  // Validate timestamp format
  if (!fields[10].match(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)) return false;

  return true;
}
```

---

**Version**: 2.0 Complete Code Reference  
**Last Updated**: May 4, 2024  
**Status**: ✅ Ready for Production
