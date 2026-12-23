import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Platform } from 'react-native';
import { DataSourceStatus } from '../constants/BLEConfig';
import { DefaultSettings, validateThresholdSettings } from '../constants/Thresholds';
import BLEService from '../services/BLEService';
import SimulationService from '../services/SimulationService';
import NotificationService from '../services/NotificationService';
import LocationService from '../services/LocationService';
import JourneyService from '../services/JourneyService';
import StorageService from '../storage/StorageService';
import {
  AlertCategories,
  AlertSeverities,
  buildAlertsFromTelemetry,
  buildSystemAlert,
  createEmptyTelemetry,
  deriveVehicleMetrics,
} from '../services/VehicleDataService';

const CockpitContext = createContext(null);

export function CockpitProvider({ children }) {
  const [initialized, setInitialized] = useState(false);
  const [settings, setSettings] = useState(DefaultSettings);
  const [pairedDevice, setPairedDevice] = useState(null);

  // BLE state
  const [connectionStatus, setConnectionStatus] = useState(DataSourceStatus.DISCONNECTED);
  const [connectedDevice, setConnectedDevice] = useState(null);
  const [bleDevices, setBleDevices] = useState([]);
  const [isScanning, setIsScanning] = useState(false);
  const [bleError, setBleError] = useState(null);
  const [bleWarning, setBleWarning] = useState(null);

  // Simulation vs Live Telemetry
  const [isSimulationMode, setIsSimulationMode] = useState(false);
  const [telemetry, setTelemetry] = useState(() => createEmptyTelemetry(DataSourceStatus.DISCONNECTED));
  const [fuelHistory, setFuelHistory] = useState([]);
  const [voltageHistory, setVoltageHistory] = useState([]);
  const [lastSensorUpdateAt, setLastSensorUpdateAt] = useState(null);

  // Alerts & Notifications
  const [alerts, setAlerts] = useState([]);

  // Location & Navigation
  const [currentLocation, setCurrentLocation] = useState(null);
  const [locationLabel, setLocationLabel] = useState('Location pending...');
  const [locationError, setLocationError] = useState(null);
  const [nearbyStations, setNearbyStations] = useState([]);
  const [stationsLoading, setStationsLoading] = useState(false);
  const [stationsError, setStationsError] = useState(null);
  const [offlineJourneyMode, setOfflineJourneyMode] = useState(false);
  const [savedJourneys, setSavedJourneys] = useState([]);
  const [activeNavigation, setActiveNavigation] = useState(null);
  const dashboardNavigationFrame = JourneyService.encodeDashboardNavigation(activeNavigation);

  useEffect(() => {
    if (!connectedDevice) return;

    let timer;
    let cancelled = false;
    const send = async () => {
      await BLEService.sendCommand(dashboardNavigationFrame);
      if (!cancelled && dashboardNavigationFrame !== 'N0') timer = setTimeout(send, 4000);
    };
    send();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [connectedDevice, dashboardNavigationFrame]);

  // SOS Full-Screen state
  const [sosState, setSosState] = useState({
    active: false,
    isSimulated: false,
    reason: null,
    triggeredAt: null,
    dispatchStatus: null, // null | 'INITIATED' | 'FAILED' | 'CANCELLED'
    dispatchDetail: null,
  });

  // Refs for callbacks avoiding stale closures
  const settingsRef = useRef(settings);
  const alertsRef = useRef(alerts);
  const locationRef = useRef({ coords: currentLocation, label: locationLabel });
  const sosSentLockRef = useRef(false);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    alertsRef.current = alerts;
  }, [alerts]);

  useEffect(() => {
    locationRef.current = { coords: currentLocation, label: locationLabel };
  }, [currentLocation, locationLabel]);

  const appendAlerts = useCallback(async (newAlerts) => {
    if (!newAlerts || newAlerts.length === 0) return;
    setAlerts((prev) => {
      const updated = [...newAlerts, ...prev].slice(0, 100);
      StorageService.saveAlerts(updated);
      return updated;
    });
    for (const alert of newAlerts) {
      await NotificationService.dispatchAlertFeedback(alert, settingsRef.current);
    }
  }, []);

  const triggerSOS = useCallback(
    ({ isSimulated = false, reason = 'Impact / Crash sensor event' } = {}) => {
      sosSentLockRef.current = false;
      setSosState({
        active: true,
        isSimulated,
        reason,
        triggeredAt: new Date().toISOString(),
        dispatchStatus: null,
        dispatchDetail: null,
      });

      const alert = buildSystemAlert({
        category: AlertCategories.ACCIDENT,
        title: 'Accident Alert',
        description: isSimulated
          ? 'Simulated crash event triggered SOS emergency countdown.'
          : 'ESP32 crash sensor triggered emergency SOS workflow.',
        severity: AlertSeverities.CRITICAL,
        location: locationRef.current.label || 'Unknown location',
        coordinates: locationRef.current.coords,
        conditionKey: `ACCIDENT_${Date.now()}`,
        existingAlerts: alertsRef.current,
        isSimulated,
        isDemoFeature: isSimulated,
      });
      if (alert) appendAlerts([alert]);
    },
    [appendAlerts]
  );

  // Load persisted data on startup
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedSettings, loadedDevice, loadedAlerts, loadedHistory, loadedJourneys, loadedOfflineMode] =
        await Promise.all([
          StorageService.loadSettings(),
          StorageService.loadPairedDevice(),
          StorageService.loadAlerts(),
          StorageService.loadTelemetryHistory(),
          StorageService.loadJourneys(),
          StorageService.loadOfflineJourneyMode(),
        ]);

      if (!mounted) return;
      setSettings(loadedSettings);
      setPairedDevice(loadedDevice);
      setAlerts(loadedAlerts);
      setFuelHistory(loadedHistory.fuel);
      setVoltageHistory(loadedHistory.voltage);
      setSavedJourneys(loadedJourneys);
      setOfflineJourneyMode(loadedOfflineMode);
      setInitialized(true);

      NotificationService.requestPermissions();

      // Fetch current GPS silently if already permitted
      LocationService.getCurrentLocation().then((locRes) => {
        if (!mounted) return;
        if (locRes.ok) {
          setCurrentLocation(locRes.coords);
          setLocationLabel(locRes.label);
          setLocationError(null);
        } else {
          setLocationError(locRes.error);
        }
      });
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Subscribe to BLE Service events
  useEffect(() => {
    const unsub = BLEService.subscribe((event) => {
      if (event.type === 'STATUS') {
        setConnectionStatus(event.status);
      } else if (event.type === 'CONNECTED') {
        SimulationService.stop();
        setIsSimulationMode(false);
        setConnectionStatus(DataSourceStatus.LIVE_BLE);
        setConnectedDevice(event.device);
        setBleError(null);
        setPairedDevice({
          id: event.device.id,
          name: event.device.name,
          lastConnectedAt: new Date().toISOString(),
        });
        StorageService.savePairedDevice({
          id: event.device.id,
          name: event.device.name,
          lastConnectedAt: new Date().toISOString(),
        });

        const alert = buildSystemAlert({
          category: AlertCategories.BLE,
          title: 'ESP32 Connected',
          description: `Live BLE telemetry active with ${event.device.name}.`,
          severity: AlertSeverities.INFO,
          location: locationRef.current.label,
          conditionKey: 'BLE_CONNECTED',
          existingAlerts: alertsRef.current,
          isSimulated: false,
        });
        if (alert) appendAlerts([alert]);
      } else if (event.type === 'DISCONNECTED') {
        setConnectedDevice(null);
        setConnectionStatus(DataSourceStatus.DISCONNECTED);
        // Never mix simulation data into disconnected live mode!
        setTelemetry((prev) =>
          prev.isSimulated ? prev : createEmptyTelemetry(DataSourceStatus.DISCONNECTED)
        );
        if (!event.expected) {
          setBleError(event.reason || 'ESP32 disconnected unexpectedly.');
          const alert = buildSystemAlert({
            category: AlertCategories.BLE,
            title: 'BLE Disconnected',
            description: event.reason || 'Unexpected connection loss with ESP32 module.',
            severity: AlertSeverities.WARNING,
            location: locationRef.current.label,
            conditionKey: 'BLE_DISCONNECTED',
            existingAlerts: alertsRef.current,
            isSimulated: false,
          });
          if (alert) appendAlerts([alert]);
        }
      } else if (event.type === 'GATT_WARNING') {
        setBleWarning(event.message);
      } else if (event.type === 'ERROR' || event.type === 'PAYLOAD_ERROR') {
        setBleError(event.error);
      } else if (event.type === 'TELEMETRY') {
        const packet = event.payload;
        setIsSimulationMode(false);
        setConnectionStatus(DataSourceStatus.LIVE_BLE);
        setTelemetry(packet);
        setLastSensorUpdateAt(packet.timestamp);
        setBleError(null);

        const tsLabel = new Date(packet.timestamp).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        });

        if (Number.isFinite(packet.fuelLevel)) {
          setFuelHistory((prev) => {
            const next = [...prev.slice(-23), { label: tsLabel, value: packet.fuelLevel, timestamp: packet.timestamp }];
            StorageService.saveTelemetryHistory({ fuel: next, voltage: voltageHistory });
            return next;
          });
        }
        if (Number.isFinite(packet.batteryVoltage)) {
          setVoltageHistory((prev) => {
            const next = [...prev.slice(-23), {
              label: tsLabel,
              value: packet.batteryVoltage,
              timestamp: packet.timestamp,
              batteryPack: Boolean(packet.batteryPack),
            }];
            StorageService.saveTelemetryHistory({ fuel: fuelHistory, voltage: next });
            return next;
          });
        }

        const conditionAlerts = buildAlertsFromTelemetry({
          telemetry: packet,
          settings: settingsRef.current,
          existingAlerts: alertsRef.current,
          locationLabel: locationRef.current.label,
          coordinates: locationRef.current.coords,
        });
        if (conditionAlerts.length > 0) {
          appendAlerts(conditionAlerts);
        }

        if (packet.accidentDetected) {
          triggerSOS({ isSimulated: false, reason: 'ESP32 Accident Sensor Triggered' });
        }

        if (packet.fuelTheftAlert) {
          const theftAlert = buildSystemAlert({
            category: AlertCategories.FUEL_THEFT,
            title: 'Fuel Theft Alert',
            description: 'Sudden fuel drop detected by ESP32 security monitor while stationary.',
            severity: AlertSeverities.CRITICAL,
            location: locationRef.current.label,
            coordinates: locationRef.current.coords,
            conditionKey: 'FUEL_THEFT_LIVE',
            existingAlerts: alertsRef.current,
            isSimulated: false,
          });
          if (theftAlert) appendAlerts([theftAlert]);
        }
      }
    });

    return unsub;
  }, [appendAlerts, triggerSOS, fuelHistory, voltageHistory]);

  // Subscribe to Simulation Service
  useEffect(() => {
    const unsub = SimulationService.subscribe((snapshot) => {
      setTelemetry(snapshot.telemetry);
      setFuelHistory(snapshot.fuelHistory);
      setVoltageHistory(snapshot.voltageHistory);
      setLastSensorUpdateAt(snapshot.telemetry.timestamp);

      const conditionAlerts = buildAlertsFromTelemetry({
        telemetry: snapshot.telemetry,
        settings: settingsRef.current,
        existingAlerts: alertsRef.current,
        locationLabel: locationRef.current.label,
        coordinates: locationRef.current.coords,
      });
      if (conditionAlerts.length > 0) {
        appendAlerts(conditionAlerts);
      }
    });
    return unsub;
  }, [appendAlerts]);

  // BLE Actions
  const startBleScan = useCallback(async () => {
    setBleError(null);
    setBleWarning(null);
    setBleDevices([]);
    return BLEService.startScan(
      (devices) => setBleDevices(devices),
      (status) => {
        setIsScanning(Boolean(status.scanning));
        if (status.error) setBleError(status.error);
      }
    );
  }, []);

  const stopBleScan = useCallback(() => {
    BLEService.stopScan();
    setIsScanning(false);
  }, []);

  const connectToBleDevice = useCallback(async (deviceId) => {
    setBleError(null);
    setBleWarning(null);
    setConnectionStatus(DataSourceStatus.CONNECTING);
    const res = await BLEService.connect(deviceId);
    if (!res.ok) {
      setConnectionStatus(DataSourceStatus.DISCONNECTED);
      setBleError(res.error);
    }
    return res;
  }, []);

  const disconnectBle = useCallback(async () => {
    await BLEService.disconnect();
    setConnectedDevice(null);
    setConnectionStatus(DataSourceStatus.DISCONNECTED);
    if (!isSimulationMode) {
      setTelemetry(createEmptyTelemetry(DataSourceStatus.DISCONNECTED));
    }
  }, [isSimulationMode]);

  const forgetPairedDevice = useCallback(async () => {
    if (connectedDevice) {
      await BLEService.disconnect();
    }
    setPairedDevice(null);
    await StorageService.savePairedDevice(null);
  }, [connectedDevice]);

  // Simulation Mode controls
  const enableSimulationMode = useCallback(() => {
    BLEService.disconnect();
    setConnectedDevice(null);
    setBleError(null);
    setIsSimulationMode(true);
    setConnectionStatus(DataSourceStatus.SIMULATION);
    SimulationService.start();
  }, []);

  const disableSimulationMode = useCallback(() => {
    SimulationService.stop();
    setIsSimulationMode(false);
    setConnectionStatus(connectedDevice ? DataSourceStatus.LIVE_BLE : DataSourceStatus.DISCONNECTED);
    if (!connectedDevice) {
      setTelemetry(createEmptyTelemetry(DataSourceStatus.DISCONNECTED));
    }
  }, [connectedDevice]);

  const runSimulationScenario = useCallback(
    async (scenarioId) => {
      if (!isSimulationMode) {
        enableSimulationMode();
      }
      const outcome = SimulationService.applyScenario(scenarioId);

      if (outcome.action === 'SIM_BLE_DISCONNECT') {
        SimulationService.stop();
        setIsSimulationMode(false);
        setConnectionStatus(DataSourceStatus.DISCONNECTED);
        setTelemetry(createEmptyTelemetry(DataSourceStatus.DISCONNECTED));
        setBleError('Simulated BLE disconnection from ESP32.');
        const alert = buildSystemAlert({
          category: AlertCategories.BLE,
          title: 'BLE Disconnected (Sim)',
          description: 'Simulated unexpected disconnection from ESP32_COCKPITX.',
          severity: AlertSeverities.WARNING,
          location: locationRef.current.label,
          conditionKey: `SIM_BLE_DISC_${Date.now()}`,
          existingAlerts: alertsRef.current,
          isSimulated: true,
        });
        if (alert) appendAlerts([alert]);
      } else if (outcome.action === 'SIM_BLE_RECONNECT') {
        setConnectionStatus(DataSourceStatus.RECONNECTING);
        setTimeout(() => {
          enableSimulationMode();
          const alert = buildSystemAlert({
            category: AlertCategories.BLE,
            title: 'BLE Reconnected (Sim)',
            description: 'Simulated reconnection restored telemetry stream.',
            severity: AlertSeverities.INFO,
            location: locationRef.current.label,
            conditionKey: `SIM_BLE_RECON_${Date.now()}`,
            existingAlerts: alertsRef.current,
            isSimulated: true,
          });
          if (alert) appendAlerts([alert]);
        }, 1000);
      } else if (outcome.action === 'TRIGGER_SOS_DEMO') {
        triggerSOS({ isSimulated: true, reason: 'Simulated Accident Detection Scenario' });
      } else if (outcome.action === 'CANCEL_SOS_DEMO') {
        setSosState({
          active: false,
          isSimulated: true,
          reason: null,
          triggeredAt: null,
          dispatchStatus: 'CANCELLED',
          dispatchDetail: 'Emergency countdown cancelled by driver.',
        });
      } else if (outcome.action === 'TRIGGER_FUEL_THEFT_DEMO') {
        const theftAlert = buildSystemAlert({
          category: AlertCategories.FUEL_THEFT,
          title: 'Fuel Theft Alert (Demo)',
          description:
            'Demonstration scenario: sudden fuel level drop simulated while parked. Requires ESP32 tamper/level delta logic for live operation.',
          severity: AlertSeverities.CRITICAL,
          location: locationRef.current.label,
          coordinates: locationRef.current.coords,
          conditionKey: `SIM_THEFT_${Date.now()}`,
          existingAlerts: alertsRef.current,
          isSimulated: true,
          isDemoFeature: true,
        });
        if (theftAlert) appendAlerts([theftAlert]);
      }

      return outcome;
    },
    [isSimulationMode, enableSimulationMode, appendAlerts, triggerSOS]
  );

  // Settings Management
  const updateSettings = useCallback(async (updater) => {
    const next = typeof updater === 'function' ? updater(settingsRef.current) : updater;
    const validation = validateThresholdSettings(next.thresholds, next.vehicleProfile);
    if (!validation.valid) {
      return { ok: false, errors: validation.errors };
    }
    setSettings(next);
    const saveRes = await StorageService.saveSettings(next);
    return { ok: saveRes.ok, errors: saveRes.ok ? [] : [saveRes.error] };
  }, []);

  // Alert actions
  const markAlertResolved = useCallback(async (alertId) => {
    setAlerts((prev) => {
      const updated = prev.map((a) => (a.id === alertId ? { ...a, resolved: true, read: true } : a));
      StorageService.saveAlerts(updated);
      return updated;
    });
  }, []);

  const markAlertRead = useCallback(async (alertId) => {
    setAlerts((prev) => {
      const updated = prev.map((a) => (a.id === alertId ? { ...a, read: true } : a));
      StorageService.saveAlerts(updated);
      return updated;
    });
  }, []);

  // Location & Nearby Fuel Stations
  const refreshLocation = useCallback(async () => {
    const res = await LocationService.getCurrentLocation();
    if (res.ok) {
      setCurrentLocation(res.coords);
      setLocationLabel(res.label);
      setLocationError(null);
    } else {
      setLocationError(res.error);
    }
    return res;
  }, []);

  const loadNearbyFuelStations = useCallback(async () => {
    setStationsLoading(true);
    setStationsError(null);
    let coords = locationRef.current.coords;
    if (!coords) {
      const locRes = await refreshLocation();
      if (!locRes.ok) {
        setStationsLoading(false);
        setStationsError(locRes.error);
        return { ok: false, stations: [], error: locRes.error };
      }
      coords = locRes.coords;
    }

    const res = await LocationService.fetchNearbyFuelStations(coords);
    setStationsLoading(false);
    if (res.ok) {
      setNearbyStations(res.stations);
      setStationsError(null);
    } else {
      setStationsError(res.error);
    }
    return res;
  }, [refreshLocation]);

  // Navigation & Journeys
  const startNavigationTo = useCallback(
    async (destination) => {
      let origin = locationRef.current.coords;
      if (!origin) {
        const loc = await refreshLocation();
        if (!loc.ok) {
          return { ok: false, error: loc.error };
        }
        origin = loc.coords;
      }

      if (offlineJourneyMode) {
        return {
          ok: false,
          offline: true,
          error: 'Offline Journey mode is active. Live routing is disabled without internet access.',
        };
      }

      const routeRes = await LocationService.fetchRoute(origin, destination);
      if (!routeRes.ok) {
        return routeRes;
      }

      const navData = {
        id: `journey-${Date.now()}`,
        destination,
        origin,
        coordinates: routeRes.route.coordinates,
        steps: routeRes.route.steps,
        currentStepIndex: 0,
        distanceKm: routeRes.route.distanceKm,
        durationMin: routeRes.route.durationMin,
        etaIso: routeRes.route.etaIso,
        startedAt: new Date().toISOString(),
      };

      setActiveNavigation(navData);

      // Save locally for Offline Journey access
      setSavedJourneys((prev) => {
        const summary = {
          id: navData.id,
          destinationName: destination.name,
          fullAddress: destination.fullAddress || destination.name,
          distanceKm: navData.distanceKm,
          durationMin: navData.durationMin,
          savedAt: navData.startedAt,
          latitude: destination.latitude,
          longitude: destination.longitude,
        };
        const updated = [summary, ...prev.filter((j) => j.destinationName !== destination.name)].slice(0, 20);
        StorageService.saveJourneys(updated);
        return updated;
      });

      return { ok: true, navigation: navData };
    },
    [offlineJourneyMode, refreshLocation]
  );

  const advanceNavigationStep = useCallback(() => {
    setActiveNavigation((prev) => {
      if (!prev || !prev.steps?.length) return prev;
      const nextIdx = Math.min(prev.steps.length - 1, prev.currentStepIndex + 1);
      return { ...prev, currentStepIndex: nextIdx };
    });
  }, []);

  const stopNavigation = useCallback(() => {
    setActiveNavigation(null);
  }, []);

  const toggleOfflineJourneyMode = useCallback(async (enabled) => {
    setOfflineJourneyMode(enabled);
    await StorageService.saveOfflineJourneyMode(enabled);
  }, []);

  // SOS Actions
  const cancelSOS = useCallback(async () => {
    sosSentLockRef.current = false;
    setSosState({
      active: false,
      isSimulated: false,
      reason: null,
      triggeredAt: null,
      dispatchStatus: 'CANCELLED',
      dispatchDetail: 'Driver confirmed safety. Emergency workflow cancelled.',
    });

    const alert = buildSystemAlert({
      category: AlertCategories.EMERGENCY,
      title: 'SOS Cancelled',
      description: 'Driver selected "I\'m OK, cancel". Emergency alert was aborted.',
      severity: AlertSeverities.INFO,
      location: locationRef.current.label,
      coordinates: locationRef.current.coords,
      conditionKey: `SOS_CANCEL_${Date.now()}`,
      existingAlerts: alertsRef.current,
      isSimulated: isSimulationMode,
    });
    if (alert) appendAlerts([alert]);
  }, [appendAlerts, isSimulationMode]);

  const sendEmergencyHelp = useCallback(async () => {
    // Prevent duplicate emergency dispatches
    if (sosSentLockRef.current) {
      return { ok: false, duplicatePrevented: true };
    }
    sosSentLockRef.current = true;

    const contacts = settingsRef.current?.emergencyContacts || [];
    const coords = locationRef.current.coords;
    const locText = coords
      ? `${locationRef.current.label} (${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)})`
      : locationRef.current.label || 'GPS location unavailable';

    const messageBody = `COCKPITX EMERGENCY ALERT: Possible vehicle accident detected for ${
      settingsRef.current?.vehicleProfile?.vehicleName || 'MyCar'
    }. Location: ${locText}.`;

    let initiatedViaSms = false;
    let statusMessage = 'Emergency event recorded locally.';

    if (contacts.length > 0 && Platform.OS !== 'web') {
      const phones = contacts.map((c) => c.phone.replace(/\s+/g, '')).join(',');
      const separator = Platform.OS === 'ios' ? '&' : '?';
      const smsUrl = `sms:${phones}${separator}body=${encodeURIComponent(messageBody)}`;
      try {
        const canOpen = await Linking.canOpenURL(smsUrl);
        if (canOpen) {
          await Linking.openURL(smsUrl);
          initiatedViaSms = true;
          statusMessage = `SMS emergency composer initiated for ${contacts.length} contact(s). Carrier delivery is pending your send confirmation.`;
        } else {
          statusMessage = 'Emergency workflow recorded locally, but device SMS composer is unavailable on this device.';
        }
      } catch (_err) {
        statusMessage = 'Emergency workflow recorded locally; unable to open device SMS app.';
      }
    } else if (contacts.length === 0) {
      statusMessage = 'Emergency logged locally. No emergency contacts configured in Settings.';
    } else {
      statusMessage = 'Emergency workflow initiated (Web preview cannot launch native SMS).';
    }

    setSosState((prev) => ({
      ...prev,
      dispatchStatus: initiatedViaSms ? 'INITIATED' : 'LOGGED_ONLY',
      dispatchDetail: statusMessage,
    }));

    const alert = buildSystemAlert({
      category: AlertCategories.EMERGENCY,
      title: 'Emergency Help Initiated',
      description: statusMessage,
      severity: AlertSeverities.CRITICAL,
      location: locText,
      coordinates: coords,
      conditionKey: `SOS_SENT_${Date.now()}`,
      existingAlerts: alertsRef.current,
      isSimulated: sosState.isSimulated,
    });
    if (alert) appendAlerts([alert]);

    return { ok: true, initiatedViaSms, statusMessage };
  }, [appendAlerts, sosState.isSimulated]);

  const dismissSOSOverlay = useCallback(() => {
    setSosState((prev) => ({ ...prev, active: false }));
  }, []);

  const derived = useMemo(() => deriveVehicleMetrics(telemetry, settings), [telemetry, settings]);

  const checkDestinationRange = useCallback(
    (destinationDistanceKm) =>
      JourneyService.checkRangeSufficiency({
        estimatedRangeKm: derived.rangeInfo.estimatedRangeKm,
        rangeMode: derived.rangeInfo.rangeMode,
        destinationDistanceKm,
      }),
    [derived.rangeInfo.estimatedRangeKm, derived.rangeInfo.rangeMode]
  );

  const value = useMemo(
    () => ({
      initialized,
      settings,
      updateSettings,
      pairedDevice,
      forgetPairedDevice,
      connectionStatus,
      connectedDevice,
      bleDevices,
      isScanning,
      bleError,
      bleWarning,
      bleAvailability: BLEService.getAvailabilityInfo(),
      startBleScan,
      stopBleScan,
      connectToBleDevice,
      disconnectBle,
      isSimulationMode,
      enableSimulationMode,
      disableSimulationMode,
      runSimulationScenario,
      telemetry,
      derived,
      fuelHistory,
      voltageHistory,
      lastSensorUpdateAt,
      alerts,
      markAlertResolved,
      markAlertRead,
      currentLocation,
      locationLabel,
      locationError,
      refreshLocation,
      nearbyStations,
      stationsLoading,
      stationsError,
      loadNearbyFuelStations,
      offlineJourneyMode,
      toggleOfflineJourneyMode,
      savedJourneys,
      activeNavigation,
      startNavigationTo,
      advanceNavigationStep,
      stopNavigation,
      checkDestinationRange,
      sosState,
      triggerSOS,
      cancelSOS,
      sendEmergencyHelp,
      dismissSOSOverlay,
    }),
    [
      initialized,
      settings,
      updateSettings,
      pairedDevice,
      forgetPairedDevice,
      connectionStatus,
      connectedDevice,
      bleDevices,
      isScanning,
      bleError,
      bleWarning,
      startBleScan,
      stopBleScan,
      connectToBleDevice,
      disconnectBle,
      isSimulationMode,
      enableSimulationMode,
      disableSimulationMode,
      runSimulationScenario,
      telemetry,
      derived,
      fuelHistory,
      voltageHistory,
      lastSensorUpdateAt,
      alerts,
      markAlertResolved,
      markAlertRead,
      currentLocation,
      locationLabel,
      locationError,
      refreshLocation,
      nearbyStations,
      stationsLoading,
      stationsError,
      loadNearbyFuelStations,
      offlineJourneyMode,
      toggleOfflineJourneyMode,
      savedJourneys,
      activeNavigation,
      startNavigationTo,
      advanceNavigationStep,
      stopNavigation,
      checkDestinationRange,
      sosState,
      triggerSOS,
      cancelSOS,
      sendEmergencyHelp,
      dismissSOSOverlay,
    ]
  );

  return <CockpitContext.Provider value={value}>{children}</CockpitContext.Provider>;
}

export function useCockpit() {
  const ctx = useContext(CockpitContext);
  if (!ctx) {
    throw new Error('useCockpit must be used inside CockpitProvider');
  }
  return ctx;
}

export default CockpitContext;
