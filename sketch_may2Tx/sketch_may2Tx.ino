#include <SPI.h>
#include <LoRa.h>
#include <SoftwareSerial.h>
#include <TinyGPS++.h>
#include <Wire.h>
#include <RtcDS3231.h>

// --- PIN DEFINITIONS ---
#define LORA_NSS  10
#define LORA_RST  9    
#define LORA_DIO0 2
#define GPS_RX    4    
#define GPS_TX    3    
#define RTC_SDA   A4    // Hardware I2C (Required for Wire.h)
#define RTC_SCL   A5    // Hardware I2C (Required for Wire.h)
#define BTN_PIN   A1   
#define LED_PIN   A0   

// --- OBJECTS ---
RtcDS3231<TwoWire> Rtc(Wire);
SoftwareSerial gpsSerial(GPS_RX, GPS_TX);
TinyGPSPlus gps;

// --- USER DATA ---
const String deviceID = "T-001";

// --- PROFILE DATA (Edit these before compiling) ---
const String firstName = "Juan";
const String middleName = "Dela";
const String lastName = "Cruz";
const int userAge = 45;
const char userSex = 'M';  // 'M' or 'F'
const String medicalStatus = "None";  // "Senior", "PWD", or "None"

unsigned int packetID = 0;

// --- UPGRADED GPS FILTER SYSTEM ---
// Weighted HDOP + Satellite Count Filtering
struct GPSFilter {
  double latSum = 0, lonSum = 0;
  double weightSum = 0;
  int sampleCount = 0;
  
  // Last Known Position (LKP) for under-roof scenarios
  double lkpLat = 0, lkpLon = 0;
  bool hasLKP = false;
  
  // Accuracy Requirements (Relaxed for indoor testing)
  const int MIN_SATS = 4;
  const double MAX_HDOP = 4.0; 

  void add(double lat, double lon, double hdop, uint32_t satellites) {
    // RELAXED: If we have ANY lock, update the fallback position
    if (satellites >= 1) {
      lkpLat = lat;
      lkpLon = lon;
      hasLKP = true;
    }

    // Only process high-precision samples for the active filter
    if (satellites >= MIN_SATS && hdop <= MAX_HDOP && hdop > 0) {
      double weight = 1.0 / hdop;
      latSum += (lat * weight);
      lonSum += (lon * weight);
      weightSum += weight;
      sampleCount++;
      
      if (sampleCount > 15) {
        latSum *= 0.8;
        lonSum *= 0.8;
        weightSum *= 0.8;
        sampleCount = 15;
      }
    }
  }

  void getFiltered(double &fLat, double &fLon) {
    if (weightSum > 0) {
      fLat = latSum / weightSum;
      fLon = lonSum / weightSum;
    } else if (hasLKP) {
      // If we are indoors (no weight), fall back to LKP
      fLat = lkpLat;
      fLon = lkpLon;
    }
  }

  bool hasAnyLocation() {
    return weightSum > 0 || hasLKP;
  }

  bool isReliable() {
    return sampleCount >= 3; 
  }
} gpsFilter;

#define TIMEZONE_OFFSET 8 // Philippines (GMT+8)

// --- SYNC HELPER ---
void syncRtcWithGps() {
  if (gps.time.isValid() && gps.date.isValid() && gps.satellites.value() >= 4) {
    RtcDateTime gpsTime(
      gps.date.year(), gps.date.month(), gps.date.day(),
      gps.time.hour(), gps.time.minute(), gps.time.second()
    );
    
    // Add timezone offset
    uint32_t unixTime = gpsTime.TotalSeconds();
    unixTime += (TIMEZONE_OFFSET * 3600);
    // Corrected: Initialize localTime using the constructor
    RtcDateTime localTime(unixTime); 
    
    Rtc.SetDateTime(localTime);
    Serial.println(F("[TIME] RTC Synced with GPS Atomic Clock."));
  }
}

