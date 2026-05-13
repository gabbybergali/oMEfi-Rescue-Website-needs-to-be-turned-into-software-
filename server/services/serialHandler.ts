import { SerialPort } from 'serialport';
import { ReadlineParser } from '@serialport/parser-readline';
import { db } from '../db';
import { victims } from '../db/schema';
import { Server } from 'socket.io';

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

    // Check for alert markers
    if (line === '[ALERT_START]') {
      console.log('[SERIAL] Alert block opened...');
      this.inAlertBlock = true;
      return;
    }
 
    if (line === '[ALERT_END]') {
      console.log('[SERIAL] Alert block closed');
      this.inAlertBlock = false;
      return;
    }
 
    // Parse pipe-delimited packet data
    // RELAXED: Only require at least 1 pipe to attempt parsing
    if ((this.inAlertBlock || line.includes('|'))) {
      try {
        const alertPacket = this.parseFlexiblePacket(line);
        if (alertPacket) {
          console.log(`[SERIAL] Processing packet for ${alertPacket.firstName} ${alertPacket.lastName}`);
          await this.processAlert(alertPacket);
        }
      } catch (error) {
        console.error('[SERIAL] Parse error:', error instanceof Error ? error.message : String(error));
      }
    }

    // Log summary lines from receiver
    if (line.startsWith('[') || line.startsWith('┌') || line.startsWith('│') || line.startsWith('┘') || line.startsWith('╚') || line.startsWith('╔')) {
      console.log('[SERIAL]', line);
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
      
      if (this.lastProcessedPayload === payloadString && (now - this.lastProcessedTime) < 5000) {
        console.log(`[SERIAL] 🛡️ Ignored duplicate signal (Anti-Bounce active)`);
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

      // Use device ID directly as primary key
      const victimId = alertPacket.deviceID;

      // Parse timestamp with safety fallback
      const rawTimestamp = new Date(alertPacket.timestamp);
      const dbTimestamp = (isNaN(rawTimestamp.getTime())) ? new Date() : rawTimestamp;
 
      // Perform reverse geocoding
      let address = `${alertPacket.latitude.toFixed(4)}, ${alertPacket.longitude.toFixed(4)}`;
      try {
        console.log(`   🌍 Geocoding location: ${alertPacket.latitude}, ${alertPacket.longitude}...`);
        address = await this.getReverseGeocode(alertPacket.latitude, alertPacket.longitude);
      } catch (geoError) {
        console.warn('   ⚠️ Geocoding failed, using coordinates as address');
      }
 
      // Insert: Always create a new record for every alert transmission
      console.log(`[DB] Attempting to save alert for ${victimId}...`);
      // Override hardware time with Server time for absolute accuracy
      // The Arduino RTC might drift or fail to get a GPS lock indoors.
      // Since this is real-time, the exact moment the server receives the packet is the correct time.
      const safeTimestamp = new Date();

      const newVictim = await db
        .insert(victims)
        .values({
          id: victimId || "UNKNOWN-DEVICE",
          firstName: alertPacket.firstName || "Unknown",
          middleName: alertPacket.middleName || "",
          lastName: alertPacket.lastName || "User",
          age: parseInt(String(alertPacket.age)) || 0,
          sex: alertPacket.sex || "U",
          medicalStatus: alertPacket.medicalStatus || "None",
          latitude: parseFloat(String(alertPacket.latitude)) || 0,
          longitude: parseFloat(String(alertPacket.longitude)) || 0,
          address: address,
          status: "Active",
          timestamp: safeTimestamp
        })
        .returning();
 
      if (newVictim && newVictim.length > 0) {
        console.log(`✅ DATABASE SUCCESS: Alert saved with UID ${newVictim[0].uid}`);
      }

      // Emit Socket.io events matching frontend expectations
      if (this.io) {
        // Since it's a new alert, we treat it as a 'created' event
        this.io.emit('victim:created', newVictim[0]);
        
        // Also emit the legacy event
        this.io.emit('emergency:alert', newVictim[0]);
      }
    } catch (error) {
      console.error('❌ Failed to process alert:', error);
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
