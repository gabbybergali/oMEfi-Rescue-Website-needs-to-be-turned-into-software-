import { SerialPort } from 'serialport';
import { ReadlineParser } from '@serialport/parser-readline';
import { db } from '../db';
import { victims, victimHistory } from '../db/schema';
import { eq, sql } from 'drizzle-orm';
import { Server } from 'socket.io';
import { OfflineGeocoder } from './offlineGeocoder';

/**
 * NEW STRICTLY ORDERED SHORTHAND CHRONOLOGICAL FORMAT
 * Format: ID|FN|MN|LN|Age|Sex|Med|Lat|Lon|Time
 * Example: T-001|Juan|Dela|Cruz|45|M|Senior|13.405967|123.373144|2024-05-04T14:30:25Z
 * 
 * Field Order (Index):
 * 0: ID (Device ID)
 * 1: FN (First Name)
 * 2: MN (Middle Name)
 * 3: LN (Last Name)
 * 4: Age (Integer)
 * 5: Sex (M/F)
 * 6: Med (Senior, PWD, or None)
 * 7: Lat (Latitude)
 * 8: Lon (Longitude)
 * 9: Time (Timestamp)
 */
interface AlertPacket {
  deviceID: string;
  firstName: string;
  middleName: string;
  lastName: string;
  age: number;
  sex: string;
  medicalStatus: string;
  latitude: number;
  longitude: number;
  timestamp: string;
}

export class SerialHandler {
  public port: SerialPort | null = null;
  private parser: ReadlineParser | null = null;
  private io: Server | null = null;
  private alertCounter: number = 0;
  public isConnected: boolean = false;
  private inAlertBlock: boolean = false;
  private humanBuffer: Partial<AlertPacket> = {};
  private lastHumanPacketTime: number = 0;

  constructor(io: Server) {
    this.io = io;
  }

  /**
   * Initialize and open the serial connection to Arduino receiver
   * @param portName - Serial port name (e.g., '/dev/ttyUSB0' on Linux, 'COM3' on Windows)
   * @param baudRate - Baud rate (default 9600)
   */
  async initialize(portName: string = 'COM3', baudRate: number = 9600): Promise<void> {
    try {
      this.port = new SerialPort({
        path: portName,
        baudRate: baudRate,
        autoOpen: false,
      });

      this.parser = this.port.pipe(new ReadlineParser({ delimiter: '\n' }));

      this.port.on('open', () => {
        console.log(`🔌 Serial connection opened on ${portName}`);
        this.isConnected = true;
        if (this.io) {
          this.io.emit('serial:connected', { port: portName, status: 'connected' });
        }
      });

      this.port.on('close', () => {
        console.log(`🔌 Serial connection closed on ${portName}`);
        this.isConnected = false;
        if (this.io) this.io.emit('serial:disconnected', { port: portName });
        this.attemptAutoReconnect(portName, baudRate);
      });

      this.port.on('error', (err) => {
        console.error(`❌ Serial error on ${portName}:`, err.message);
        this.isConnected = false;
        if (this.io) this.io.emit('serial:error', { error: err.message });
      });

      this.parser.on('data', (line: string) => this.handleSerialData(line));

      await this.port.open();
    } catch (error: any) {
      console.error(`❌ Failed to open serial port ${portName}:`, error.message);
      this.attemptAutoReconnect(portName, baudRate);
    }
  }

  private attemptAutoReconnect(portName: string, baudRate: number) {
    if (!this.isConnected) {
      console.log(`🔄 Attempting to reconnect to ${portName} in 5 seconds...`);
      setTimeout(() => {
        this.initialize(portName, baudRate).catch(() => {});
      }, 5000);
    }
  }