void setup() {
  Serial.begin(9600);
  gpsSerial.begin(9600);
  pinMode(BTN_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
  
  digitalWrite(LED_PIN, HIGH);
  Serial.println(F("\n--- STARTING COMPONENT AUDIT ---"));

  // 1. LoRa Check
  LoRa.setPins(LORA_NSS, LORA_RST, LORA_DIO0);
  if (!LoRa.begin(433E6)) {
    Serial.println(F("[FAIL] LoRa: Check wiring."));
    while(1); 
  }
  
  // --- SIGNAL HARDENING ---
  LoRa.setSyncWord(0xF1);           // Unique Sync Word to filter out interference
  LoRa.setSpreadingFactor(12);      // Max range/penetration
  LoRa.setSignalBandwidth(125E3);   // Standard reliable bandwidth
  LoRa.setCodingRate4(8);           // Maximum error correction
  LoRa.enableCrc();                 // Ensure data integrity
  
  Serial.println(F("[ OK ] LoRa: Hardened for Reliable Transmission."));

  // 2. RTC FIX & SYNC
  Rtc.Begin();
  
  // Set initial time from compile only if RTC is totally lost
  if (!Rtc.IsDateTimeValid()) {
    Serial.println(F("[WARN] RTC: Resetting to Compile Time..."));
    RtcDateTime compiled = RtcDateTime(__DATE__, __TIME__);
    Rtc.SetDateTime(compiled);
  }

  if (!Rtc.GetIsRunning()) {
    Rtc.SetIsRunning(true);
  }
  
  Serial.println(F("[ OK ] RTC Ready. Waiting for GPS to refine time..."));

  // 3. GPS Stream Check
  unsigned long startCheck = millis();
  bool gpsLive = false;
  while (millis() - startCheck < 2000) {
    if (gpsSerial.available() > 0) { gpsLive = true; break; }
  }
  if (!gpsLive) Serial.println(F("[FAIL] GPS: No Serial detected."));
  else Serial.println(F("[ OK ] GPS: Serial data active."));

  Serial.println(F("--- SYSTEM READY ---\n"));
  digitalWrite(LED_PIN, LOW);
}

void loop() {
  while (gpsSerial.available() > 0) {
    if (gps.encode(gpsSerial.read())) {
      if (gps.location.isValid()) {
        // Pass HDOP and Satellite count for precision filtering
        gpsFilter.add(
          gps.location.lat(), 
          gps.location.lng(), 
          gps.hdop.hdop(), 
          gps.satellites.value()
        );
      }
    }
  }

  static unsigned long lastSync = 0;
  if (millis() - lastSync > 600000) { // Sync every 10 minutes
    syncRtcWithGps();
    lastSync = millis();
  }

  if (digitalRead(BTN_PIN) == LOW) {
    sendAlert();
    
    // ANTI-BOUNCE: Wait for the user to physically release the button
    while(digitalRead(BTN_PIN) == LOW) {
      delay(50);
    }
    // Small delay after release to clear any mechanical vibration
    delay(500); 
  }
}

void sendAlert() {
  digitalWrite(LED_PIN, HIGH);
  Serial.println(F("\n========== ALERT TRANSMISSION =========="));

  // INSTANT TRANSMISSION: No more 2-second refinement delay
  Serial.println(F("Transmitting instantly..."));

  packetID++;
  RtcDateTime now = Rtc.GetDateTime();

  // Format timestamp
  char timeBuffer[25];
  snprintf_P(timeBuffer, sizeof(timeBuffer), PSTR("%04u-%02u-%02u %02u:%02u:%02u"),
             now.Year(), now.Month(), now.Day(), now.Hour(), now.Minute(), now.Second());

  // --- BUILD PIPE-DELIMITED PACKET (Compact format for LoRa) ---
  // Format: ID|FN|MN|LN|Age|Sex|Med|Lat|Lon|Time
  
  String packetData = "";
  
  // Device Info
  packetData += deviceID;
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
  double fLat = 0, fLon = 0;
  if (gpsFilter.hasAnyLocation()) {
    gpsFilter.getFiltered(fLat, fLon);
    packetData += String(fLat, 6);
    packetData += "|";
    packetData += String(fLon, 6);
  } else {
    // Complete fallback if no data ever existed
    packetData += "0.000000";
    packetData += "|";
    packetData += "0.000000";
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
  
  if (gpsFilter.isReliable() || gps.location.isValid()) {
    double dLat, dLon;
    gpsFilter.getFiltered(dLat, dLon);
    Serial.print(F("  Filtered Lat: ")); Serial.println(dLat, 6);
    Serial.print(F("  Filtered Lon: ")); Serial.println(dLon, 6);
    Serial.print(F("  HDOP: ")); Serial.println(gps.hdop.hdop());
    Serial.print(F("  Sats: ")); Serial.println(gps.satellites.value());
  } else {
    Serial.println(F("  GPS: NO RELIABLE LOCK..."));
  }
  
  Serial.print(F("  Time: ")); Serial.println(timeBuffer);
  Serial.print(F("  Payload Size: ")); Serial.print(packetData.length()); Serial.println(F(" bytes"));

  // --- TRANSMIT via LoRa ---
  if (LoRa.beginPacket()) {
    LoRa.print(packetData);
    
    if (LoRa.endPacket()) {
      Serial.println(F("\n✅ LoRa Transmission SUCCESS!"));
      Serial.print(F("Local Debug - Packet: "));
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