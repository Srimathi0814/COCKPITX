import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Linking,
  Platform,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import {
  AlertTriangle,
  CornerUpRight,
  Crosshair,
  Download,
  Fuel,
  Layers,
  MapPin,
  Navigation as NavIcon,
  Search,
  Square,
  X,
} from 'lucide-react-native';
import Colors, { Radii, Shadows, Spacing } from '../constants/Colors';
import { useCockpit } from '../context/CockpitContext';
import LocationService from '../services/LocationService';
import { formatETA, formatTurnDistance, getGoogleMapsDrivingUrl } from '../services/JourneyService';
import NavigationMap from '../components/NavigationMap';

const EMPTY_ROUTE = [];
const supportsMapLayers = Platform.OS === 'ios' ||
  (Platform.OS === 'android' && Constants.expoConfig?.extra?.androidGoogleMapsEnabled);

export function NavigateScreen({ route }) {
  const {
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
  } = useCockpit();

  const mapRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [selectedDest, setSelectedDest] = useState(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState(null);
  const [mapType, setMapType] = useState('standard');
  const [stationsModalOpen, setStationsModalOpen] = useState(false);
  const [rangeWarning, setRangeWarning] = useState(null);

  // Handle route params (e.g. openStations or Simulation Scenario journey range check)
  useEffect(() => {
    const openStations = Boolean(route?.params?.openStations);
    const simDist = route?.params?.simJourneyDistanceKm;
    const simLabel = route?.params?.simJourneyLabel;
    if (!openStations && !simDist) return;

    let cancelled = false;
    (async () => {
      if (openStations) {
        await loadNearbyFuelStations();
        if (!cancelled) setStationsModalOpen(true);
      }
      if (simDist && !cancelled) {
        const check = checkDestinationRange(simDist);
        setRangeWarning(
          check.warningMessage ||
            `Sufficient range for ${simLabel || 'journey'} (${simDist} km).`
        );
        setSearchQuery(simLabel || '');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [route?.params, loadNearbyFuelStations, checkDestinationRange]);

  const handleSearch = async () => {
    Keyboard.dismiss();
    if (!searchQuery.trim()) return;

    if (offlineJourneyMode) {
      setSearchError(
        'Offline Journey is enabled. Online destination search is disabled without internet access.'
      );
      setSearchResults([]);
      return;
    }

    setSearching(true);
    setSearchError(null);
    const res = await LocationService.searchDestination(searchQuery, currentLocation);
    setSearching(false);
    if (!res.ok) {
      setSearchError(res.error);
      setSearchResults([]);
    } else {
      setSearchResults(res.results);
      if (res.results.length === 0) {
        setSearchError('No matching destinations found.');
      }
    }
  };

  const handleSelectDestination = async (dest) => {
    setSelectedDest(dest);
    setSearchResults([]);
    setSearchQuery(dest.name);
    setRouteError(null);

    if (Number.isFinite(dest.distanceKm)) {
      const check = checkDestinationRange(dest.distanceKm);
      setRangeWarning(check.warningMessage);
    } else {
      setRangeWarning(null);
    }

    setRouteLoading(true);
    const navRes = await startNavigationTo(dest);
    setRouteLoading(false);
    if (!navRes.ok) {
      setRouteError(navRes.error);
    } else {
      const distCheck = checkDestinationRange(navRes.navigation.distanceKm);
      setRangeWarning(distCheck.warningMessage);
    }
  };

  const handleRecenter = async () => {
    const loc = currentLocation ? { ok: true, coords: currentLocation } : await refreshLocation();
    if (loc?.ok && mapRef.current?.animateToRegion) {
      mapRef.current.animateToRegion(
        {
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          latitudeDelta: 0.025,
          longitudeDelta: 0.025,
        },
        500
      );
    }
  };

  const handleOpenStations = () => {
    setStationsModalOpen((prev) => !prev);
    if (!stationsModalOpen) {
      loadNearbyFuelStations();
    }
  };

  const openStationDirections = async (station) => {
    const url = getGoogleMapsDrivingUrl(station);
    if (!url) return;
    try {
      await Linking.openURL(url);
      setStationsModalOpen(false);
    } catch {
      setRouteError('Could not open Google Maps for this station.');
      setStationsModalOpen(false);
    }
  };

  const activeStep = activeNavigation?.steps?.[activeNavigation.currentStepIndex] || null;

  return (
    <View style={styles.container}>
      {/* Full-bleed dark automotive map */}
      <NavigationMap
        mapRefExternal={mapRef}
        currentLocation={currentLocation}
        destination={activeNavigation?.destination || selectedDest}
        routeCoordinates={activeNavigation?.coordinates || EMPTY_ROUTE}
        fuelStations={nearbyStations}
        mapType={mapType}
        onSelectStation={(station) => handleSelectDestination(station)}
      />

      {/* Top Search & Status Overlay */}
      <SafeAreaView style={styles.topOverlay} edges={['top']} pointerEvents="box-none">
        <View style={styles.searchBar}>
          <Search size={18} color={Colors.secondaryText} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={handleSearch}
            placeholder="Search destination..."
            placeholderTextColor={Colors.secondaryText}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {searchQuery ? (
            <TouchableOpacity
              onPress={() => {
                setSearchQuery('');
                setSearchResults([]);
                setSearchError(null);
              }}
            >
              <X size={16} color={Colors.secondaryText} />
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity onPress={handleSearch} style={styles.goBtn}>
            <Text style={styles.goBtnText}>Go</Text>
          </TouchableOpacity>
        </View>

        {/* GPS / Search / Range Notices */}
        {locationError ? (
          <View style={styles.noticeBanner}>
            <AlertTriangle size={14} color={Colors.warningYellow} />
            <Text style={styles.noticeText}>{locationError}</Text>
          </View>
        ) : null}

        {searchError || routeError ? (
          <View style={styles.noticeBanner}>
            <AlertTriangle size={14} color={Colors.accentOrange} />
            <Text style={styles.noticeText}>{searchError || routeError}</Text>
          </View>
        ) : null}

        {rangeWarning ? (
          <View style={styles.rangeWarningBanner}>
            <Fuel size={15} color={Colors.criticalRed} />
            <Text style={styles.rangeWarningText}>{rangeWarning}</Text>
          </View>
        ) : null}

        {/* Search Results Dropdown */}
        {searching || routeLoading ? (
          <View style={styles.dropdownCard}>
            <ActivityIndicator size="small" color={Colors.accentOrange} />
            <Text style={styles.dropdownLoading}>
              {routeLoading ? 'Calculating driving route...' : 'Searching destinations...'}
            </Text>
          </View>
        ) : searchResults.length > 0 ? (
          <View style={styles.dropdownList}>
            {searchResults.map((item) => (
              <TouchableOpacity
                key={item.id}
                onPress={() => handleSelectDestination(item)}
                style={styles.resultRow}
              >
                <MapPin size={16} color={Colors.accentOrange} />
                <View style={styles.resultTextWrap}>
                  <Text style={styles.resultTitle} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.resultSub} numberOfLines={1}>
                    {item.fullAddress}
                  </Text>
                </View>
                {item.distanceKm !== null ? (
                  <Text style={styles.resultDist}>{item.distanceKm} km</Text>
                ) : null}
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
      </SafeAreaView>

      {/* Right Map Floating Controls */}
      <View style={styles.mapControls}>
        <TouchableOpacity onPress={handleRecenter} style={styles.mapCtrlBtn}>
          <Crosshair size={20} color={Colors.primaryText} />
        </TouchableOpacity>
        {!!supportsMapLayers && (
          <TouchableOpacity
            onPress={() => setMapType((m) => (m === 'standard' ? 'hybrid' : 'standard'))}
            style={styles.mapCtrlBtn}
          >
            <Layers size={20} color={Colors.primaryText} />
          </TouchableOpacity>
        )}
      </View>

      {/* Nearby Fuel Stations / Offline Journeys Drawer */}
      {stationsModalOpen ? (
        <View style={styles.stationsDrawer}>
          <View style={styles.drawerHeader}>
            <Text style={styles.drawerTitle}>Nearby Fuel Stations</Text>
            <TouchableOpacity onPress={() => setStationsModalOpen(false)}>
              <X size={18} color={Colors.primaryText} />
            </TouchableOpacity>
          </View>
          {stationsLoading ? (
            <ActivityIndicator size="small" color={Colors.accentOrange} style={{ marginVertical: 14 }} />
          ) : stationsError ? (
            <View>
              <Text style={styles.drawerError}>{stationsError}</Text>
              <TouchableOpacity accessibilityRole="button" onPress={() => loadNearbyFuelStations()}>
                <Text style={styles.drawerEmpty}>Try again</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="link"
                onPress={() => Linking.openURL('https://www.google.com/maps/search/?api=1&query=fuel+stations').catch(() => {})}
              >
                <Text style={styles.drawerEmpty}>Search in Google Maps</Text>
              </TouchableOpacity>
            </View>
          ) : nearbyStations.length === 0 ? (
            <Text style={styles.drawerEmpty}>No fuel stations found within 6 km.</Text>
          ) : (
            <FlatList
              data={nearbyStations}
              keyExtractor={(item) => item.id}
              renderItem={({ item }) => (
                <View style={styles.stationRow}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Preview route to ${item.name}`}
                    onPress={() => {
                      setStationsModalOpen(false);
                      handleSelectDestination(item);
                    }}
                    style={styles.stationPreview}
                  >
                    <Fuel size={16} color={Colors.accentOrange} />
                    <View style={styles.stationInfo}>
                      <Text style={styles.stationName} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={styles.stationAddr} numberOfLines={1}>
                        {item.address}
                      </Text>
                    </View>
                    <Text style={styles.stationDist}>{item.distanceKm} km away</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityRole="link"
                    accessibilityLabel={`Driving directions to ${item.name} in Google Maps`}
                    onPress={() => openStationDirections(item)}
                  >
                    <Text style={styles.stationDirections}>Directions</Text>
                  </TouchableOpacity>
                </View>
              )}
            />
          )}
        </View>
      ) : null}

      {/* Bottom Glass Navigation Card */}
      <View style={styles.bottomCard}>
        {selectedDest?.id?.startsWith('osm-fuel-') && (
          <TouchableOpacity
            accessibilityRole="link"
            onPress={() => openStationDirections(selectedDest)}
          >
            <Text style={styles.stationDirections}>Drive with Google Maps</Text>
          </TouchableOpacity>
        )}
        {/* Next Turn / Route Summary */}
        {activeNavigation ? (
          <TouchableOpacity activeOpacity={0.85} onPress={advanceNavigationStep} style={styles.turnRow}>
            <View style={styles.turnIconWrap}>
              <CornerUpRight size={24} color={Colors.primaryText} />
            </View>
            <View style={styles.turnInfo}>
              <Text style={styles.turnDist}>
                {activeStep ? formatTurnDistance(activeStep.distanceMeters) : `${activeNavigation.distanceKm} km`}
              </Text>
              <Text style={styles.turnInstruction} numberOfLines={1}>
                {activeStep?.instruction || activeNavigation.destination.name}
              </Text>
              <Text style={styles.turnSub} numberOfLines={1}>
                • {activeStep?.roadName || locationLabel} • {activeNavigation.distanceKm} km ({activeNavigation.durationMin} min • ETA {formatETA(activeNavigation.etaIso)})
              </Text>
            </View>
          </TouchableOpacity>
        ) : offlineJourneyMode ? (
          <View style={styles.offlineListWrap}>
            <Text style={styles.offlineHeading}>
              Offline Journeys ({savedJourneys.length})
            </Text>
            <Text style={styles.offlineDisclaimer}>
              Live maps, online search, and real-time routing are unavailable offline.
            </Text>
            {savedJourneys.slice(0, 2).map((j) => (
              <View key={j.id} style={styles.savedJourneyRow}>
                <NavIcon size={14} color={Colors.accentOrange} />
                <Text style={styles.savedJourneyText} numberOfLines={1}>
                  {j.destinationName} • {j.distanceKm} km ({j.durationMin} min)
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={styles.turnRow}>
            <View style={styles.turnIconWrap}>
              <NavIcon size={22} color={Colors.accentOrange} />
            </View>
            <View style={styles.turnInfo}>
              <Text style={styles.turnDist}>Ready to Navigate</Text>
              <Text style={styles.turnInstruction} numberOfLines={1}>
                {locationLabel}
              </Text>
              <Text style={styles.turnSub}>Search a destination or pick a fuel station</Text>
            </View>
          </View>
        )}

        {/* Primary Stop / Start Action */}
        {activeNavigation ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={stopNavigation}
            style={styles.stopBtn}
          >
            <Square size={16} color="#FFFFFF" fill="#FFFFFF" />
            <Text style={styles.stopBtnText}>Stop Navigation</Text>
          </TouchableOpacity>
        ) : null}

        {/* Nearby Fuel Stations Button */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleOpenStations}
          style={styles.stationsBtn}
        >
          <Fuel size={17} color={Colors.primaryText} />
          <Text style={styles.stationsBtnText}>Nearby Fuel Stations</Text>
        </TouchableOpacity>

        {/* Offline Journey Toggle */}
        <View style={styles.offlineToggleRow}>
          <View style={styles.offlineLeft}>
            <Download size={17} color={Colors.secondaryText} />
            <Text style={styles.offlineLabel}>Offline Journey</Text>
          </View>
          <Switch
            value={offlineJourneyMode}
            onValueChange={toggleOfflineJourneyMode}
            trackColor={{ false: 'rgba(255,255,255,0.16)', true: Colors.accentOrange }}
            thumbColor="#FFFFFF"
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(21, 25, 31, 0.94)',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.md,
    paddingHorizontal: Spacing.md,
    height: 48,
    gap: 8,
    ...Shadows.card,
  },
  searchInput: {
    flex: 1,
    color: Colors.primaryText,
    fontSize: 14.5,
  },
  goBtn: {
    backgroundColor: Colors.accentOrange,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.sm,
  },
  goBtnText: {
    color: '#090B0F',
    fontWeight: '800',
    fontSize: 12.5,
  },
  noticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(21, 25, 31, 0.94)',
    borderWidth: 1,
    borderColor: Colors.accentOrangeBorder,
    borderRadius: Radii.sm,
    padding: 9,
    marginTop: 8,
  },
  noticeText: {
    color: Colors.primaryText,
    fontSize: 11.5,
    flex: 1,
  },
  rangeWarningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(65, 16, 20, 0.94)',
    borderWidth: 1,
    borderColor: Colors.criticalRedBorder,
    borderRadius: Radii.sm,
    padding: 10,
    marginTop: 8,
  },
  rangeWarningText: {
    color: '#FFD2D2',
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  dropdownCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.secondaryBackground,
    borderRadius: Radii.md,
    padding: Spacing.md,
    marginTop: 8,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  dropdownLoading: {
    color: Colors.secondaryText,
    fontSize: 13,
  },
  dropdownList: {
    backgroundColor: Colors.secondaryBackground,
    borderRadius: Radii.md,
    marginTop: 8,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    overflow: 'hidden',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.subtleBorder,
    gap: 10,
  },
  resultTextWrap: {
    flex: 1,
  },
  resultTitle: {
    color: Colors.primaryText,
    fontSize: 14,
    fontWeight: '700',
  },
  resultSub: {
    color: Colors.secondaryText,
    fontSize: 11.5,
    marginTop: 1,
  },
  resultDist: {
    color: Colors.accentOrange,
    fontSize: 12,
    fontWeight: '700',
  },
  mapControls: {
    position: 'absolute',
    right: Spacing.lg,
    top: '34%',
    gap: 10,
  },
  mapCtrlBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(21, 25, 31, 0.92)',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.card,
  },
  stationsDrawer: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    bottom: 292,
    maxHeight: 220,
    backgroundColor: 'rgba(21, 25, 31, 0.97)',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    ...Shadows.card,
  },
  drawerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  drawerTitle: {
    color: Colors.primaryText,
    fontSize: 14.5,
    fontWeight: '700',
  },
  drawerError: {
    color: Colors.accentOrange,
    fontSize: 12,
    paddingVertical: 8,
  },
  drawerEmpty: {
    color: Colors.secondaryText,
    fontSize: 12.5,
    paddingVertical: 8,
  },
  stationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: Colors.subtleBorder,
    gap: 10,
  },
  stationInfo: {
    flex: 1,
  },
  stationName: {
    color: Colors.primaryText,
    fontSize: 13.5,
    fontWeight: '600',
  },
  stationAddr: {
    color: Colors.secondaryText,
    fontSize: 11,
  },
  stationPreview: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stationDirections: {
    color: Colors.navBlue,
    fontWeight: '700',
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  stationDist: {
    color: Colors.accentOrange,
    fontSize: 12.5,
    fontWeight: '700',
  },
  bottomCard: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    bottom: 92,
    backgroundColor: 'rgba(21, 25, 31, 0.95)',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.lg,
    padding: Spacing.md,
    ...Shadows.card,
  },
  turnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
    gap: 12,
  },
  turnIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: Colors.cardSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  turnInfo: {
    flex: 1,
  },
  turnDist: {
    color: Colors.primaryText,
    fontSize: 17,
    fontWeight: '800',
  },
  turnInstruction: {
    color: Colors.primaryText,
    fontSize: 13.5,
    fontWeight: '600',
  },
  turnSub: {
    color: Colors.secondaryText,
    fontSize: 11,
    marginTop: 2,
  },
  offlineListWrap: {
    marginBottom: Spacing.sm,
  },
  offlineHeading: {
    color: Colors.accentOrange,
    fontSize: 13,
    fontWeight: '700',
  },
  offlineDisclaimer: {
    color: Colors.secondaryText,
    fontSize: 11,
    marginTop: 2,
    marginBottom: 6,
  },
  savedJourneyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 3,
  },
  savedJourneyText: {
    color: Colors.primaryText,
    fontSize: 12,
    flex: 1,
  },
  stopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.accentOrange,
    borderRadius: Radii.md,
    height: 44,
    marginBottom: Spacing.sm,
  },
  stopBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  stationsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.cardSurface,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    borderRadius: Radii.md,
    height: 42,
    marginBottom: Spacing.sm,
  },
  stationsBtnText: {
    color: Colors.primaryText,
    fontSize: 14,
    fontWeight: '600',
  },
  offlineToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 2,
  },
  offlineLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  offlineLabel: {
    color: Colors.primaryText,
    fontSize: 13.5,
    fontWeight: '600',
  },
});

export default NavigateScreen;
