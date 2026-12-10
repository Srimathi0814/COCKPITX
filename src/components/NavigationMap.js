import React, { useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Fuel, MapPin, Navigation } from 'lucide-react-native';
import Colors, { Radii, Spacing } from '../constants/Colors';
import Constants from 'expo-constants';
import AndroidStreetMap from './AndroidStreetMap';

let MapView = null;
let Marker = null;
let Polyline = null;

if (Platform.OS !== 'web') {
  try {
    const maps = require('react-native-maps');
    MapView = maps.default || maps.MapView;
    Marker = maps.Marker;
    Polyline = maps.Polyline;
  } catch (_e) {
    MapView = null;
  }
}

const DARK_AUTOMOTIVE_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#14181f' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8f98a6' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0d1015' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#242b36' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#343d4d' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0a0d12' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#1a2029' }] },
];

export function NavigationMap({
  currentLocation,
  destination = null,
  routeCoordinates = [],
  fuelStations = [],
  mapType = 'standard',
  onSelectStation,
  interactive = true,
  height = '100%',
  mapRefExternal = null,
}) {
  const internalRef = useRef(null);
  const activeRef = mapRefExternal || internalRef;

  const fallbackCoord = currentLocation || destination || {
    latitude: 11.0168,
    longitude: 76.9558,
  };

  if (Platform.OS === 'android' && !Constants.expoConfig?.extra?.androidGoogleMapsEnabled) {
    return (
      <AndroidStreetMap
        currentLocation={currentLocation}
        destination={destination}
        routeCoordinates={routeCoordinates}
        fuelStations={fuelStations}
        onSelectStation={onSelectStation}
        interactive={interactive}
        height={height}
        mapRefExternal={mapRefExternal}
      />
    );
  }

  if (!MapView) {
    return (
      <View style={[styles.fallbackBox, { height }]}>
        <MapPin size={28} color={Colors.accentOrange} />
        <Text style={styles.fallbackTitle}>Map View Unavailable Here</Text>
        <Text style={styles.fallbackSub}>
          Native maps require Android/iOS build (react-native-maps). Current GPS:{' '}
          {currentLocation
            ? `${currentLocation.latitude.toFixed(4)}, ${currentLocation.longitude.toFixed(4)}`
            : 'Unavailable'}
        </Text>
      </View>
    );
  }

  return (
    <MapView
      ref={activeRef}
      style={[styles.map, { height }]}
      customMapStyle={mapType === 'standard' ? DARK_AUTOMOTIVE_MAP_STYLE : undefined}
      mapType={mapType}
      scrollEnabled={interactive}
      zoomEnabled={interactive}
      rotateEnabled={interactive}
      showsUserLocation={false}
      showsCompass={false}
      initialRegion={{
        latitude: fallbackCoord.latitude,
        longitude: fallbackCoord.longitude,
        latitudeDelta: 0.035,
        longitudeDelta: 0.035,
      }}
    >
      {currentLocation && Marker ? (
        <Marker coordinate={currentLocation} title="Your Vehicle" anchor={{ x: 0.5, y: 0.5 }}>
          <View style={styles.vehicleMarker}>
            <Navigation size={16} color="#FFFFFF" fill="#FFFFFF" />
          </View>
        </Marker>
      ) : null}

      {destination && Marker ? (
        <Marker coordinate={destination} title={destination.name || 'Destination'}>
          <View style={styles.destMarker}>
            <MapPin size={18} color="#FFFFFF" />
          </View>
        </Marker>
      ) : null}

      {routeCoordinates?.length > 1 && Polyline ? (
        <Polyline
          coordinates={routeCoordinates}
          strokeColor={Colors.navBlue}
          strokeWidth={5}
        />
      ) : null}

      {Marker &&
        fuelStations.map((station) => (
          <Marker
            key={station.id}
            coordinate={{ latitude: station.latitude, longitude: station.longitude }}
            title={station.name}
            description={`${station.distanceKm} km away`}
            onPress={() => onSelectStation?.(station)}
          >
            <View style={styles.fuelMarker}>
              <Fuel size={14} color="#090B0F" />
            </View>
          </Marker>
        ))}
    </MapView>
  );
}

const styles = StyleSheet.create({
  map: {
    width: '100%',
  },
  fallbackBox: {
    width: '100%',
    backgroundColor: Colors.secondaryBackground,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    borderRadius: Radii.md,
  },
  fallbackTitle: {
    color: Colors.primaryText,
    fontSize: 15,
    fontWeight: '700',
    marginTop: Spacing.sm,
  },
  fallbackSub: {
    color: Colors.secondaryText,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 4,
  },
  vehicleMarker: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.navBlue,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  destMarker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.accentOrange,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fuelMarker: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.accentOrange,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default NavigationMap;
