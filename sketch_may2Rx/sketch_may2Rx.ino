#include <SPI.h>
#include <LoRa.h>

// --- RECEIVER PIN DEFINITIONS ---
#define LORA_NSS  10
#define LORA_RST  9    // Option A: 1.1k Pull-up to 3.3V
#define LORA_DIO0 2
#define INDICATOR A0  // LED or Buzzer for alerts

void setup() {
  // 1. Start Serial
  Serial.begin(9600);
  
  pinMode(INDICATOR, OUTPUT);
  digitalWrite(INDICATOR, HIGH); // Light up during initialization

  Serial.println(F("========================================"));
  Serial.println(F("    LORA EMERGENCY RECEIVER GATEWAY     "));
  Serial.println(F("========================================"));
  Serial.println(F("[INIT] Starting System Audit..."));

  // 2. Option A Reset Logic
  // Set D9 to INPUT so the 3.3V pull-up resistor can hold the pin HIGH
  pinMode(LORA_RST, INPUT);
  Serial.println(F("[INIT] Reset Pin: Configured (Option A)"));

  // 3. Initialize LoRa Hardware
  LoRa.setPins(LORA_NSS, LORA_RST, LORA_DIO0);
  
  Serial.print(F("[INIT] Radio Frequency: 433 MHz... "));
  if (!LoRa.begin(433E6)) {
    Serial.println(F("FAILED!"));
    Serial.println(F("Check: Dividers on D10, D11, D13 and 3.3V power."));
    while (1); 
  }

  // --- SIGNAL HARDENING (Must match Transmitter) ---
  LoRa.setSyncWord(0xF1);           
  LoRa.setSpreadingFactor(12);      
  LoRa.setSignalBandwidth(125E3);   
  LoRa.setCodingRate4(8);           
  LoRa.enableCrc();                 

  Serial.println(F("SUCCESS. (Hardened)"));

  // 4. Entering Ready State
  digitalWrite(INDICATOR, LOW); 
  Serial.println(F("[STAT] System Mode: LISTENING..."));
  Serial.println(F("Waiting for Transmitter signal..."));
  Serial.println(F("----------------------------------------"));
}

void loop() {
  // Constant background check for incoming radio packets
  int packetSize = LoRa.parsePacket();
  
  if (packetSize) {
    // Visual Feedback
    digitalWrite(INDICATOR, HIGH);
    
    // Read the incoming bytes
    String packetData = "";
    while (LoRa.available()) {
      packetData += (char)LoRa.read();
    }

    // Process and display the alert
    processIncomingAlert(packetData, LoRa.packetRssi());
    
    // Keep indicator on for 1 second so you can see it
    delay(1000); 
    digitalWrite(INDICATOR, LOW);
    
    Serial.println(F("\n[STAT] Returning to Listening Mode..."));
  }
}

void processIncomingAlert(String data, int signalStrength) {
  Serial.println(F("\n╔═══════════════════════════════════════════╗"));
  Serial.println(F("║         EMERGENCY ALERT RECEIVED          ║"));
  Serial.println(F("╚═══════════════════════════════════════════╝"));
  
  Serial.print(F("Signal Strength: ")); Serial.print(signalStrength); Serial.println(F(" dBm"));
  Serial.print(F("Payload Length: ")); Serial.print(data.length()); Serial.println(F(" bytes"));
  Serial.println(F(""));

  // Parse pipe-delimited data
  // Format: ID|FN|MN|LN|Age|Sex|Med|Lat|Lon|Time
  
  String fields[10];
  int fieldCount = 0;
  int startIdx = 0;
  int pipeIdx = 0;

  // Split by pipe character
  while ((pipeIdx = data.indexOf('|', startIdx)) != -1 && fieldCount < 10) {
    fields[fieldCount] = data.substring(startIdx, pipeIdx);
    fieldCount++;
    startIdx = pipeIdx + 1;
  }
  
  // Get the last field
  if (fieldCount < 10) {
    fields[fieldCount] = data.substring(startIdx);
    fieldCount++;
  }

  // Display parsed data with formatting
  Serial.println(F("┌─ DEVICE INFORMATION ─────────────────────┐"));
  if (fieldCount > 0) {
    Serial.print(F("│ Device ID: ")); Serial.print(fields[0]); Serial.println(F(" │"));
  }
  Serial.println(F("└───────────────────────────────────────────┘"));

  Serial.println(F("┌─ IDENTITY INFORMATION ────────────────────┐"));
  if (fieldCount > 1) {
    Serial.print(F("│ First Name: ")); Serial.print(fields[1]); Serial.println(F(" │"));
  }
  if (fieldCount > 2) {
    Serial.print(F("│ Middle Name: ")); Serial.print(fields[2]); Serial.println(F(" │"));
  }
  if (fieldCount > 3) {
    Serial.print(F("│ Last Name: ")); Serial.print(fields[3]); Serial.println(F(" │"));
  }
  Serial.println(F("└───────────────────────────────────────────┘"));

  Serial.println(F("┌─ DEMOGRAPHICS ────────────────────────────┐"));
  if (fieldCount > 4) {
    Serial.print(F("│ Age: ")); Serial.print(fields[4]); Serial.println(F(" years │"));
  }
  if (fieldCount > 5) {
    Serial.print(F("│ Sex: ")); 
    if (fields[5] == "M") Serial.println(F("Male │"));
    else if (fields[5] == "F") Serial.println(F("Female │"));
    else Serial.print(fields[5]); Serial.println(F(" │"));
  }
  Serial.println(F("└───────────────────────────────────────────┘"));

  Serial.println(F("┌─ MEDICAL STATUS ──────────────────────────┐"));
  if (fieldCount > 6) {
    Serial.print(F("│ Status: ")); Serial.print(fields[6]); Serial.println(F(" │"));
  }
  Serial.println(F("└───────────────────────────────────────────┘"));

  Serial.println(F("┌─ LOCATION & TIME ─────────────────────────┐"));
  if (fieldCount > 7) {
    Serial.print(F("│ Latitude: ")); Serial.print(fields[7]); Serial.println(F(" │"));
  }
  if (fieldCount > 8) {
    Serial.print(F("│ Longitude: ")); Serial.print(fields[8]); Serial.println(F(" │"));
  }
  if (fieldCount > 9) {
    Serial.print(F("│ Timestamp: ")); Serial.print(fields[9]); Serial.println(F(" │"));
  }
  Serial.println(F("└───────────────────────────────────────────┘"));

  // Forward to backend for database processing
  Serial.println(F("[ALERT_START]"));
  Serial.println(data);
  Serial.println(F("[ALERT_END]"));
  
  Serial.println(F(""));
}