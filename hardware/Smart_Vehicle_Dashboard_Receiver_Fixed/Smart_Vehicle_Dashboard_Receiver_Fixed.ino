/*
  Smart Vehicle Digital Dashboard - ESP32 receiver
  Hardware: ESP32 + 3.5 inch ILI9488 TFT, 8-bit parallel interface

  IMPORTANT:
  1. Configure TFT_eSPI's User_Setup.h (or selected setup) separately.
  2. The transmitter MUST send the exact DashboardData structure below.
  3. This code uses the ESP-NOW receive callback signature for ESP32 Arduino
     core 3.x. For core 2.x, see the compatibility note after the code.
*/

#include <Arduino.h>
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>
#include <TFT_eSPI.h>
#include <BLEDevice.h>
#include <BLE2902.h>
#include <math.h>
#include <string.h>

// ---------------- TFT PIN REFERENCE ----------------
// Configure these in TFT_eSPI's selected User_Setup.h, not just here.
// #define ILI9488_DRIVER
// #define TFT_PARALLEL_8_BIT
// #define TFT_CS   22
// #define TFT_DC   21
// #define TFT_RST  16
// #define TFT_WR   17
// #define TFT_RD    4
// #define TFT_D0   13
// #define TFT_D1   14
// #define TFT_D2   27
// #define TFT_D3   26
// #define TFT_D4   25
// #define TFT_D5   23
// #define TFT_D6   19
// #define TFT_D7   18

TFT_eSPI tft = TFT_eSPI();

// ---------------- COLORS ----------------
#define BG       0x0000
#define WHITE    0xFFFF
#define CYAN     0x07FF
#define BLUE     0x249F
#define PURPLE   0xB01F
#define GREY     0x8410
#define GREEN    0x07E0
#define YELLOW   0xFFE0
#define ORANGE   0xFD20
#define RED      0xF800

// ---------------- MENU ----------------
const char* menuItems[] = {"HOME", "MAP", "MUSIC", "SETTINGS"};

// ---------------- ESP-NOW PACKET ----------------
// The transmitter must use this exact packed structure, in this exact order.
// Packed size = 15 bytes.
typedef struct __attribute__((packed)) {
  uint16_t magic;       // Must be 0xC0C1
  uint16_t speed;       // km/h, 0..200
  uint8_t menu;         // 0=HOME, 1=MAP, 2=MUSIC, 3=SETTINGS
  float fuelPct;        // 0..100
  float battVoltage;    // Pack voltage in volts
  bool evMode;          // false=ICE/fuel mode, true=EV mode
  bool ignitionOn;      // true=ignition/system ON
} DashboardData;

static_assert(sizeof(DashboardData) == 15,
              "DashboardData size mismatch; check sender structure and packing");

// ESP-NOW callback and loop share this packet. A critical section protects
// the complete packet copy; volatile alone would not protect float values.
portMUX_TYPE packetMux = portMUX_INITIALIZER_UNLOCKED;
DashboardData latestPacket = {};
bool packetReady = false;

unsigned long lastPacketAt = 0;
const unsigned long PACKET_TIMEOUT_MS = 3000;

// ---------------- DASHBOARD STATE ----------------
int speedValue = 0;
float speedDisplayValue = 0.0f;
float rpmDisplayValue = 0.0f;
int selectedMenu = 0;
int lastMenu = -1;
float rpmValue = 0.0f;
float fuelPct = 75.0f;
float battVoltage = 380.0f;
bool evMode = false;
bool ignitionOn = true;
int batteryLevel = 75;
float smoothRangeKm = 0.0f;
int rangeKm = 0;
bool rangeInitialized = false;
bool telemetryValid = false;

// ---------------- VEHICLE / RANGE CONSTANTS ----------------
const float TANK_CAPACITY_L = 50.0f;
const float BASE_FUEL_L_100KM = 6.5f;
const float FUEL_REF_SPEED_KMH = 60.0f;
const float FUEL_SPEED_K = 0.00025f;

const float PACK_KWH = 60.0f;
const float V_BATT_MIN = 300.0f;
const float V_BATT_MAX = 420.0f;
const float BASE_EV_KWH_100KM = 15.0f;
const float EV_REF_SPEED_KMH = 60.0f;
const float EV_SPEED_K = 0.00030f;

// ---------------- FUEL THEFT DETECTION ----------------
const unsigned long THEFT_WINDOW_MS = 5000;
const unsigned long THEFT_SETTLE_MS = 3000;
const unsigned long THEFT_CONFIRM_MS = 1500;
const float IDLE_BURN_L_PER_SEC = 0.00025f;
const float THEFT_NOISE_MARGIN_L = 0.25f;
const float THEFT_MIN_DROP_L = 0.60f;