  /**
   * Handle incoming serial data from Arduino
   */
  private async handleSerialData(line: string): Promise<void> {
    const rawLine = line; // Keep raw for debugging
    line = line.trim(); // Remove any \r or whitespace
    if (!line) return;
    
    // RAW LOGGING for total visibility
    if (line.includes('|') || line.startsWith('[')) {
      console.log(`\n📡 SIGNAL DETECTED: ${line}`);
    } else {
      console.log(`[SERIAL IN] > ${line}`);
    }

    // NEW: Auto-detect JSON format (for future-proofing)
    if (line.startsWith('{') && line.endsWith('}')) {
      try {
        const jsonData = JSON.parse(line);
        console.log('[SERIAL] Valid JSON packet identified');
        await this.processAlert(jsonData);
        return;
      } catch (e) {
        console.warn('[SERIAL] Line looks like JSON but failed to parse');
      }
    }

    // RAW LOGGING: See everything that comes from the Arduino
    console.log(`[RAW SERIAL] -> ${line}`);

    // Check for alert markers (using .includes for better resilience)
    if (line.includes('[ALERT_START]')) {
      console.log('🔔 [SERIAL] Alert block OPENED');
      this.inAlertBlock = true;
      return;
    }
 
    if (line.includes('[ALERT_END]')) {
      console.log('🔕 [SERIAL] Alert block CLOSED');
      this.inAlertBlock = false;
      return;
    }
 
    // NEW: Smart Auto-Detection for Human-Readable Format (ID:, NAME:, etc.)
    if (line.includes(':') && !line.includes('|')) {
      this.handleHumanLine(line);
      return;
    }

    // Parse pipe-delimited packet data
    if ((this.inAlertBlock || line.includes('|'))) {
      try {
        const fields = line.split('|');
        // Ignore the [LINK] diagnostic line which only has 2 fields
        if (fields.length < 5 && line.includes('|')) {
          return; 
        }

        const alertPacket = this.parseFlexiblePacket(line);
        if (alertPacket) {
          console.log(`🚀 [PARSED] Machine-Format Alert for: ${alertPacket.firstName} ${alertPacket.lastName}`);
          await this.processAlert(alertPacket);
        }
      } catch (error) {
        console.error('💥 [CRASH] Parser error:', error instanceof Error ? error.message : String(error));
      }
    }

    // Log summary lines from receiver
    if (line.startsWith('[') || line.startsWith('┌') || line.startsWith('│') || line.startsWith('┘') || line.startsWith('╚') || line.startsWith('╔')) {
      console.log('[SERIAL]', line);
    }
  }

  private async handleHumanLine(line: string): Promise<void> {
    const [key, ...valParts] = line.split(':');
    if (valParts.length === 0) return;
    
    const val = valParts.join(':').trim();
    const cleanKey = key.trim().toUpperCase();

    // Reset buffer if it's been more than 5 seconds (new packet)
    const now = Date.now();
    if (now - this.lastHumanPacketTime > 5000) {
      this.humanBuffer = {};
    }
    this.lastHumanPacketTime = now;

    if (cleanKey === 'ID') this.humanBuffer.deviceID = val;
    if (cleanKey === 'NAME') {
      const names = val.split(' ');
      this.humanBuffer.firstName = names[0] || 'Unknown';
      this.humanBuffer.lastName = names[names.length - 1] || 'User';
      this.humanBuffer.middleName = names.length > 2 ? names.slice(1, -1).join(' ') : '';
    }
    if (cleanKey === 'PROFILE') {
      this.humanBuffer.age = parseInt(val) || 0;
      this.humanBuffer.sex = val.includes('(M)') ? 'M' : val.includes('(F)') ? 'F' : 'U';
    }
    if (cleanKey === 'MEDICAL') this.humanBuffer.medicalStatus = val;
    if (cleanKey === 'LAT') this.humanBuffer.latitude = parseFloat(val) || 0;
    if (cleanKey === 'LON') this.humanBuffer.longitude = parseFloat(val) || 0;
    if (cleanKey === 'TIME') this.humanBuffer.timestamp = val;

    // Check if we have the absolute essentials to save a record
    if (this.humanBuffer.deviceID && this.humanBuffer.firstName && this.humanBuffer.latitude && this.humanBuffer.longitude) {
      console.log(`💡 [SMART] Assembled Alert for: ${this.humanBuffer.firstName} ${this.humanBuffer.lastName}`);
      
      const completePacket: AlertPacket = {
        deviceID: this.humanBuffer.deviceID,
        firstName: this.humanBuffer.firstName,
        middleName: this.humanBuffer.middleName || '',
        lastName: this.humanBuffer.lastName || 'User',
        age: this.humanBuffer.age || 0,
        sex: this.humanBuffer.sex || 'U',
        medicalStatus: this.humanBuffer.medicalStatus || 'None',
        latitude: Number(this.humanBuffer.latitude),
        longitude: Number(this.humanBuffer.longitude),
        timestamp: this.humanBuffer.timestamp || new Date().toISOString()
      };
      
      await this.processAlert(completePacket);
      this.humanBuffer = {}; // Clear to prevent double-saving
    }
  }

