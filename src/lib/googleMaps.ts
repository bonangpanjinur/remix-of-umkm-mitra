export interface Coordinates {
  lat: number;
  lng: number;
}

const GOOGLE_MAPS_HOSTS = [
  'google.com',
  'www.google.com',
  'maps.google.com',
  'maps.app.goo.gl',
  'goo.gl',
];

function isValidCoordinate(lat: number, lng: number): boolean {
  return Number.isFinite(lat)
    && Number.isFinite(lng)
    && lat >= -90
    && lat <= 90
    && lng >= -180
    && lng <= 180;
}

function toCoordinates(latValue: string, lngValue: string): Coordinates | null {
  const lat = Number(latValue);
  const lng = Number(lngValue);
  return isValidCoordinate(lat, lng) ? { lat, lng } : null;
}

function fromPair(value: string | null | undefined): Coordinates | null {
  if (!value) return null;

  const decoded = decodeURIComponent(value).replace(/[+;]/g, ',');
  const match = decoded.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  return match ? toCoordinates(match[1], match[2]) : null;
}

function isGoogleMapsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    return GOOGLE_MAPS_HOSTS.some((host) => hostname === host || hostname.endsWith(`.${host}`));
  } catch {
    return false;
  }
}

/**
 * Extracts a pin from Google Maps URLs without calling a third-party API.
 * Short maps.app.goo.gl links usually contain no coordinates until redirected,
 * so they intentionally return null and the UI explains how to use a full link.
 */
export function parseGoogleMapsCoordinates(value: string): Coordinates | null {
  const trimmed = value.trim();
  if (!trimmed || !isGoogleMapsUrl(trimmed)) return null;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  // https://www.google.com/maps?q=-7.33,108.22
  const queryKeys = ['q', 'query', 'll', 'center'];
  for (const key of queryKeys) {
    const coordinates = fromPair(url.searchParams.get(key));
    if (coordinates) return coordinates;
  }

  // https://www.google.com/maps/@-7.33,108.22,17z
  const atMatch = url.pathname.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (atMatch) {
    const coordinates = toCoordinates(atMatch[1], atMatch[2]);
    if (coordinates) return coordinates;
  }

  // Shared Google Maps URLs commonly encode a pin as !3dLAT!4dLNG.
  const dataMatch = trimmed.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (dataMatch) {
    const coordinates = toCoordinates(dataMatch[1], dataMatch[2]);
    if (coordinates) return coordinates;
  }

  // Some place URLs put the coordinates directly in the path.
  const pathMatch = url.pathname.match(/(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
  if (pathMatch) {
    const coordinates = toCoordinates(pathMatch[1], pathMatch[2]);
    if (coordinates) return coordinates;
  }

  return null;
}

export function isValidCoordinates(value: Partial<Coordinates> | null | undefined): value is Coordinates {
  if (!value || value.lat == null || value.lng == null) {
    return false;
  }

  return isValidCoordinate(Number(value.lat), Number(value.lng));
}

export function formatCoordinates(value: Coordinates): string {
  return `${value.lat.toFixed(6)}, ${value.lng.toFixed(6)}`;
}
