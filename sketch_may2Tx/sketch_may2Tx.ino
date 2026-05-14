#include <LoRa.h>
#include <RtcDS3231.h>
#include <SPI.h>
#include <SoftwareSerial.h>
#include <TinyGPS++.h>
#include <Wire.h>

// --- PIN DEFINITIONS ---
#define LORA_NSS 10
#define LORA_RST 9
#define LORA_DIO0 2
#define GPS_RX 4
#define GPS_TX 3
#define BTN_PIN A1
#define LED_PIN A0

RtcDS3231<TwoWire> Rtc(Wire);
SoftwareSerial gpsSerial(GPS_RX, GPS_TX);
TinyGPSPlus gps;

// --- USER PROFILE ---
const String deviceID = "T-001";
const String firstName = "Juan";
const String middleName = "Dela";
const String lastName = "Cruz";
const int userAge = 45;
const char userSex = 'M';
const String medicalStatus = "None";
const int TIMEZONE_OFFSET = 8;

bool timeIsSynced = false;
unsigned long packetsSent = 0;

struct GPSFilter {
  double latSum = 0, lonSum = 0, weightSum = 0;
  int sampleCount = 0;
  double lkpLat = 0, lkpLon = 0;
  bool hasLKP = false;

  void add(double lat, double lon, double hdop, uint32_t satellites) {
    if (satellites >= 1) {
      lkpLat = lat;
      lkpLon = lon;
      hasLKP = true;
    }
    if (satellites >= 4 && hdop <= 4.0 && hdop > 0) {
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
      fLat = lkpLat;
      fLon = lkpLon;
    } else {
      fLat = 0.0;
      fLon = 0.0;
    }
  }
} gpsFilter;

void syncRtcWithGps() {
  if (gps.time.isValid() && gps.date.isValid() && gps.satellites.value() >= 4) {
    RtcDateTime gpsUtc(gps.date.year(), gps.date.month(), gps.date.day(),
                       gps.time.hour(), gps.time.minute(), gps.time.second());
    uint32_t localEpoch = gpsUtc.TotalSeconds() + (TIMEZONE_OFFSET * 3600);
    Rtc.SetDateTime(RtcDateTime(localEpoch));
    timeIsSynced = true;
    Serial.println(F("\n[RTC] >>> SUCCESS: Time synced to PH Local Time."));
  }
}

void setup() {
  Serial.begin(9600);
  gpsSerial.begin(9600);
  pinMode(BTN_PIN, INPUT_PULLUP);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, HIGH);

  Serial.println(F("\n========================================"));
  Serial.println(F("       TRANSMITTER DIAGNOSTIC MODE      "));
  Serial.println(F("========================================"));

  // 1. LoRa Hardware Test
  LoRa.setPins(LORA_NSS, LORA_RST, LORA_DIO0);
  if (!LoRa.begin(433E6)) {
    Serial.println(F("[HARDWARE] LoRa: FAILED! Check SPI wiring."));
    while (1)
      ;
  }
  LoRa.setSyncWord(0xF1);
  LoRa.setSpreadingFactor(12);
  LoRa.setSignalBandwidth(125E3);
  LoRa.setCodingRate4(8);
  LoRa.enableCrc();
  Serial.println(F("[HARDWARE] LoRa: OK (Hardened Mode Active)"));

  // 2. RTC Hardware Test
  Rtc.Begin();
  if (!Rtc.GetIsRunning()) {
    Serial.println(
        F("[HARDWARE] RTC: WARNING (Clock was stopped, restarting)"));
    Rtc.SetIsRunning(true);
  }
  Serial.println(F("[HARDWARE] RTC: OK"));

  // 3. GPS Stream Test
  unsigned long start = millis();
  bool gpsDetected = false;
  while (millis() - start < 2000) {
    if (gpsSerial.available() > 0) {
      gpsDetected = true;
      break;
    }
  }
  if (!gpsDetected)
    Serial.println(F("[HARDWARE] GPS: FAILED! No serial data."));
  else
    Serial.println(F("[HARDWARE] GPS: OK (Receiving NMEA Sentences)"));

  Serial.println(F("----------------------------------------"));
  Serial.println(F("SYSTEM READY. Type 't' to test delivery."));
  digitalWrite(LED_PIN, LOW);
}