  /**
   * Parse packet with relaxed constraints: ID|FN|MN|LN|Age|Sex|Med|Lat|Lon|Time
   * If fields are missing, use safe defaults instead of failing.
   */
  private parseFlexiblePacket(data: string): AlertPacket | null {
    const fields = data.split('|');
    
    // STRICT PROTOCOL ENFORCEMENT:
    // A valid oMEfi packet uses pipe delimiters (e.g. T-001|Juan|...).
    // If there are less than 5 fields, it is absolutely not a valid payload.
    // This prevents the backend from accidentally parsing the Arduino's UI box-drawing lines.
    if (fields.length < 5) {
      return null;
    }

    try {
      // Map fields with VERY safe defaults to ensure database success
      const deviceID = fields[0]?.trim() || "Unknown-Device";
      const firstName = fields[1]?.trim() || "Unknown";
      const middleName = fields[2]?.trim() || "";
      const lastName = fields[3]?.trim() || "Unknown";
      const age = parseInt(fields[4], 10) || 0;
      
      let sex = fields[5]?.trim().toUpperCase().charAt(0) || 'U';
      if (sex !== 'M' && sex !== 'F') sex = 'U'; 
      
      const medicalStatus = fields[6]?.trim() || "None";
      const latitude = parseFloat(fields[7]) || 0;
      const longitude = parseFloat(fields[8]) || 0;
      const timestamp = fields[9]?.trim() || new Date().toISOString();

      return {
        deviceID,
        firstName,
        middleName,
        lastName,
        age,
        sex,
        medicalStatus,
        latitude,
        longitude,
        timestamp
      };
    } catch (e) {
      console.error('[PARSE] Critical field mapping error:', e);
      return null;
    }
  }

  // Cache to prevent duplicate packets (Hardware bouncing/Radio echoes)
  private lastProcessedPayload: string = "";
  private lastProcessedTime: number = 0;

