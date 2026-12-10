/*
 * ESP32 Industrial Motor Telemetry Node
 * Hardware:
 *  - Vibration: SW-420 / ADXL345 / Piezo Vibration Sensor (Analog/I2C)
 *  - Temperature: DS18B20 / MAX6675 Thermocouple / LM35
 *  - Current: ACS712 (20A/30A) or SCT-013 Current Transformer
 *  - Speed (RPM): IR Optical / Hall-Effect Tachometer (Interrupt on GPIO 27)
 *
 * Sends JSON telemetry to FastAPI backend: POST /api/sensors/ingest
 */

#include <WiFi.h>
#include <HTTPClient.h>

// --- WiFi & Server Configuration ---
const char* WIFI_SSID     = "YOUR_WIFI_SSID";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* SERVER_URL    = "http://192.168.1.100:8000/api/sensors/ingest";
const char* MACHINE_ID    = "MOTOR-IND-01";

// --- Sensor Pins ---
const int PIN_VIBRATION   = 34;  // ADC1_CH6
const int PIN_TEMPERATURE = 35;  // ADC1_CH7 (e.g., LM35 / analog temp front-end)
const int PIN_CURRENT     = 32;  // ADC1_CH4 (ACS712 output via voltage divider)
const int PIN_RPM_PULSE   = 27;  // Hall-effect / IR tachometer interrupt

volatile unsigned long pulseCount = 0;
unsigned long lastSampleMs = 0;
const unsigned long SAMPLE_INTERVAL_MS = 2000;

void IRAM_ATTR onRpmPulse() {
  pulseCount++;
}

float readVibrationMmPerSec() {
  // Sample peak-to-peak ADC and map to calibrated mm/s RMS
  int minVal = 4095, maxVal = 0;
  for (int i = 0; i < 100; i++) {
    int raw = analogRead(PIN_VIBRATION);
    if (raw < minVal) minVal = raw;
    if (raw > maxVal) maxVal = raw;
    delayMicroseconds(200);
  }
  float vpp = (maxVal - minVal) * (3.3f / 4095.0f);
  return vpp * 4.5f;  // Calibration factor: adjust per sensor datasheet
}

float readTemperatureC() {
  int raw = analogRead(PIN_TEMPERATURE);
  float voltage = raw * (3.3f / 4095.0f);
  return voltage * 100.0f;  // e.g., LM35: 10 mV/°C
}

float readCurrentAmps() {
  // RMS estimation for ACS712-20A (100 mV/A centered at Vcc/2)
  const float sensitivity = 0.100f;
  const float zeroOffsetV = 1.65f;
  double sqSum = 0.0;
  const int samples = 100;
  for (int i = 0; i < samples; i++) {
    float v = analogRead(PIN_CURRENT) * (3.3f / 4095.0f);
    float diff = v - zeroOffsetV;
    sqSum += diff * diff;
    delayMicroseconds(200);
  }
  float vRms = sqrt(sqSum / samples);
  return vRms / sensitivity;
}

float computeRpm(unsigned long elapsedMs) {
  noInterrupts();
  unsigned long pulses = pulseCount;
  pulseCount = 0;
  interrupts();
  if (elapsedMs == 0) return 0.0f;
  // Assumes 1 pulse per revolution
  return (pulses * 60000.0f) / (float)elapsedMs;
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_RPM_PULSE, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(PIN_RPM_PULSE), onRpmPulse, FALLING);

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting to WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nConnected! IP: " + WiFi.localIP().toString());
  lastSampleMs = millis();
}

void loop() {
  unsigned long now = millis();
  if (now - lastSampleMs < SAMPLE_INTERVAL_MS) {
    return;
  }
  unsigned long elapsed = now - lastSampleMs;
  lastSampleMs = now;

  float vibration   = readVibrationMmPerSec();
  float temperature = readTemperatureC();
  float current     = readCurrentAmps();
  float rpm         = computeRpm(elapsed);

  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(SERVER_URL);
    http.addHeader("Content-Type", "application/json");

    String payload = "{";
    payload += "\"machine_id\":\"" + String(MACHINE_ID) + "\",";
    payload += "\"vibration\":" + String(vibration, 3) + ",";
    payload += "\"temperature\":" + String(temperature, 2) + ",";
    payload += "\"rpm\":" + String(rpm, 1) + ",";
    payload += "\"current\":" + String(current, 3) + ",";
    payload += "\"source\":\"ESP32\"";
    payload += "}";

    int httpCode = http.POST(payload);
    if (httpCode > 0) {
      Serial.printf("POST %d -> %s\n", httpCode, http.getString().c_str());
    } else {
      Serial.printf("HTTP POST failed: %s\n", http.errorToString(httpCode).c_str());
    }
    http.end();
  } else {
    Serial.println("WiFi disconnected. Reconnecting...");
    WiFi.reconnect();
  }
}
