export function encodeDashboardNavigation(navigation) {
  const step = navigation?.steps?.[navigation.currentStepIndex];
  if (!step) return 'N0';

  const code = step.maneuverType === 'arrive' ? 'A'
    : step.modifier === 'uturn' ? 'U'
    : step.modifier?.endsWith('left') ? 'L'
    : step.modifier?.endsWith('right') ? 'R'
    : 'S';
  const distance = Number.isFinite(step.distanceMeters)
    ? Math.min(99999, Math.max(0, Math.round(step.distanceMeters)))
    : 0;
  const label = (code === 'A' ? navigation.destination?.name : step.roadName)
    ?.normalize('NFKD').replace(/[^ -~]/g, '').trim().slice(0, 13) || '';
  return `N${code}${String(distance).padStart(5, '0')}${label}`;
}

export function getGoogleMapsDrivingUrl({ latitude, longitude } = {}) {
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
      !Number.isFinite(longitude) || Math.abs(longitude) > 180) return null;

  const destination = encodeURIComponent(`${latitude},${longitude}`);
  return `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=driving&dir_action=navigate`;
}

export function checkRangeSufficiency({ estimatedRangeKm, destinationDistanceKm, rangeMode }) {
  const isElectric = rangeMode === 'ev';
  if (!Number.isFinite(destinationDistanceKm) || destinationDistanceKm <= 0) {
    return {
      checked: false,
      sufficient: true,
      warningMessage: null,
    };
  }

  if (!Number.isFinite(estimatedRangeKm)) {
    return {
      checked: false,
      sufficient: false,
      warningMessage: isElectric
        ? 'Estimated EV range is unavailable. Check the battery charge before starting.'
        : 'Estimated driving range is currently unavailable. Verify fuel level before starting.',
    };
  }

  // Recommend refuelling when remaining range is less than destination distance + 15% buffer (or strictly less)
  if (estimatedRangeKm < destinationDistanceKm) {
    return {
      checked: true,
      sufficient: false,
      warningMessage: `Your destination is ${Math.round(destinationDistanceKm)} km away, but your estimated remaining range is ${Math.round(estimatedRangeKm)} km. ${isElectric ? 'Charging' : 'Refuelling'} is recommended.`,
    };
  }

  if (estimatedRangeKm < destinationDistanceKm * 1.15) {
    return {
      checked: true,
      sufficient: true,
      lowReserveMargin: true,
      warningMessage: `Tight ${isElectric ? 'battery' : 'fuel'} reserve: destination is ${Math.round(destinationDistanceKm)} km and estimated range is ${Math.round(estimatedRangeKm)} km.`,
    };
  }

  return {
    checked: true,
    sufficient: true,
    lowReserveMargin: false,
    warningMessage: null,
  };
}

export function formatTurnDistance(meters) {
  if (!Number.isFinite(meters) || meters < 0) return '--';
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.round(meters)} m`;
}

export function formatETA(isoString) {
  if (!isoString) return '--:--';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '--:--';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export default {
  encodeDashboardNavigation,
  checkRangeSufficiency,
  formatTurnDistance,
  formatETA,
};