struct FuelSample {
  unsigned long tMs;
  float fuelLiters;
};

const int MAX_FUEL_SAMPLES = 24;
FuelSample fuelHistory[MAX_FUEL_SAMPLES];
int fuelSampleCount = 0;

unsigned long stationarySinceMs = 0;
bool wasStationary = false;
unsigned long theftConditionMs = 0;
bool theftAlertActive = false;
float stolenLitersTotal = 0.0f;

// ---------------- HEADER / CLOCK ----------------
const char* dummyDate = "2021.09.30";
const int temperature = 16; // Placeholder until a real temperature sensor is added.
unsigned long clockStart = 0;
unsigned long lastClockUpdate = 0;

// ---------------- UI / TIMERS ----------------
bool menuOpened = false;
bool menuStarted = false;
unsigned long menuChangedAt = 0;
unsigned long lastGaugeUpdate = 0;
unsigned long lastTelemetryUpdate = 0;
unsigned long lastSettingsUpdate = 0;
const unsigned long AUTO_SELECT_MS = 5000;
const unsigned long GAUGE_UPDATE_MS = 250;
const unsigned long TELEMETRY_UPDATE_MS = 250;
const unsigned long SETTINGS_UPDATE_MS = 500;

// ---------------- FORWARD DECLARATIONS ----------------
void drawHome();
void openMenuPage(int option);
void drawRangeAndTheft();
void drawBattery();
void drawSettingsTelemetry();
void updateRangeAndBattery(unsigned long nowMs);
void updateFuelTheftDetection(unsigned long nowMs);

// ---------------- ESP-NOW RECEIVE CALLBACK (CORE 3.x) ----------------
void onDataReceived(const esp_now_recv_info_t *info,
                    const uint8_t *incomingData,
                    int len) {
  (void)info;
  if (len != (int)sizeof(DashboardData)) return;

  DashboardData incoming;
  memcpy(&incoming, incomingData, sizeof(incoming));

  if (incoming.magic != 0xC0C1) return;
  if (!isfinite(incoming.fuelPct) || !isfinite(incoming.battVoltage)) return;
  if (incoming.menu > 3) return;

  portENTER_CRITICAL(&packetMux);
  memcpy(&latestPacket, &incoming, sizeof(DashboardData));
  packetReady = true;
  portEXIT_CRITICAL(&packetMux);
}

// ---------------- RANGE CALCULATIONS ----------------
float voltageToSoc(float voltage) {
  if (V_BATT_MAX <= V_BATT_MIN) return 0.0f;
  float soc = (voltage - V_BATT_MIN) / (V_BATT_MAX - V_BATT_MIN);
  return constrain(soc, 0.0f, 1.0f);
}

float computeRawRangeKm() {
  float speed = (float)speedValue;

  if (!evMode) {
    float fuelLiters = TANK_CAPACITY_L * constrain(fuelPct, 0.0f, 100.0f) / 100.0f;
    float speedDelta = max(0.0f, speed - FUEL_REF_SPEED_KMH);
    float litersPerKm = (BASE_FUEL_L_100KM / 100.0f) *
                        (1.0f + FUEL_SPEED_K * speedDelta * speedDelta);
    if (litersPerKm <= 0.0001f) litersPerKm = 0.0001f;
    return fuelLiters / litersPerKm;
  }

  float soc = voltageToSoc(battVoltage);
  float remainingKwh = PACK_KWH * soc;
  float speedDelta = max(0.0f, speed - EV_REF_SPEED_KMH);
  float kwhPerKm = (BASE_EV_KWH_100KM / 100.0f) *
                   (1.0f + EV_SPEED_K * speedDelta * speedDelta);
  if (kwhPerKm <= 0.0001f) kwhPerKm = 0.0001f;
  return remainingKwh / kwhPerKm;
}

void pushFuelSample(unsigned long nowMs, float fuelLiters) {
  if (fuelSampleCount < MAX_FUEL_SAMPLES) {
    fuelHistory[fuelSampleCount++] = {nowMs, fuelLiters};
  } else {
    for (int i = 1; i < MAX_FUEL_SAMPLES; i++) {
      fuelHistory[i - 1] = fuelHistory[i];
    }
    fuelHistory[MAX_FUEL_SAMPLES - 1] = {nowMs, fuelLiters};
  }
}

void resetTheftMonitoring() {
  wasStationary = false;
  theftConditionMs = 0;
  fuelSampleCount = 0;
}