  /**
   * Process parsed alert and store in database
   */
  private async processAlert(alertPacket: AlertPacket): Promise<void> {
    try {
      // DEDUPLICATION FIX: Prevent exact same signal from processing twice within 5 seconds
      // We strip the timestamp from the comparison because a bounced hardware signal might have a timestamp 1 second later
      const { timestamp: _hardwareTimestamp, ...payloadWithoutTime } = alertPacket;
      const payloadString = JSON.stringify(payloadWithoutTime);
      const now = Date.now();
      
      if (this.lastProcessedPayload === payloadString && (now - this.lastProcessedTime) < 1000) {
        console.log(`🛡️ [DUPLICATE] Ignored identical signal for ${alertPacket.firstName} ${alertPacket.lastName} (Anti-Bounce active)`);
        return;
      }
      this.lastProcessedPayload = payloadString;
      this.lastProcessedTime = now;

      this.alertCounter++;
      const fullName = `${alertPacket.firstName} ${alertPacket.middleName} ${alertPacket.lastName}`.trim();

      console.log(`\n📍 [ALERT #${this.alertCounter}] Processing...`);
      console.log(`   Device ID: ${alertPacket.deviceID}`);
      console.log(`   👤 Name: ${fullName}`);
      console.log(`   📊 Profile: ${alertPacket.age}yo, ${alertPacket.sex}`);
      console.log(`   🏥 Medical: ${alertPacket.medicalStatus}`);
      console.log(`   📍 Location: ${alertPacket.latitude}, ${alertPacket.longitude}`);
      console.log(`   🕐 Time: ${alertPacket.timestamp}`);

      // 1. ALWAYS LOG TO HISTORY (The "Black Box" Log)
      const safeTimestamp = new Date();
      const offlineLocation = OfflineGeocoder.getNearestPlace(alertPacket.latitude, alertPacket.longitude);

      console.log(`📜 [HISTORY] Archiving packet for ${alertPacket.deviceID}...`);
      try {
        const newHistory = await db.insert(victimHistory).values({
          victimId: alertPacket.deviceID,
          latitude: Number(alertPacket.latitude),
          longitude: Number(alertPacket.longitude),
          address: offlineLocation,
          timestamp: safeTimestamp
        }).returning();
        
        console.log(`✅ [HISTORY] Archive successful.`);
        
        // Broadcast the real DB history record
        if (this.io) {
          this.io.emit('history:created', newHistory[0]);
          
          // NEW: Authoritative Signal Count Broadcast
          // Ask DB for the absolute total and send to all dashboards
          try {
            const countRes = await db.select({ count: sql<number>`count(*)` }).from(victimHistory);
            this.io.emit('signal:received', { totalCount: Number(countRes[0].count) });
          } catch (cErr) {
            console.error('❌ [COUNT] Failed to sync count:', cErr);
          }
        }
      } catch (histErr: any) {
        console.error(`❌ [HISTORY] Failed to archive: ${histErr.message}`);
      }

      // 2. TACTICAL UPSERT: Update the "Active" record for the dashboard
      console.log(`🔍 [UPSERT] Checking if Device ${alertPacket.deviceID} exists...`);
      const existingVictim = await db.select().from(victims).where(eq(victims.id, alertPacket.deviceID)).limit(1);
      
      let finalUid: number;

      if (existingVictim.length > 0) {
        const v = existingVictim[0];
        console.log(`🔄 [UPSERT] Match found (UID ${v.uid}). Updating Live State...`);
        
        try {
          await db.update(victims)
            .set({
              latitude: Number(alertPacket.latitude),
              longitude: Number(alertPacket.longitude),
              address: offlineLocation,
              timestamp: safeTimestamp,
              status: "Active"
            })
            .where(eq(victims.uid, v.uid));
          
          finalUid = v.uid;
          console.log(`✅ [UPDATE] ${fullName} updated successfully.`);
        } catch (updErr: any) {
          console.error(`❌ [UPDATE] Failed for UID ${v.uid}: ${updErr.message}`);
          return;
        }
      } else {
        // New Victim Entry
        console.log(`🆕 [NEW] No match for ${alertPacket.deviceID}. Creating new record...`);
        const payload = {
          id: alertPacket.deviceID || "UNKNOWN-DEVICE",
          firstName: alertPacket.firstName || "Unknown",
          middleName: alertPacket.middleName || "",
          lastName: alertPacket.lastName || "User",
          age: Number(alertPacket.age) || 0,
          sex: alertPacket.sex || "U",
          medicalStatus: alertPacket.medicalStatus || "None",
          latitude: Number(alertPacket.latitude) || 0,
          longitude: Number(alertPacket.longitude) || 0,
          address: offlineLocation,
          status: "Active",
          timestamp: safeTimestamp
        };

        try {
          const newVictim = await db.insert(victims).values(payload).returning();
          finalUid = newVictim[0].uid;
          console.log(`✅ [NEW] ${fullName} saved with UID ${finalUid}`);
        } catch (insErr: any) {
          console.error(`❌ [INSERT] Failed for ${alertPacket.deviceID}: ${insErr.message}`);
          console.error(`   HINT: This usually means the ID is already in the database but the search didn't find it.`);
          return;
        }
      }

      // 3. BACKGROUND GEOCODING (Optional high-res detail)
      this.runBackgroundGeocoding(finalUid, alertPacket.latitude, alertPacket.longitude);
      console.log(`✅ [SERIAL] Data pipeline complete for ${fullName}.`);
    } catch (error: any) {
      console.error('❌ CRITICAL HANDLER ERROR:', error.message);
    }
  }

