import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import { WebView } from 'react-native-webview';

const BASE_URL = 'https://cockpitx.local/';
const ATTRIBUTION_URL = 'https://www.openstreetmap.org/copyright';
const EMPTY_POINTS = [];
const MAP_SOURCE = {
  baseUrl: BASE_URL,
  html: `<!doctype html>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
  integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
<style>
  html, body, #map { width: 100%; height: 100%; margin: 0; }
  body { background: #e9e7df; }
  #status { position: absolute; top: 40%; width: 100%; text-align: center; font: 14px sans-serif; }
</style>
<div id="map"></div><div id="status">Loading street map…</div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
  integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
<script>
  if (!window.L) {
    document.getElementById('status').textContent = 'Street map unavailable. Check your internet connection.';
  } else {
    const status = document.getElementById('status');
    const map = L.map('map', { zoomControl: false }).setView([11.0168, 76.9558], 12);
    map.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).on('tileload', () => { status.hidden = true; })
      .on('tileerror', () => {
        if (!status.hidden) status.textContent = 'Street tiles unavailable. Check your internet connection.';
      }).addTo(map);
    const overlays = L.layerGroup().addTo(map);
    const post = (message) => window.ReactNativeWebView.postMessage(JSON.stringify(message));
    const coords = ({ latitude, longitude }) => [latitude, longitude];
    let lastView;
    let hasCentered = false;

    function marker(point, color, label) {
      const layer = L.circleMarker(coords(point), {
        radius: 8, color: '#fff', weight: 2, fillColor: color, fillOpacity: 1,
      }).addTo(overlays);
      const tooltip = document.createElement('span');
      tooltip.textContent = label;
      return layer.bindTooltip(tooltip);
    }

    window.updateMap = ({ location, destination, route, stations, interactive }) => {
      for (const handler of [map.dragging, map.touchZoom, map.doubleClickZoom, map.scrollWheelZoom]) {
        if (interactive) handler.enable();
        else handler.disable();
      }
      overlays.clearLayers();
      if (location) marker(location, '#3498ff', 'Your location');
      if (destination) marker(destination, '#ff914d', destination.name || 'Destination');
      stations.forEach((station, index) => {
        marker(station, '#f5c451', station.name || 'Fuel station')
          .on('click', () => post({ type: 'station', index }));
      });

      const routePoints = route.map(coords);
      if (routePoints.length > 1) L.polyline(routePoints, { color: '#3498ff', weight: 5 }).addTo(overlays);
      const view = routePoints.length > 1 ? JSON.stringify(routePoints) : destination && coords(destination).join(',');
      if (view !== lastView) {
        if (routePoints.length > 1) map.fitBounds(routePoints, { padding: [32, 70], maxZoom: 16 });
        else if (destination) map.setView(coords(destination), 14);
        lastView = view;
      }
      if (!view && location && !hasCentered) {
        map.setView(coords(location), 14);
        hasCentered = true;
      }
    };
    window.recenterMap = (region) => map.setView(coords(region), 14);
    post({ type: 'ready' });
  }
</script>`,
};

export default function AndroidStreetMap({
  currentLocation,
  destination,
  routeCoordinates = EMPTY_POINTS,
  fuelStations = EMPTY_POINTS,
  onSelectStation,
  interactive = true,
  height = '100%',
  mapRefExternal,
}) {
  const webView = useRef(null);
  const [ready, setReady] = useState(false);

  useImperativeHandle(mapRefExternal, () => ({
    animateToRegion: (region) => {
      webView.current?.injectJavaScript(`window.recenterMap?.(${JSON.stringify(region)}); true;`);
    },
  }), []);

  useEffect(() => {
    if (!ready) return;
    const payload = JSON.stringify({
      location: currentLocation,
      destination,
      route: routeCoordinates,
      stations: fuelStations,
      interactive,
    });
    webView.current?.injectJavaScript(`window.updateMap?.(${payload}); true;`);
  }, [ready, currentLocation, destination, routeCoordinates, fuelStations, interactive]);

  return (
    <View style={{ width: '100%', height }}>
      <WebView
        ref={webView}
        source={MAP_SOURCE}
        originWhitelist={['*']}
        applicationNameForUserAgent="COCKPITX/1.0"
        allowFileAccess={false}
        setSupportMultipleWindows={false}
        scrollEnabled={false}
        onShouldStartLoadWithRequest={({ url }) => {
          if (url === ATTRIBUTION_URL) Linking.openURL(ATTRIBUTION_URL).catch(() => {});
          return url === BASE_URL || url === 'about:blank';
        }}
        onMessage={({ nativeEvent }) => {
          let message;
          try {
            message = JSON.parse(nativeEvent.data);
          } catch {
            return;
          }
          if (message?.type === 'ready') setReady(true);
          if (message?.type === 'station' && Number.isInteger(message.index)) {
            const station = fuelStations[message.index];
            if (station) onSelectStation?.(station);
          }
        }}
      />
    </View>
  );
}
