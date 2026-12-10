import React, { useEffect, useImperativeHandle, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Colors } from '../constants/Colors';

const FALLBACK_CENTER = [11.0168, 76.9558];
const EMPTY_POINTS = [];
const toLatLng = ({ latitude, longitude }) => [latitude, longitude];

function addMarker(group, point, label, color, onClick) {
  const marker = L.circleMarker(toLatLng(point), {
    radius: 8,
    color: '#fff',
    weight: 2,
    fillColor: color,
    fillOpacity: 1,
  }).addTo(group);
  const tooltip = document.createElement('span');
  tooltip.textContent = label;
  marker.bindTooltip(tooltip);
  if (onClick) marker.on('click', onClick);
}

export function NavigationMap({
  currentLocation,
  destination,
  routeCoordinates = EMPTY_POINTS,
  fuelStations = EMPTY_POINTS,
  onSelectStation,
  interactive = true,
  height = '100%',
  mapRefExternal = null,
}) {
  const container = useRef(null);
  const mapRef = useRef(null);
  const overlayRef = useRef(null);
  const stationHandler = useRef(onSelectStation);
  const latitude = currentLocation?.latitude;
  const longitude = currentLocation?.longitude;
  const destinationLatitude = destination?.latitude;
  const destinationLongitude = destination?.longitude;

  useEffect(() => {
    stationHandler.current = onSelectStation;
  }, [onSelectStation]);

  useEffect(() => {
    const map = L.map(container.current, {
      zoomControl: interactive,
      dragging: interactive,
      scrollWheelZoom: interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive,
      boxZoom: interactive,
      keyboard: interactive,
    }).setView(FALLBACK_CENTER, 12);
    mapRef.current = map;
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    overlayRef.current = L.layerGroup().addTo(map);
    const resize = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    resize.observe(container.current);
    return () => {
      resize.disconnect();
      map.remove();
      mapRef.current = null;
      overlayRef.current = null;
    };
  }, [interactive]);

  useImperativeHandle(mapRefExternal, () => ({
    animateToRegion: (region) => mapRef.current?.setView(toLatLng(region), 14, { animate: true }),
  }), []);

  const hasLocation = Number.isFinite(latitude) && Number.isFinite(longitude);
  const initiallyCentered = useRef(false);
  useEffect(() => {
    const map = mapRef.current;
    if (hasLocation && !initiallyCentered.current &&
        !Number.isFinite(destinationLatitude) && routeCoordinates.length < 2) {
      map.setView([latitude, longitude], 14);
      initiallyCentered.current = true;
    }
  }, [interactive, routeCoordinates.length, hasLocation, latitude, longitude, destinationLatitude]);

  useEffect(() => {
    const map = mapRef.current;
    if (routeCoordinates.length > 1) {
      map.fitBounds(routeCoordinates.map(toLatLng), { padding: [44, 80], maxZoom: 16 });
    } else if (Number.isFinite(destinationLatitude) && Number.isFinite(destinationLongitude)) {
      map.setView([destinationLatitude, destinationLongitude], 14);
    }
  }, [interactive, routeCoordinates, destinationLatitude, destinationLongitude]);

  useEffect(() => {
    const group = overlayRef.current;
    group.clearLayers();
    if (routeCoordinates.length > 1) {
      L.polyline(routeCoordinates.map(toLatLng), { color: Colors.navBlue, weight: 5 }).addTo(group);
    }
    if (currentLocation) addMarker(group, currentLocation, 'Your location', Colors.navBlue);
    if (destination) addMarker(group, destination, destination.name || 'Destination', Colors.accentOrange);
    fuelStations.forEach((station) => {
      addMarker(group, station, station.name || 'Fuel station', Colors.warningYellow,
        () => stationHandler.current?.(station));
    });
  }, [interactive, currentLocation, destination, routeCoordinates, fuelStations]);

  return <div ref={container} aria-label="Navigation map" style={{ width: '100%', height, zIndex: 0 }} />;
}

export default NavigationMap;