void updateFuelTheftDetection(unsigned long nowMs) {
  // Fuel theft monitoring applies only to fuel/ICE mode.
  if (evMode || !telemetryValid) {
    resetTheftMonitoring();
    return;
  }

  float currentFuelL = TANK_CAPACITY_L * constrain(fuelPct, 0.0f, 100.0f) / 100.0f;
  pushFuelSample(nowMs, currentFuelL);

  bool isStopped = (speedValue < 1);
  bool isIdling = (!isStopped && speedValue < 3 && ignitionOn);
  bool stationaryOrIdle = isStopped || isIdling;

  if (!stationaryOrIdle) {
    wasStationary = false;
    theftConditionMs = 0;
    return;
  }

  if (!wasStationary) {
    wasStationary = true;
    stationarySinceMs = nowMs;
    theftConditionMs = 0;
    return;
  }

  if (nowMs - stationarySinceMs < THEFT_SETTLE_MS) return;

  int refIdx = -1;
  for (int i = 0; i < fuelSampleCount; i++) {
    if (nowMs - fuelHistory[i].tMs <= THEFT_WINDOW_MS) {
      refIdx = i;
      break;
    }
  }

  if (refIdx < 0 || refIdx >= fuelSampleCount - 1) return;

  float elapsedSec = (nowMs - fuelHistory[refIdx].tMs) / 1000.0f;
  if (elapsedSec < 1.0f) return;

  float previousFuelL = fuelHistory[refIdx].fuelLiters;
  float dropL = previousFuelL - currentFuelL;

  // A significant increase while stationary is treated as refuelling.
  if (dropL < -0.5f) {
    theftAlertActive = false;
    theftConditionMs = 0;
    stolenLitersTotal = 0.0f;
    return;
  }

  float normalIdleBurn = isIdling ? IDLE_BURN_L_PER_SEC * elapsedSec : 0.0f;
  float maximumExpectedDrop = normalIdleBurn + THEFT_NOISE_MARGIN_L;

  if (dropL > maximumExpectedDrop && dropL > THEFT_MIN_DROP_L) {
    if (theftConditionMs == 0) {
      theftConditionMs = nowMs;
    } else if (nowMs - theftConditionMs >= THEFT_CONFIRM_MS) {
      if (!theftAlertActive) stolenLitersTotal += dropL;
      theftAlertActive = true;
      Serial.print("FUEL THEFT ALERT - unexpected drop (L): ");
      Serial.println(dropL, 2);
    }
  } else {
    theftConditionMs = 0;
  }
}

void updateRangeAndBattery(unsigned long nowMs) {
  (void)nowMs;
  float soc = voltageToSoc(battVoltage);
  batteryLevel = evMode
      ? (int)roundf(soc * 100.0f)
      : (int)roundf(constrain(fuelPct, 0.0f, 100.0f));

  float rawRange = constrain(computeRawRangeKm(), 0.0f, 999.0f);

  // Initialize directly from the first real estimate. This avoids starting
  // every vehicle with an artificial 234 km range.
  if (!rangeInitialized) {
    smoothRangeKm = rawRange;
    rangeInitialized = true;
  } else {
    const float alpha = 0.22f;
    smoothRangeKm = alpha * rawRange + (1.0f - alpha) * smoothRangeKm;
  }
  rangeKm = (int)roundf(constrain(smoothRangeKm, 0.0f, 999.0f));
}

// ---------------- DRAWING HELPERS ----------------
void drawArc(int cx, int cy, int radius,
             int startAngle, int endAngle, uint16_t color) {
  for (int angle = startAngle; angle < endAngle; angle++) {
    float a1 = angle * PI / 180.0f;
    float a2 = (angle + 1) * PI / 180.0f;
    int x1 = cx + cosf(a1) * radius;
    int y1 = cy + sinf(a1) * radius;
    int x2 = cx + cosf(a2) * radius;
    int y2 = cy + sinf(a2) * radius;
    tft.drawLine(x1, y1, x2, y2, color);
  }
}

