# COCKPITX ESP32 dashboard

Open each sketch from its own folder in Arduino IDE. Use the ESP32 Arduino core 3.x and configure TFT_eSPI for the receiver's ILI9488 display using the pin reference in the receiver sketch.

1. Flash the `Smart_Vehicle_Dashboard_Transmitter_4Pots` sketch to the ESP32 connected to the potentiometers. It sends speed, menu, fuel, battery pack voltage, and status over ESP-NOW on channel 1.
2. Flash `Smart_Vehicle_Dashboard_Receiver_Fixed` to the ESP32 connected to the display. It receives the original ESP-NOW packet and advertises as **COCKPITX Dashboard** over BLE.
3. Open a native COCKPITX development or preview build on your phone. Tap **Scan**, connect to **COCKPITX Dashboard**, and turn the speed, fuel, and battery pots to confirm the readings update. Turn off the transmitter to confirm the app detects stale data.

The receiver sends one complete BLE notification per sample on characteristic `0000A001-0000-1000-8000-00805F9B34FB`. The format is `@speed,fuelTenths,packVoltageTenths,flags`. Flag bits 0, 1, and 2 represent fuel theft, EV mode, and ignition respectively. For example, `@72,780,3800,4` means 72 km/h, 78% fuel, 380 V pack voltage, and ignition on.

Navigation uses the phone or browser location. These sketches do not supply GPS coordinates. Android builds without a Maps SDK key and the browser preview use OpenStreetMap street tiles. To enable the Google Maps layer on Android, set `GOOGLE_MAPS_ANDROID_API_KEY` before building and restrict the key to the app package and signing certificate.
