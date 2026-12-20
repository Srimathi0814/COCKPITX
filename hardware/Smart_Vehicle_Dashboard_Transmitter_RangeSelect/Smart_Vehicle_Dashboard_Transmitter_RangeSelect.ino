/*
  Smart Vehicle Dashboard - ESP32 transmitter
  Four separate potentiometers:
    Speed   -> GPIO34
    Menu    -> GPIO35
    Fuel    -> GPIO32
    Battery -> GPIO33

  All potentiometers:
    One outer pin -> 3.3V
    Other outer pin -> GND
    Middle pin (wiper) -> assigned GPIO

  IMPORTANT:
  - This packet exactly matches Smart_Vehicle_Dashboard_Receiver_Fixed.ino.
  - Both ESP32 boards must use ESP-NOW Wi-Fi channel 1.
  - Set USE_LORA to 1 to pair with the RangeRPM LoRa receiver.
*/

#include <Arduino.h>
#define USE_LORA 0
#if USE_LORA
#include <SPI.h>
#include <LoRa.h>
#else
#include <WiFi.h>
#include <esp_now.h>
#include <esp_wifi.h>
#endif

// -------- POTENTIOMETER PINS --------
#define SPEED_POT    34
#define MENU_POT     35
#define FUEL_POT     32
#define BATTERY_POT  33

// -------- DEMO MODE --------
const bool DEMO_IGNITION_ON = true;

const uint8_t broadcastAddress[] = {
  0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF
};

const uint16_t PACKET_MAGIC = 0xC0C1;
const int MENU_COUNT = 4;
const unsigned long SEND_INTERVAL_MS = USE_LORA ? 5000 : 100;
bool radioReady = false;

typedef struct __attribute__((packed)) {
  uint16_t magic;
  uint16_t speed;
  uint8_t menu;
  float fuelPct;
  float battVoltage;
  bool evMode;
  bool ignitionOn;
} DashboardData;

static_assert(sizeof(DashboardData) == 15,
              "Packet must be exactly 15 bytes to match the receiver");

DashboardData dataPacket = {};
unsigned long lastSendMs = 0;

// The range source follows the potentiometer the user most recently changes:
// fuel pot movement selects FUEL mode; battery pot movement selects EV mode.
bool activeEvMode = false;
int fuelModeReferenceRaw = -1;
int batteryModeReferenceRaw = -1;
const int MODE_CHANGE_THRESHOLD = 80; // Ignore small ADC noise.

// Average several ADC readings to reduce potentiometer jitter.
int readPotAverage(uint8_t pin) {
  uint32_t total = 0;
  const int samples = 8;

  for (int i = 0; i < samples; i++) {
    total += analogRead(pin);
    delayMicroseconds(300);
  }

  return (int)(total / samples);
}

void setup() {
  Serial.begin(115200);
  delay(300);

  analogReadResolution(12);

  pinMode(SPEED_POT, INPUT);
  pinMode(MENU_POT, INPUT);
  pinMode(FUEL_POT, INPUT);
  pinMode(BATTERY_POT, INPUT);

#if USE_LORA
  SPI.begin(18, 19, 23, 5);
  LoRa.setPins(5, 14, 26);
  if (!LoRa.begin(433E6)) {
    Serial.println("LoRa initialization failed");
    return;
  }
  LoRa.enableCrc();
#else
  WiFi.mode(WIFI_STA);
  WiFi.disconnect();

  esp_err_t channelResult =
      esp_wifi_set_channel(1, WIFI_SECOND_CHAN_NONE);

  Serial.print("Transmitter MAC: ");
  Serial.println(WiFi.macAddress());

  if (channelResult != ESP_OK) {
    Serial.printf("Could not set Wi-Fi channel: %d\n", channelResult);
  }

  if (esp_now_init() != ESP_OK) {
    Serial.println("ESP-NOW initialization failed");
    return;
  }

  esp_now_peer_info_t peerInfo = {};
  memcpy(peerInfo.peer_addr, broadcastAddress, 6);
  peerInfo.channel = 1;
  peerInfo.encrypt = false;

  if (esp_now_add_peer(&peerInfo) != ESP_OK) {
    Serial.println("Broadcast peer addition failed");
    return;
  }

#endif
  radioReady = true;
  dataPacket.magic = PACKET_MAGIC;
  dataPacket.ignitionOn = DEMO_IGNITION_ON;

  Serial.println();
  Serial.println("FOUR-POT TRANSMITTER READY");
  Serial.println("GPIO34 = Speed | GPIO35 = Menu");
  Serial.println("GPIO32 = Fuel  | GPIO33 = Battery");
  Serial.println("Turning Fuel pot selects fuel range; turning Battery pot selects EV range.");
  Serial.printf("Packet size: %u bytes\n", (unsigned)sizeof(dataPacket));
}