void drawGauge(int cx, int cy, int radius, int maxValue, float value,
               uint16_t color, bool decimal, const char* unit) {
  if (maxValue <= 0) return;

  tft.fillRect(cx - radius - 5, cy - radius - 5,
               radius * 2 + 10, radius * 2 + 10, BG);
  drawArc(cx, cy, radius, 135, 405, color);
  drawArc(cx, cy, radius - 5, 135, 405, GREY);

  for (int i = 0; i <= 10; i++) {
    float angle = (135.0f + i * 27.0f) * PI / 180.0f;
    int x1 = cx + cosf(angle) * (radius - 9);
    int y1 = cy + sinf(angle) * (radius - 9);
    int x2 = cx + cosf(angle) * radius;
    int y2 = cy + sinf(angle) * radius;
    tft.drawLine(x1, y1, x2, y2, WHITE);

    int tx = cx + cosf(angle) * (radius - 24);
    int ty = cy + sinf(angle) * (radius - 24);
    int label = maxValue * i / 10;
    tft.setTextColor(WHITE, BG);
    tft.drawCentreString(String(label), tx, ty - 5, 2);
  }

  value = constrain(value, 0.0f, (float)maxValue);
  float needleAngle = (135.0f + 270.0f * value / maxValue) * PI / 180.0f;
  int nx = cx + cosf(needleAngle) * (radius - 32);
  int ny = cy + sinf(needleAngle) * (radius - 32);
  tft.drawLine(cx, cy, nx, ny, CYAN);
  tft.drawLine(cx + 1, cy, nx + 1, ny, CYAN);
  tft.fillCircle(cx, cy, 6, ORANGE);
  tft.fillCircle(cx, cy, 34, 0x080F);
  tft.drawCircle(cx, cy, 36, BLUE);

  tft.setTextColor(WHITE, 0x080F);
  if (decimal) tft.drawCentreString(String(value, 1), cx, cy - 16, 4);
  else tft.drawCentreString(String((int)value), cx, cy - 16, 4);

  tft.setTextColor(CYAN, 0x080F);
  tft.drawCentreString(unit, cx, cy + 20, 2);
}

void drawRoad() {
  tft.drawLine(210, 105, 185, 245, 0x0329);
  tft.drawLine(270, 105, 295, 245, 0x0329);
  tft.drawLine(220, 105, 202, 245, GREY);
  tft.drawLine(260, 105, 278, 245, GREY);
  drawArc(240, 170, 36, 190, 350, BLUE);
  tft.fillCircle(240, 181, 29, 0x0841);
  tft.drawCircle(240, 181, 29, CYAN);
  tft.drawCircle(240, 181, 24, BLUE);
  tft.fillCircle(240, 181, 16, ORANGE);
  tft.fillCircle(240, 181, 11, YELLOW);
  tft.fillRoundRect(222, 130, 36, 48, 7, WHITE);
  tft.fillRoundRect(227, 123, 26, 23, 5, WHITE);
  tft.fillRoundRect(230, 126, 20, 13, 3, BLUE);
  tft.fillRoundRect(217, 139, 6, 15, 2, GREY);
  tft.fillRoundRect(257, 139, 6, 15, 2, GREY);
}

void drawBattery() {
  tft.fillRect(22, 276, 105, 38, BG);
  uint16_t barColor = GREEN;
  if (batteryLevel < 15) barColor = RED;
  else if (batteryLevel < 30) barColor = YELLOW;

  tft.drawRect(23, 282, 30, 14, CYAN);
  tft.fillRect(53, 286, 4, 6, CYAN);
  int barWidth = (24 * constrain(batteryLevel, 0, 100)) / 100;
  tft.fillRect(26, 285, barWidth, 8, barColor);
  tft.setTextColor(WHITE, BG);
  tft.drawString(String(batteryLevel) + "%", 63, 278, 2);
  tft.setTextColor(GREY, BG);
  if (evMode) tft.drawString(String(battVoltage, 1) + "V", 63, 296, 1);
  else tft.drawString("FUEL " + String(fuelPct, 0) + "%", 63, 296, 1);
}

void drawRangeAndTheft() {
  tft.fillRect(355, 274, 121, 42, BG);
  uint16_t rangeColor = CYAN;
  if (theftAlertActive) rangeColor = RED;
  else if (rangeKm < 30) rangeColor = ORANGE;

  tft.setTextColor(rangeColor, BG);
  tft.drawRightString(String(rangeKm) + " KM", 472, 277, 2);
  tft.setTextColor(theftAlertActive ? RED : GREY, BG);
  tft.drawRightString(theftAlertActive ? "THEFT!" : (evMode ? "EV RNG" : "FUEL RNG"), 472, 296, 1);

  if (theftAlertActive) {
    tft.fillRect(150, 44, 180, 18, RED);
    tft.setTextColor(WHITE, RED);
    tft.drawCentreString("FUEL THEFT ALERT!", 240, 46, 2);
  } else {
    tft.fillRect(150, 44, 180, 18, BG);
  }
}

