import { invalidField, isPlainObject, validateAllowedFields } from '../helpers.js';

/**
 * Validate and normalize a GeoJSON Point + location metadata from user input.
 */
export function validateLocationInput(location) {
  if (!isPlainObject(location)) {
    invalidField('location', 'Location must be an object.');
  }
  validateAllowedFields(location, ['name', 'address', 'placeId', 'coordinates']);

  if (typeof location.name !== 'string') {
    invalidField('location.name', 'Location name is required.');
  }
  const name = location.name.trim();
  if (name.length < 1 || name.length > 200) {
    invalidField('location.name', 'Location name must be 1 to 200 characters.');
  }

  let address = '';
  if (location.address !== undefined) {
    if (typeof location.address !== 'string') {
      invalidField('location.address', 'Address must be a string.');
    }
    address = location.address.trim();
    if (address.length > 500) {
      invalidField('location.address', 'Address must be at most 500 characters.');
    }
  }

  let placeId = '';
  if (location.placeId !== undefined) {
    if (typeof location.placeId !== 'string') {
      invalidField('location.placeId', 'Place ID must be a string.');
    }
    placeId = location.placeId.trim();
    if (placeId.length > 255) {
      invalidField('location.placeId', 'Place ID must be at most 255 characters.');
    }
  }

  const point = location.coordinates;
  if (!isPlainObject(point) || point.type !== 'Point') {
    invalidField('location.coordinates', 'Coordinates must be a GeoJSON Point.');
  }
  validateAllowedFields(point, ['type', 'coordinates']);

  if (!Array.isArray(point.coordinates) || point.coordinates.length !== 2) {
    invalidField('location.coordinates', 'Provide [longitude, latitude].');
  }

  const [lng, lat] = point.coordinates;
  if (typeof lng !== 'number' || !Number.isFinite(lng) || lng < -180 || lng > 180) {
    invalidField('location.coordinates', 'Longitude must be between -180 and 180.');
  }
  if (typeof lat !== 'number' || !Number.isFinite(lat) || lat < -90 || lat > 90) {
    invalidField('location.coordinates', 'Latitude must be between -90 and 90.');
  }

  return {
    name,
    address,
    placeId,
    coordinates: { type: 'Point', coordinates: [lng, lat] },
  };
}

function stopQueryParam(stop) {
  if (Number.isFinite(stop.lat) && Number.isFinite(stop.lng)) {
    return `${stop.lat},${stop.lng}`;
  }
  const coords = stop.coordinates?.coordinates;
  if (Array.isArray(coords) && coords.length === 2) {
    return `${coords[1]},${coords[0]}`;
  }
  return stop.address || stop.name || stop.title || '';
}

/**
 * Build a universal Google Maps search URL for a saved location (no API key required).
 */
export function googleMapLinks(location) {
  if (!location) return null;

  const query = stopQueryParam(location);
  const placeId = typeof location.placeId === 'string' ? location.placeId.trim() : '';
  if (!query && !placeId) return null;

  const params = new URLSearchParams({ api: '1' });
  if (query) params.set('query', query);
  if (placeId) params.set('query_place_id', placeId);

  return {
    googleUrl: `https://www.google.com/maps/search/?${params.toString()}`,
  };
}

/**
 * Build universal Google Maps directions URLs preserving stop order.
 * Splits long routes into segments of up to 3 intermediate waypoints for mobile compatibility.
 */
export function googleDirectionsLinks(stops = []) {
  if (!Array.isArray(stops) || stops.length === 0) return [];
  if (stops.length === 1) {
    const single = googleMapLinks(stops[0]);
    return single ? [single] : [];
  }

  const maxStep = 4; // origin + up to 3 intermediates + destination
  const links = [];

  for (let i = 0; i < stops.length - 1; i += maxStep) {
    const segment = stops.slice(i, i + maxStep + 1);
    const origin = segment[0];
    const destination = segment[segment.length - 1];
    const waypoints = segment.slice(1, -1);

    const params = new URLSearchParams({
      api: '1',
      origin: stopQueryParam(origin),
      destination: stopQueryParam(destination),
    });
    if (origin.placeId) params.set('origin_place_id', origin.placeId);
    if (destination.placeId) params.set('destination_place_id', destination.placeId);

    if (waypoints.length > 0) {
      params.set('waypoints', waypoints.map(stopQueryParam).join('|'));
      const wpIds = waypoints.map((w) => w.placeId || '');
      if (wpIds.some(Boolean)) params.set('waypoint_place_ids', wpIds.join('|'));
    }

    links.push({
      googleUrl: `https://www.google.com/maps/dir/?${params.toString()}`,
    });
  }

  return links;
}