void loop() {
  while (gpsSerial.available() > 0) {
    if (gps.encode(gpsSerial.read())) {
      if (gps.location.isValid()) {
        gpsFilter.add(gps.location.lat(), gps.location.lng(), gps.hdop.hdop(),
                      gps.satellites.value());
      }
    }
  }

  // HEARTBEAT DIAGNOSTIC (Every 5 seconds)
  static unsigned long lastDiag = 0;
  if (millis() - lastDiag > 5000) {
    printLiveStats();
    if (!timeIsSynced)
      syncRtcWithGps();
    lastDiag = millis();
  }

  // SERIAL COMMAND: TEST DATA DELIVERY
  if (Serial.available() > 0) {
    if (Serial.read() == 't') {
      Serial.println(F("\n[TEST] Manual data packet triggered..."));
      sendAlert(true);
    }
  }

  // PHYSICAL BUTTON: EMERGENCY ALERT
  if (digitalRead(BTN_PIN) == LOW) {
    delay(100); // Hardware Debounce
    if (digitalRead(BTN_PIN) == LOW) {
      Serial.println(F("\n[ALERT] Physical button confirmed!"));
      sendAlert(false);
      // Wait for release
      while (digitalRead(BTN_PIN) == LOW) {
        delay(50);
      }
      delay(500); // Cooldown
    }
  }
}

void printLiveStats() {
  RtcDateTime now = Rtc.GetDateTime();
  Serial.print(F("[LIVE] "));
  if (now.Hour() < 10) Serial.print('0');
  Serial.print(now.Hour());
  Serial.print(":");
  if (now.Minute() < 10) Serial.print('0');
  Serial.print(now.Minute());
  Serial.print(F(" | Sats: "));
  Serial.print(gps.satellites.value());
  Serial.print(F(" | HDOP: "));
  Serial.print(gps.hdop.hdop());
  Serial.print(F(" | Filtered: "));
  Serial.print(gpsFilter.sampleCount);
  Serial.print("/15");
  Serial.print(F(" | TimeSync: "));
  Serial.println(timeIsSynced ? "YES" : "NO");
}

void sendAlert(bool isTest) {
  digitalWrite(LED_PIN, HIGH);
  packetsSent++;

  RtcDateTime now = Rtc.GetDateTime();
  char timeBuf[25];
  snprintf(timeBuf, sizeof(timeBuf), "%04u-%02u-%02u %02u:%02u:%02u",
           now.Year(), now.Month(), now.Day(), now.Hour(), now.Minute(),
           now.Second());

  double fLat, fLon;
  gpsFilter.getFiltered(fLat, fLon);
  String medStat = isTest ? "SYSTEM_TEST" : medicalStatus;

  // Final Packet Assembly
  String payload = deviceID + "|" + firstName + "|" + middleName + "|" +
                   lastName + "|" + String(userAge) + "|" + String(userSex) +
                   "|" + medStat + "|" + String(fLat, 6) + "|" +
                   String(fLon, 6) + "|" + String(timeBuf);

  Serial.println(F("--- SENDING LoRa PACKET ---"));
  
  bool success = false;
  int retries = 3;
  
  for (int r = 0; r < retries; r++) {
    if (r > 0) {
      Serial.print(F("Retry "));
      Serial.print(r);
      Serial.println(F("..."));
      delay(random(100, 500)); // Jitter to avoid collisions
    }
    
    LoRa.beginPacket();
    LoRa.print(payload);
    if (LoRa.endPacket()) {
      success = true;
      break;
    }
  }

  if (success) {
    Serial.print(F("SUCCESS! Packet ID: "));
    Serial.println(packetsSent);
    Serial.print(F("Payload: "));
    Serial.println(payload);
    // Success Blink
    for (int i = 0; i < 3; i++) {
      digitalWrite(LED_PIN, LOW);
      delay(80);
      digitalWrite(LED_PIN, HIGH);
      delay(80);
    }
  } else {
    Serial.println(F("LoRa Error: Could not broadcast packet after retries."));
  }

  digitalWrite(LED_PIN, LOW);
  Serial.println(F("---------------------------"));
}