void drawNavigation() {
  tft.drawLine(143, 288, 155, 276, GREY);
  tft.drawLine(155, 276, 167, 288, GREY);
  tft.drawRect(147, 288, 16, 13, GREY);
  tft.fillCircle(240, 294, 6, GREY);
  tft.drawLine(245, 294, 245, 275, GREY);
  tft.drawLine(245, 275, 254, 279, GREY);
  tft.drawCircle(326, 289, 9, GREY);
  tft.fillCircle(326, 289, 3, GREY);

  int x[] = {155, 240, 326};
  int selectedIndex = -1;
  if (selectedMenu == 0) selectedIndex = 0;
  if (selectedMenu == 2) selectedIndex = 1;
  if (selectedMenu == 3) selectedIndex = 2;
  if (selectedIndex >= 0) {
    tft.drawRoundRect(x[selectedIndex] - 20, 270, 40, 43, 12, CYAN);
  }

  tft.setTextColor(selectedMenu == 1 ? CYAN : GREY, BG);
  tft.drawCentreString("MAP", 70, 287, 2);
  tft.setTextColor(selectedMenu == 0 ? CYAN : GREY, BG);
  tft.drawCentreString("HOME", 155, 306, 1);
  tft.setTextColor(selectedMenu == 2 ? CYAN : GREY, BG);
  tft.drawCentreString("MUSIC", 240, 306, 1);
  tft.setTextColor(selectedMenu == 3 ? CYAN : GREY, BG);
  tft.drawCentreString("SET", 326, 306, 1);
}

// ---------------- CLOCK (FIXED MINUTE/HOUR ROLLOVER) ----------------
void drawClock() {
  unsigned long elapsedSeconds = (millis() - clockStart) / 1000UL;
  unsigned long startSeconds = (12UL * 3600UL) + (59UL * 60UL);
  unsigned long daySeconds = (startSeconds + elapsedSeconds) % 86400UL;
  int hours = daySeconds / 3600UL;
  int minutes = (daySeconds / 60UL) % 60UL;
  int seconds = daySeconds % 60UL;

  char timeText[12];
  snprintf(timeText, sizeof(timeText), "%02d:%02d:%02d", hours, minutes, seconds);
  tft.fillRect(190, 4, 100, 38, BG);
  tft.setTextColor(WHITE, BG);
  tft.drawCentreString(timeText, 240, 5, 4);
}

void drawHeader() {
  tft.setTextColor(GREY, BG);
  tft.drawCentreString(dummyDate, 105, 12, 2);
  drawClock();
  tft.setTextColor(GREY, BG);
  tft.drawCentreString(String(temperature) + "C", 375, 12, 2);
  drawArc(240, -90, 215, 20, 160, BLUE);
}

void drawHome() {
  tft.fillScreen(BG);
  drawHeader();
  drawGauge(105, 170, 78, 200, speedDisplayValue, CYAN, false, "KM/H");
  drawGauge(375, 170, 78, 10, rpmDisplayValue, PURPLE, true, "x1000 RPM");
  drawRoad();
  drawBattery();
  drawRangeAndTheft();
  drawNavigation();
  tft.setTextColor(CYAN, BG);
  tft.drawCentreString("12345 KM", 105, 252, 2); // Placeholder odometer.
}

void drawSettingsTelemetry() {
  if (!menuOpened || selectedMenu != 3) return;

  tft.fillRect(20, 105, 440, 125, BG);
  tft.setTextColor(WHITE, BG);
  tft.drawCentreString("MODE: " + String(evMode ? "EV" : "FUEL / ICE"), 240, 112, 2);
  tft.drawCentreString("FUEL: " + String(fuelPct, 1) + "%", 240, 145, 2);
  tft.drawCentreString("BATTERY: " + String(battVoltage, 1) + " V  (" + String(batteryLevel) + "%)", 240, 172, 2);
  tft.drawCentreString("ESTIMATED RANGE: " + String(rangeKm) + " KM", 240, 199, 2);
  tft.setTextColor(theftAlertActive ? RED : GREEN, BG);
  tft.drawCentreString(theftAlertActive
      ? "THEFT ALERT - CHECK FUEL LEVEL"
      : "FUEL STATUS: NORMAL", 240, 226, 2);
}

// Bluetooth callbacks update this buffer. Only the main loop draws to the TFT.
portMUX_TYPE navigationMux = portMUX_INITIALIZER_UNLOCKED;
char navigationFrame[21] = {};
char displayedNavigationFrame[21] = {};
unsigned long navigationUpdatedAt = 0;
constexpr unsigned long NAVIGATION_TIMEOUT_MS = 12000;

