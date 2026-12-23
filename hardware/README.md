# COCKPITX ESP32 dashboard

Open each sketch from its own folder in Arduino IDE. Use the ESP32 Arduino core 3.x and configure TFT_eSPI for the receiver's ILI9488 display using the pin reference in the receiver sketch.

1. Flash `Smart_Vehicle_Dashboard_Transmitter_RangeSelect` to the ESP32 connected to the potentiometers. Moving the fuel or battery pot selects the corresponding range mode.
2. With the default `USE_LORA = 0`, flash `Smart_Vehicle_Dashboard_Receiver_Fixed` to the ESP32 connected to the TFT. The two boards use ESP-NOW on channel 1.
3. For the LoRa setup, install the Arduino LoRa library, set `USE_LORA = 1` on the transmitter, and flash `Smart_Vehicle_Dashboard_Receiver_RangeRPM` to the receiving ESP32. Both boards need compatible SX127x radios with matching frequency and radio settings. The sketches use SPI SCK 18, MISO 19, MOSI 23, CS 5, reset 14, and DIO0 26. Set both radios to the frequency permitted for your hardware and region before transmitting.
4. Open a native COCKPITX build, tap **Scan**, and connect to **COCKPITX Dashboard**. Turn the pots to confirm the readings and range mode update. Turn off the transmitter to check that the app stops showing the readings as live.

The LoRa receiver displays packet diagnostics over serial and forwards received telemetry over Bluetooth. The on-wire packet carries speed, menu, fuel percentage, pack voltage, EV mode, and ignition. It contains no RPM measurement. The TFT ESP-NOW receiver still handles its own fuel theft detection.

The receiver sends one complete BLE notification per sample on characteristic `0000A001-0000-1000-8000-00805F9B34FB`. The format is `@speed,fuelTenths,packVoltageTenths,flags`. Flag bits 0, 1, and 2 represent fuel theft, EV mode, and ignition respectively. For example, `@72,780,3800,4` means 72 km/h, 78% fuel, 380 V pack voltage, and ignition on.

Navigation uses the phone or browser location. These sketches do not supply GPS coordinates. Android builds without a Maps SDK key and the browser preview use OpenStreetMap street tiles. To enable the Google Maps layer on Android, set `GOOGLE_MAPS_ANDROID_API_KEY` before building and restrict the key to the app package and signing certificate.

To see route guidance on the ILI9488 display, flash the updated ESP-NOW TFT receiver, connect the native COCKPITX app over Bluetooth, and select **MAP** with the menu potentiometer. Start a route inside COCKPITX. The TFT mirrors the current maneuver, step distance, and a short road or destination label. Tap the turn card in the app to advance a step. Stopping a route or losing Bluetooth clears the displayed turn. Use the COCKPITX route preview for a fuel station to feed the TFT. Google Maps navigation runs in a separate app. The LoRa receiver sketch outputs to serial and has no TFT driver.