  private async runBackgroundGeocoding(uid: number, lat: number, lon: number) {
    try {
      // 🛡️ ADDRESS LOCK CHECK: 
      // Fetch current address to see if it was set by our precise offline geocoder
      const existing = await db.select().from(victims).where(eq(victims.uid, uid)).limit(1);
      const currentAddress = existing[0]?.address || "";
      
      // If address contains "San Isidro" or "CSPC", it is LOCKED. Do not let Nominatim overwrite it.
      const isLocked = currentAddress.includes("San Isidro") || currentAddress.includes("CSPC");
      
      if (isLocked) {
        console.log(`   🛡️ Address LOCK: Preserving precise offline location for UID ${uid}.`);
        return;
      }

      console.log(`   🌍 Geocoding location in background...`);
      const address = await this.getReverseGeocode(lat, lon);
      
      if (address) {
        await db.update(victims)
          .set({ address: address })
          .where(eq(victims.uid, uid));
        console.log(`   🏠 Address updated for UID ${uid}: ${address}`);
      }
    } catch (geoError) {
      // Quiet fail for background tasks
    }
  }

  /**
   * Reverse geocode coordinates using Nominatim (OpenStreetMap)
   */
  private async getReverseGeocode(lat: number, lon: number): Promise<string> {
    try {
      // Small delay to respect Nominatim usage policy if multiple alerts come in fast
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Added AbortController for timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1`;
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'oMEfi-Emergency-Response-System/1.0',
          'Accept-Language': 'en'
        },
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) throw new Error(`HTTP Error: ${response.status}`);
      
      const data: any = await response.json();
      
      if (data && data.address) {
        const addr = data.address;
        
        // Extract relevant parts for Philippines context (Barangay, Municipality/City, Province)
        // Nominatim uses village/suburb for barangay-level locations
        const barangay = addr.suburb || addr.village || addr.neighbourhood || addr.hamlet || addr.quarter || '';
        const municipality = addr.city || addr.town || addr.municipality || '';
        const province = addr.province || addr.state || addr.region || '';
        
        const locationParts = [
          barangay ? `Barangay ${barangay}` : '',
          municipality,
          province
        ].filter(Boolean);

        if (locationParts.length > 0) {
          return locationParts.join(', ');
        }
        
        return data.display_name;
      }
      
      return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
    } catch (error) {
      console.error('[GEOCODE] Error:', error);
      return `${lat.toFixed(4)}, ${lon.toFixed(4)} (Address Unavailable)`;
    }
  }

  /**
   * Close the serial connection
   */
  async close(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.port && this.port.isOpen) {
        this.port.close((error) => {
          if (error) {
            console.error('❌ Error closing serial port:', error);
            reject(error);
          } else {
            console.log('🔌 Serial port closed');
            resolve();
          }
        });
      } else {
        resolve();
      }
    });
  }

  /**
   * Get connection status
   */
  getStatus(): boolean {
    return this.isConnected;
  }

  /**
   * Get alert counter
   */
  getAlertCount(): number {
    return this.alertCounter;
  }

  /**
   * List available serial ports
   */
  static async listAvailablePorts(): Promise<any[]> {
    try {
      return await SerialPort.list();
    } catch (error) {
      console.error('❌ Error listing ports:', error);
      return [];
    }
  }
}