void drawNavigation(bool force) {
  char frame[21] = {};
  portENTER_CRITICAL(&navigationMux);
  const unsigned long now = millis();
  if (now - navigationUpdatedAt < NAVIGATION_TIMEOUT_MS) {
    memcpy(frame, navigationFrame, sizeof(frame));
  }
  portEXIT_CRITICAL(&navigationMux);

  if (!force && strcmp(frame, displayedNavigationFrame) == 0) return;
  memcpy(displayedNavigationFrame, frame, sizeof(frame));
  tft.fillRect(0, 90, 480, 165, BG);
  tft.setTextColor(WHITE, BG);
  if (!frame[0]) {
    tft.drawCentreString("Start a route in COCKPITX", 240, 150, 4);
    return;
  }

  const char* instruction = "CONTINUE";
  switch (frame[1]) {
    case 'L': instruction = "TURN LEFT"; break;
    case 'R': instruction = "TURN RIGHT"; break;
    case 'U': instruction = "MAKE A U-TURN"; break;
    case 'A': instruction = "DESTINATION AHEAD"; break;
  }
  tft.drawCentreString(instruction, 240, 108, 4);
  if (frame[1] != 'A') {
    char meters[6] = {};
    memcpy(meters, frame + 2, 5);
    const unsigned long distance = strtoul(meters, nullptr, 10);
    const String distanceLabel = distance >= 1000
        ? String(distance / 1000.0f, 1) + " km"
        : String(distance) + " m";
    tft.drawCentreString("STEP: " + distanceLabel, 240, 151, 4);
  }
  tft.drawCentreString(frame + 7, 240, 207, 4);
}

// ---------------- MENU PAGES ----------------
void openMenuPage(int option) {
  option = constrain(option, 0, 3);
  tft.fillScreen(BG);
  tft.setTextColor(CYAN, BG);
  tft.drawCentreString(menuItems[option], 240, 40, 4);
  tft.drawFastHLine(30, 80, 420, BLUE);
  tft.setTextColor(WHITE, BG);

  switch (option) {
    case 0:
      drawHome();
      return;

    case 1:
      drawNavigation(true);
      break;

    case 2:
      tft.drawCentreString("MUSIC PLAYER", 240, 130, 4);
      tft.drawCentreString("AUDIO NOT CONNECTED", 240, 180, 2);
      break;

    case 3:
      drawSettingsTelemetry();
      break;
  }

  tft.setTextColor(YELLOW, BG);
  tft.drawCentreString("ROTATE KNOB TO RETURN HOME", 240, 275, 2);
}

const char* TELEMETRY_SERVICE = "0000A000-0000-1000-8000-00805F9B34FB";
const char* TELEMETRY_NOTIFY = "0000A001-0000-1000-8000-00805F9B34FB";
const char* NAVIGATION_WRITE = "0000A005-0000-1000-8000-00805F9B34FB";
BLECharacteristic* telemetryNotify = nullptr;

class DashboardNavigationCallbacks : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic* characteristic) override {
    const auto value = characteristic->getValue();
    const size_t length = value.length();
    const char* data = value.c_str();
    const bool clear = length == 2 && data[0] == 'N' && data[1] == '0';
    if (!clear) {
      if (length < 7 || length > 20 || data[0] != 'N' ||
          data[1] == '\0' || !strchr("ALRSU", data[1])) return;
      for (size_t i = 2; i < 7; i++) {
        if (data[i] < '0' || data[i] > '9') return;
      }
      for (size_t i = 7; i < length; i++) {
        if (data[i] < ' ' || data[i] > '~') return;
      }
    }

    portENTER_CRITICAL(&navigationMux);
    memset(navigationFrame, 0, sizeof(navigationFrame));
    if (!clear) memcpy(navigationFrame, data, length);
    navigationUpdatedAt = millis();
    portEXIT_CRITICAL(&navigationMux);
  }
};

class DashboardBleCallbacks : public BLEServerCallbacks {
  void onDisconnect(BLEServer* server) override {
    portENTER_CRITICAL(&navigationMux);
    navigationFrame[0] = '\0';
    portEXIT_CRITICAL(&navigationMux);
    server->getAdvertising()->start();
  }
};

