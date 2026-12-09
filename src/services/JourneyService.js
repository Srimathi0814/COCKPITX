export function checkRangeSufficiency({ estimatedRangeKm, destinationDistanceKm }) {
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
      warningMessage: 'Estimated driving range is currently unavailable. Verify fuel level before starting.',
    };
  }

  // Recommend refuelling when remaining range is less than destination distance + 15% buffer (or strictly less)
  if (estimatedRangeKm < destinationDistanceKm) {
    return {
      checked: true,
      sufficient: false,
      warningMessage: `Your destination is ${Math.round(destinationDistanceKm)} km away, but your estimated remaining range is ${Math.round(estimatedRangeKm)} km. Refuelling is recommended.`,
    };
  }

  if (estimatedRangeKm < destinationDistanceKm * 1.15) {
    return {
      checked: true,
      sufficient: true,
      lowReserveMargin: true,
      warningMessage: `Tight fuel reserve: destination is ${Math.round(destinationDistanceKm)} km and estimated range is ${Math.round(estimatedRangeKm)} km.`,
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
  checkRangeSufficiency,
  formatTurnDistance,
  formatETA,
};
