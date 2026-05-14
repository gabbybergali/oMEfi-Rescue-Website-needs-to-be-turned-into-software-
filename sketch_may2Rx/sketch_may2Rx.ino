#include <LoRa.h>
#include <SPI.h>

// --- PIN DEFINITIONS ---
#define LORA_NSS 10
#define LORA_RST 9
#define LORA_DIO0 2

void setup() {
  Serial.begin(9600);

  Serial.println(F("\n========================================"));
  Serial.println(F("       RECEIVER COMMAND CENTER         "));
  Serial.println(F("========================================"));

  // 1. LoRa Hardware Initialization
  LoRa.setPins(LORA_NSS, LORA_RST, LORA_DIO0);

  if (!LoRa.begin(433E6)) {
    Serial.println(F("[FAIL] LoRa: Hardware not found!"));
    while (1)
      ;
  }

  // --- SIGNAL HARDENING (Must match Tx exactly) ---
  LoRa.setSyncWord(0xF1);
  LoRa.setSpreadingFactor(12);
  LoRa.setSignalBandwidth(125E3);
  LoRa.setCodingRate4(8);
  LoRa.enableCrc();

  Serial.println(F("[SYSTEM] LoRa: Connection Ready."));
  Serial.println(F("[SYSTEM] Monitoring Frequency 433MHz..."));
  Serial.println(F("----------------------------------------"));
}

void loop() {
  // Check for incoming LoRa packets
  int packetSize = LoRa.parsePacket();

  if (packetSize) {
    String incoming = "";
    while (LoRa.available()) {
      incoming += (char)LoRa.read();
    }

    // Capture signal quality metrics
    int rssi = LoRa.packetRssi();
    float snr = LoRa.packetSnr();

    // --- PRIORITY 1: MACHINE DATA (For Database) ---
    // We send this first so the backend can process it immediately.
    Serial.println(F("[ALERT_START]"));
    Serial.println(incoming);
    Serial.println(F("[ALERT_END]"));

    // --- PRIORITY 2: HUMAN DIAGNOSTICS (For Serial Monitor) ---
    processEmergencyData(incoming, rssi, snr);
  }
}

void processEmergencyData(String data, int rssi, float snr) {
  // Logic: Split string by the '|' pipe character
  String fields[10];
  int fieldIdx = 0;
  int startPos = 0;
  int pipePos = data.indexOf('|');

  while (pipePos != -1 && fieldIdx < 9) {
    fields[fieldIdx++] = data.substring(startPos, pipePos);
    startPos = pipePos + 1;
    pipePos = data.indexOf('|', startPos);
  }
  fields[fieldIdx] =
      data.substring(startPos); // Capture the final field (Timestamp)

  // --- SERIAL MONITOR OUTPUT ---
  Serial.println(F("\n>>> EMERGENCY PACKET RECEIVED <<<"));

  // Signal Health Diagnostic
  Serial.print(F("[LINK] RSSI: "));
  Serial.print(rssi);
  Serial.print(F("dBm | SNR: "));
  Serial.print(snr);
  Serial.println(F("dB"));

  Serial.println(F("----------------------------------------"));
  Serial.print(F("ID:       "));
  Serial.println(fields[0]);
  Serial.print(F("NAME:     "));
  Serial.print(fields[1]);
  Serial.print(" ");
  Serial.print(fields[2]);
  Serial.print(" ");
  Serial.println(fields[3]);
  Serial.print(F("PROFILE:  "));
  Serial.print(fields[4]);
  Serial.print(F("y/o ("));
  Serial.print(fields[5]);
  Serial.println(")");
  Serial.print(F("MEDICAL:  "));
  Serial.println(fields[6]);

  Serial.println(F("- POSITION -"));
  Serial.print(F("LAT:      "));
  Serial.println(fields[7]);
  Serial.print(F("LON:      "));
  Serial.println(fields[8]);
  Serial.print(F("TIME:     "));
  Serial.println(fields[9]);

  // Generate Map Link if coordinates are valid
  if (fields[7] != "0.000000") {
    Serial.print(F("MAPS:     https://www.google.com/maps?q="));
    Serial.print(fields[7]);
    Serial.print(",");
    Serial.println(fields[8]);
  }

  Serial.println(F("========================================\n"));
}