void startTelemetryBle() {
  BLEDevice::init("COCKPITX Dashboard");
  BLEServer* server = BLEDevice::createServer();
  server->setCallbacks(new DashboardBleCallbacks());
  BLEService* service = server->createService(TELEMETRY_SERVICE);
  telemetryNotify = service->createCharacteristic(
      TELEMETRY_NOTIFY, BLECharacteristic::PROPERTY_NOTIFY);
  telemetryNotify->addDescriptor(new BLE2902());
  BLECharacteristic* navigationWrite = service->createCharacteristic(
      NAVIGATION_WRITE, BLECharacteristic::PROPERTY_WRITE);
  navigationWrite->setCallbacks(new DashboardNavigationCallbacks());
  service->start();

  BLEAdvertising* advertising = server->getAdvertising();
  advertising->addServiceUUID(TELEMETRY_SERVICE);
  advertising->setScanResponse(true);
  advertising->start();
}

void publishTelemetry() {
  if (!telemetryNotify || !telemetryValid || !isfinite(fuelPct) || !isfinite(battVoltage)) return;

  // Speed, tenths of a fuel percent, tenths of a volt, and status flags.
  // The longest frame is 16 bytes, within the default BLE notification limit.
  unsigned flags = (theftAlertActive ? 1 : 0) | (evMode ? 2 : 0) | (ignitionOn ? 4 : 0);
  char payload[17];
  int length = snprintf(payload, sizeof(payload), "@%u,%u,%u,%u",
      (unsigned)speedValue, (unsigned)lroundf(fuelPct * 10),
      (unsigned)lroundf(battVoltage * 10), flags);
  if (length <= 0 || length >= (int)sizeof(payload)) return;

  telemetryNotify->setValue(reinterpret_cast<uint8_t*>(payload), (size_t)length);
  telemetryNotify->notify();
}

// ---------------- SETUP ----------------
void setup() {
  Serial.begin(115200);
  delay(200);

  tft.init();
  tft.setRotation(1);
  tft.fillScreen(BG);

  clockStart = millis();
  lastClockUpdate = millis();

  WiFi.mode(WIFI_STA);
  WiFi.disconnect();

  esp_err_t channelResult = esp_wifi_set_channel(1, WIFI_SECOND_CHAN_NONE);
  if (channelResult != ESP_OK) {
    Serial.printf("Could not set Wi-Fi channel: %d\n", channelResult);
  }

  Serial.print("Dashboard MAC: ");
  Serial.println(WiFi.macAddress());
  Serial.println("Receiver Wi-Fi channel: 1");
  Serial.printf("Expected ESP-NOW packet size: %u bytes\n", (unsigned)sizeof(DashboardData));

  if (esp_now_init() != ESP_OK) {
    Serial.println("ESP-NOW initialization failed");
    tft.setTextColor(RED, BG);
    tft.drawCentreString("ESP-NOW INIT FAILED", 240, 150, 2);
    return;
  }

  esp_err_t callbackResult = esp_now_register_recv_cb(onDataReceived);
  if (callbackResult != ESP_OK) {
    Serial.printf("ESP-NOW callback registration failed: %d\n", callbackResult);
    return;
  }

  drawHome();
  startTelemetryBle();
  Serial.println("DASHBOARD READY - waiting for transmitter packets");
}

