import * as Location from 'expo-location';

const USER_AGENT_HEADERS = {
  'User-Agent': 'COCKPITX-Automotive-Companion/1.0 (Visteon Scholar Program)',
  Accept: 'application/json',
};

const FUEL_STATION_ENDPOINTS = [
  'https://overpass.private.coffee/api/interpreter',
  'https://maps.vk.com/osm/tools/overpass/api/interpreter',
];

export function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export const LocationService = {
  async requestPermission() {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        return {
          granted: false,
          error: 'Location permission was denied. Enable GPS access for navigation and SOS coordinates.',
        };
      }
      return { granted: true };
    } catch (error) {
      return { granted: false, error: error?.message || 'Unable to request location permission.' };
    }
  },

  async getCurrentLocation() {
    const perm = await this.requestPermission();
    if (!perm.granted) {
      return { ok: false, error: perm.error, permissionDenied: true };
    }

    try {
      const servicesEnabled = await Location.hasServicesEnabledAsync();
      if (!servicesEnabled) {
        return { ok: false, error: 'Device GPS / Location services are disabled.' };
      }

      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const coords = {
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        heading: pos.coords.heading ?? 0,
        speedMps: pos.coords.speed ?? null,
      };

      let label = `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`;
      try {
        const places = await Location.reverseGeocodeAsync({
          latitude: coords.latitude,
          longitude: coords.longitude,
        });
        if (places?.length) {
          const p = places[0];
          const parts = [p.street || p.name, p.district || p.subregion, p.city].filter(Boolean);
          if (parts.length > 0) label = parts.slice(0, 2).join(', ');
        }
      } catch (_geoErr) {
        // Keep coordinate string if reverse geocoder is offline
      }

      return { ok: true, coords, label };
    } catch (error) {
      try {
        const lastKnown = await Location.getLastKnownPositionAsync();
        if (lastKnown?.coords) {
          const coords = {
            latitude: lastKnown.coords.latitude,
            longitude: lastKnown.coords.longitude,
            heading: lastKnown.coords.heading ?? 0,
            speedMps: lastKnown.coords.speed ?? null,
          };
          return {
            ok: true,
            coords,
            label: `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)} (last known)`,
          };
        }
      } catch (_fallbackErr) {
        // ignore
      }
      return { ok: false, error: error?.message || 'GPS signal unavailable.' };
    }
  },

  /**
   * Geocodes a destination query using OpenStreetMap Nominatim.
   * Returns honest network/offline error if unreachable.
   */
  async searchDestination(query, nearCoords = null) {
    const trimmed = (query || '').trim();
    if (!trimmed) return { ok: false, results: [], error: 'Enter a destination name or address.' };

    try {
      let url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(trimmed)}`;
      if (nearCoords) {
        const delta = 0.8;
        const viewbox = `${nearCoords.longitude - delta},${nearCoords.latitude + delta},${nearCoords.longitude + delta},${nearCoords.latitude - delta}`;
        url += `&viewbox=${viewbox}`;
      }

      const res = await fetch(url, { headers: USER_AGENT_HEADERS });
      if (!res.ok) {
        return { ok: false, results: [], error: `Destination search returned HTTP ${res.status}.` };
      }

      const json = await res.json();
      const results = (Array.isArray(json) ? json : []).map((item) => {
        const lat = Number(item.lat);
        const lon = Number(item.lon);
        const distanceKm = nearCoords ? haversineDistanceKm(nearCoords.latitude, nearCoords.longitude, lat, lon) : null;
        return {
          id: String(item.place_id),
          name: item.display_name?.split(',')[0] || trimmed,
          fullAddress: item.display_name || trimmed,
          latitude: lat,
          longitude: lon,
          distanceKm,
        };
      });

      return { ok: true, results };
    } catch (_err) {
      return {
        ok: false,
        results: [],
        offline: true,
        error: 'Destination search unavailable offline. Connect to internet or use saved Offline Journeys.',
      };
    }
  },

  /**
   * Fetches driving route via OSRM public router with turn-by-turn steps.
   * Never fabricates fake routes when offline.
   */
  async fetchRoute(origin, destination) {
    if (!origin || !destination) {
      return { ok: false, error: 'Origin and destination coordinates are required.' };
    }

    try {
      const url =
        `https://router.project-osrm.org/route/v1/driving/` +
        `${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}` +
        `?overview=full&geometries=geojson&steps=true`;

      const res = await fetch(url, { headers: USER_AGENT_HEADERS });
      if (!res.ok) {
        return { ok: false, error: `Routing service error (HTTP ${res.status}).` };
      }

      const data = await res.json();
      if (data.code !== 'Ok' || !data.routes?.length) {
        return { ok: false, error: 'No driving route found between selected points.' };
      }

      const route = data.routes[0];
      const coordinates = (route.geometry?.coordinates || []).map(([lon, lat]) => ({
        latitude: lat,
        longitude: lon,
      }));

      const rawSteps = route.legs?.[0]?.steps || [];
      const steps = rawSteps.map((step, idx) => {
        const maneuverType = step.maneuver?.type || 'continue';
        const modifier = step.maneuver?.modifier || '';
        const instruction =
          maneuverType === 'arrive'
            ? 'Arrive at destination'
            : maneuverType === 'depart'
            ? `Head ${modifier || 'straight'} on ${step.name || 'road'}`
            : `${maneuverType.charAt(0).toUpperCase() + maneuverType.slice(1)} ${modifier}`.trim() +
              (step.name ? ` onto ${step.name}` : '');

        return {
          id: `step-${idx}`,
          instruction,
          roadName: step.name || 'Current Road',
          distanceMeters: Math.round(step.distance || 0),
          durationSec: Math.round(step.duration || 0),
          maneuverType,
          modifier,
        };
      });

      const distanceKm = Number(((route.distance || 0) / 1000).toFixed(1));
      const durationMin = Math.max(1, Math.round((route.duration || 0) / 60));

      return {
        ok: true,
        route: {
          coordinates,
          steps,
          distanceKm,
          durationMin,
          etaIso: new Date(Date.now() + durationMin * 60000).toISOString(),
        },
      };
    } catch (_err) {
      return {
        ok: false,
        offline: true,
        error: 'Live routing unavailable without internet access.',
      };
    }
  },

  /**
   * Finds real nearby fuel stations via OpenStreetMap Overpass API.
   */
  async fetchNearbyFuelStations(coords, radiusMeters = 6000) {
    if (!Number.isFinite(coords?.latitude) || !Number.isFinite(coords?.longitude)) {
      return { ok: false, stations: [], error: 'Allow location access to find nearby fuel stations.' };
    }

    const latitude = coords.latitude.toFixed(3);
    const longitude = coords.longitude.toFixed(3);
    const query = `[out:json][timeout:10];nwr["amenity"="fuel"](around:${radiusMeters + 100},${latitude},${longitude});out center;`;
    let elements;

    for (const endpoint of FUEL_STATION_ENDPOINTS) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const res = await fetch(`${endpoint}?data=${encodeURIComponent(query)}`, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        if (!res.ok) continue;
        const json = await res.json();
        if (!Array.isArray(json?.elements) || json.remark) continue;
        elements = json.elements;
        break;
      } catch {
        // Try the second Overpass instance after a connection or response failure.
      } finally {
        clearTimeout(timeout);
      }
    }

    if (!elements) {
      return {
        ok: false,
        stations: [],
        error: 'Fuel station lookup is unavailable. Check your internet connection and try again.',
      };
    }

    const stations = elements
      .map((el) => {
        const lat = el.lat ?? el.center?.lat;
        const lon = el.lon ?? el.center?.lon;
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
        const distanceKm = haversineDistanceKm(coords.latitude, coords.longitude, lat, lon);
        if (distanceKm * 1000 > radiusMeters) return null;
        return {
          id: `osm-fuel-${el.type}-${el.id}`,
          name: el.tags?.name || el.tags?.brand || 'Fuel Station',
          brand: el.tags?.brand || null,
          address: [el.tags?.['addr:street'], el.tags?.['addr:city']].filter(Boolean).join(', ') || 'Nearby station',
          latitude: lat,
          longitude: lon,
          distanceKm,
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 10);

    return { ok: true, stations };
  },
};

export default LocationService;
