#include <SPI.h>
#include <LoRa.h>
#include <BLEDevice.h>
#include <BLE2902.h>
#include <math.h>

constexpr int SS_PIN = 5;
constexpr int RST_PIN = 14;
constexpr int DIO0_PIN = 26;

struct __attribute__((packed)) DashboardData {
  uint16_t magic;
  uint16_t speed;
  uint8_t menu;
  float fuelPct;
  float battVoltage;
  uint8_t evMode;
  uint8_t ignitionOn;
};
static_assert(sizeof(DashboardData) == 15, "Unexpected packet size");
bool radioReady = false;

const char* TELEMETRY_SERVICE = "0000A000-0000-1000-8000-00805F9B34FB";
const char* TELEMETRY_NOTIFY = "0000A001-0000-1000-8000-00805F9B34FB";
BLECharacteristic* telemetryNotify = nullptr;

class DashboardBleCallbacks : public BLEServerCallbacks {
  void onDisconnect(BLEServer* server) override {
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
  service->start();

  BLEAdvertising* advertising = server->getAdvertising();
  advertising->addServiceUUID(TELEMETRY_SERVICE);
  advertising->setScanResponse(true);
  advertising->start();
}


void setup() {
  Serial.begin(115200);
  SPI.begin(18, 19, 23, SS_PIN);
  LoRa.setPins(SS_PIN, RST_PIN, DIO0_PIN);
  if (!LoRa.begin(433E6)) {
    Serial.println("LoRa initialization failed");
    return;
  }
  LoRa.enableCrc();
  startTelemetryBle();
  radioReady = true;
}

void loop() {
  if (!radioReady) {
    delay(100);
    return;
  }

  const int packetSize = LoRa.parsePacket();
  if (packetSize <= 0) {
    delay(5);
    return;
  }
  DashboardData packet = {};
  auto* bytes = reinterpret_cast<uint8_t*>(&packet);
  size_t received = 0;
  while (LoRa.available() && received < sizeof(packet)) {
    const int value = LoRa.read();
    if (value < 0) break;
    bytes[received++] = static_cast<uint8_t>(value);
  }
  while (LoRa.available()) LoRa.read();

  if (packetSize != sizeof(packet) || received != sizeof(packet) ||
      packet.magic != 0xC0C1 || packet.menu > 3 || packet.speed > 200 ||
      !isfinite(packet.fuelPct) || packet.fuelPct < 0 || packet.fuelPct > 100 ||
      !isfinite(packet.battVoltage) || packet.battVoltage < 0 || packet.battVoltage > 600 ||
      packet.evMode > 1 || packet.ignitionOn > 1) return;

  const unsigned flags = (packet.evMode ? 2 : 0) | (packet.ignitionOn ? 4 : 0);
  char frame[17];
  const int length = snprintf(frame, sizeof(frame), "@%u,%u,%u,%u",
      (unsigned)packet.speed, (unsigned)lroundf(packet.fuelPct * 10),
      (unsigned)lroundf(packet.battVoltage * 10), flags);
  if (length <= 0 || length >= (int)sizeof(frame)) return;

  telemetryNotify->setValue(reinterpret_cast<uint8_t*>(frame), (size_t)length);
  telemetryNotify->notify();
  Serial.printf("%s | RSSI %d dBm | SNR %.1f dB\n", frame, LoRa.packetRssi(), LoRa.packetSnr());
}