// ---------------- MAIN LOOP ----------------
void loop() {
  unsigned long nowMs = millis();
  bool gotPacket = false;
  DashboardData packetCopy;

  // Safely take a complete copy of the latest received packet.
  portENTER_CRITICAL(&packetMux);
  if (packetReady) {
    memcpy(&packetCopy, &latestPacket, sizeof(DashboardData));
    packetReady = false;
    gotPacket = true;
  }
  portEXIT_CRITICAL(&packetMux);

  if (gotPacket) {
    speedValue = constrain((int)packetCopy.speed, 0, 200);
    if (!rangeInitialized) speedDisplayValue = (float)speedValue;
    selectedMenu = constrain((int)packetCopy.menu, 0, 3);
    fuelPct = constrain(packetCopy.fuelPct, 0.0f, 100.0f);
    battVoltage = constrain(packetCopy.battVoltage, 0.0f, 600.0f);
    evMode = packetCopy.evMode;
    ignitionOn = packetCopy.ignitionOn;
    telemetryValid = true;
    lastPacketAt = nowMs;

    if (lastMenu == -1 || selectedMenu != lastMenu) {
      lastMenu = selectedMenu;
      menuChangedAt = nowMs;
      menuOpened = false;

      // HOME is a live dashboard and must never enter the frozen
      // five-second auto-open state. Other pages open after 5 seconds.
      menuStarted = (selectedMenu != 0);
      drawHome();
    }
  }

  // Detect a lost transmitter. Do not keep presenting old telemetry as live.
  if (telemetryValid && nowMs - lastPacketAt > PACKET_TIMEOUT_MS) {
    telemetryValid = false;
    theftConditionMs = 0;
    wasStationary = false;
    Serial.println("WARNING: ESP-NOW telemetry timeout");
  }

  // Telemetry calculations and theft monitoring run regardless of menu page.
  if (nowMs - lastTelemetryUpdate >= TELEMETRY_UPDATE_MS) {
    lastTelemetryUpdate = nowMs;

    if (telemetryValid) {
      int previousRange = rangeKm;
      int previousBattery = batteryLevel;
      bool previousTheft = theftAlertActive;

      updateRangeAndBattery(nowMs);
      updateFuelTheftDetection(nowMs);
      publishTelemetry();

      if (!menuOpened && selectedMenu == 0) {
        if (rangeKm != previousRange || theftAlertActive != previousTheft) {
          drawRangeAndTheft();
        }
        if (batteryLevel != previousBattery) drawBattery();
      }
    }
  }

  // Clock is updated on the home screen only.
  if (!menuOpened && selectedMenu == 0 &&
      nowMs - lastClockUpdate >= 1000) {
    lastClockUpdate = nowMs;
    drawClock();
  }

  // Update speed and simulated RPM gauge on the home screen.
  if (selectedMenu == 0 && !menuOpened &&
      nowMs - lastGaugeUpdate >= 50) {
    lastGaugeUpdate = nowMs;

    // Smooth the needle movement so the gauges visibly sweep instead
    // of jumping abruptly between potentiometer readings.
    const float speedAlpha = 0.35f;
    speedDisplayValue += (speedValue - speedDisplayValue) * speedAlpha;

    float targetRpm = speedValue / 20.0f; // Simulated RPM, not real engine RPM.
    const float rpmAlpha = 0.35f;
    rpmDisplayValue += (targetRpm - rpmDisplayValue) * rpmAlpha;
    rpmValue = rpmDisplayValue;

    if (fabsf(speedDisplayValue - speedValue) < 0.5f) {
      speedDisplayValue = (float)speedValue;
    }
    if (fabsf(rpmDisplayValue - targetRpm) < 0.03f) {
      rpmDisplayValue = targetRpm;
    }

    drawGauge(105, 170, 78, 200, speedDisplayValue, CYAN, false, "KM/H");
    drawGauge(375, 170, 78, 10, rpmDisplayValue, PURPLE, true, "x1000 RPM");
  }

  if (menuOpened && selectedMenu == 1) drawNavigation(false);

  // Refresh live values on the SETTINGS page without stopping monitoring.
  if (menuOpened && selectedMenu == 3 &&
      nowMs - lastSettingsUpdate >= SETTINGS_UPDATE_MS) {
    lastSettingsUpdate = nowMs;
    drawSettingsTelemetry();
  }

  // Open selected page after the menu value remains unchanged for 5 seconds.
  if (menuStarted && !menuOpened && selectedMenu != 0 &&
      nowMs - menuChangedAt >= AUTO_SELECT_MS) {
    menuOpened = true;
    openMenuPage(selectedMenu);
    Serial.print("AUTO SELECTED: ");
    Serial.println(menuItems[selectedMenu]);
  }

  delay(10);
}

/*
  TRANSMITTER REQUIREMENTS
  -----------------------
  The transmitter sketch supplied alongside this file sends this exact structure:

  typedef struct __attribute__((packed)) {
    uint16_t magic;
    uint16_t speed;
    uint8_t menu;
    float fuelPct;
    float battVoltage;
    bool evMode;
    bool ignitionOn;
  } DashboardData;

  Set packet.magic = 0xC0C1 and send sizeof(DashboardData) (15 bytes).
  The transmitter must use Wi-Fi channel 1, matching this receiver.

  TFT_eSPI REQUIREMENTS
  ---------------------
  In the TFT_eSPI setup selected by User_Setup_Select.h, configure:
  #define ILI9488_DRIVER
  #define TFT_PARALLEL_8_BIT
  #define TFT_CS   22
  #define TFT_DC   21
  #define TFT_RST  16
  #define TFT_WR   17
  #define TFT_RD    4
  #define TFT_D0   13
  #define TFT_D1   14
  #define TFT_D2   27
  #define TFT_D3   26
  #define TFT_D4   25
  #define TFT_D5   23
  #define TFT_D6   19
  #define TFT_D7   18

  ESP32 Arduino core compatibility:
  This sketch uses the core 3.x callback signature. If using core 2.x,
  replace the callback declaration with:
  void onDataReceived(const uint8_t *mac, const uint8_t *incomingData, int len)
  and remove the unused info parameter.
*/