void loop() {
  if (!radioReady) {
    delay(100);
    return;
  }

  // 1) Speed pot: 0..4095 -> 0..200 km/h
  int speedRaw = readPotAverage(SPEED_POT);
  dataPacket.speed =
      (uint16_t)constrain(map(speedRaw, 0, 4095, 0, 200), 0, 200);

  // 2) Menu pot: four stable regions -> HOME / MAP / MUSIC / SETTINGS
  int menuRaw = readPotAverage(MENU_POT);
  int menuValue = (menuRaw * MENU_COUNT) / 4096;
  dataPacket.menu = (uint8_t)constrain(menuValue, 0, MENU_COUNT - 1);

  // 3) Fuel pot: 0..4095 -> 0..100 percent.
  int fuelRaw = readPotAverage(FUEL_POT);
  dataPacket.fuelPct =
      (float)constrain(map(fuelRaw, 0, 4095, 0, 100), 0, 100);

  // 4) Battery pot: 0..4095 -> 300..420 V (0..100% SOC model).
  int batteryRaw = readPotAverage(BATTERY_POT);
  dataPacket.battVoltage =
      300.0f + ((float)constrain(batteryRaw, 0, 4095) * 120.0f / 4095.0f);

  // Select the range being displayed based on which dedicated pot moved.
  // Once selected, the mode stays selected until the other pot is adjusted.
  if (fuelModeReferenceRaw < 0) fuelModeReferenceRaw = fuelRaw;
  if (batteryModeReferenceRaw < 0) batteryModeReferenceRaw = batteryRaw;

  if (abs(fuelRaw - fuelModeReferenceRaw) >= MODE_CHANGE_THRESHOLD) {
    activeEvMode = false;
    fuelModeReferenceRaw = fuelRaw;
  }
  if (abs(batteryRaw - batteryModeReferenceRaw) >= MODE_CHANGE_THRESHOLD) {
    activeEvMode = true;
    batteryModeReferenceRaw = batteryRaw;
  }

  dataPacket.evMode = activeEvMode;
  dataPacket.ignitionOn = DEMO_IGNITION_ON;

  if (millis() - lastSendMs >= SEND_INTERVAL_MS) {
    lastSendMs = millis();

#if USE_LORA
    if (LoRa.beginPacket()) {
      LoRa.write(reinterpret_cast<const uint8_t*>(&dataPacket), sizeof(dataPacket));
      LoRa.endPacket(true);
    }
#else
    esp_err_t result = esp_now_send(
        broadcastAddress,
        (const uint8_t *)&dataPacket,
        sizeof(dataPacket)
    );

    if (result != ESP_OK) {
      Serial.printf("ESP-NOW send error: %d\n", result);
    }
#endif

    Serial.printf(
      "Speed: %u km/h | Menu: %u | Fuel: %.0f%% | Battery: %.1f V | Mode: %s\n",
      dataPacket.speed,
      dataPacket.menu,
      dataPacket.fuelPct,
      dataPacket.battVoltage,
      dataPacket.evMode ? "EV" : "FUEL"
    );
  }

  delay(10);
}
