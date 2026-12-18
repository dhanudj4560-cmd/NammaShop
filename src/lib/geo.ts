export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export function isValidLatitude(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= -90 &&
    value <= 90
  );
}

export function isValidLongitude(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= -180 &&
    value <= 180
  );
}

export function hasValidCoordinates(
  latitude?: number | null,
  longitude?: number | null
): boolean {
  return (
    isValidLatitude(latitude) &&
    isValidLongitude(longitude) &&
    !(latitude === 0 && longitude === 0)
  );
}

export function formatCoordinates(
  latitude: number,
  longitude: number
): string {
  return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
}

export function parseCoordinateInput(
  raw: string,
  axis: "latitude" | "longitude"
): { value?: number; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: undefined };
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed)) {
    return {
      error:
        axis === "latitude"
          ? "Enter a valid numeric latitude."
          : "Enter a valid numeric longitude.",
    };
  }
  if (axis === "latitude" && !isValidLatitude(parsed)) {
    return { error: "Latitude must be between -90 and 90." };
  }
  if (axis === "longitude" && !isValidLongitude(parsed)) {
    return { error: "Longitude must be between -180 and 180." };
  }
  return { value: Number(parsed.toFixed(6)) };
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function calculateDistanceKm(
  from: GeoPoint,
  to: GeoPoint
): number {
  const earthRadiusKm = 6371;
  const dLat = toRadians(to.latitude - from.latitude);
  const dLng = toRadians(to.longitude - from.longitude);
  const lat1 = toRadians(from.latitude);
  const lat2 = toRadians(to.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.sin(dLng / 2) * Math.sin(dLng / 2) * Math.cos(lat1) * Math.cos(lat2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return earthRadiusKm * c;
}

export function formatApproximateDistance(distanceKm: number): string {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return "";
  if (distanceKm < 1) {
    const meters = Math.max(50, Math.round((distanceKm * 1000) / 50) * 50);
    return `~${meters} m away`;
  }
  if (distanceKm < 10) {
    return `~${distanceKm.toFixed(1)} km away`;
  }
  return `~${Math.round(distanceKm)} km away`;
}
