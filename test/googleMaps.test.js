import test from 'node:test';
import assert from 'node:assert/strict';
import {
  googleDirectionsLinks,
  googleMapLinks,
  validateLocationInput,
} from '../data/googleMaps.js';

test('validateLocationInput normalizes valid location and defaults optional strings', () => {
  const result = validateLocationInput({
    name: '  Art Institute of Chicago  ',
    coordinates: { type: 'Point', coordinates: [-87.6237, 41.8796] },
  });

  assert.deepEqual(result, {
    name: 'Art Institute of Chicago',
    address: '',
    placeId: '',
    coordinates: { type: 'Point', coordinates: [-87.6237, 41.8796] },
  });
});

test('validateLocationInput rejects out-of-range coordinates and unknown keys', () => {
  assert.throws(
    () =>
      validateLocationInput({
        name: 'Bad lng',
        coordinates: { type: 'Point', coordinates: [181, 40] },
      }),
    { status: 400 },
  );

  assert.throws(
    () =>
      validateLocationInput({
        name: 'Bad lat',
        coordinates: { type: 'Point', coordinates: [-74, -95] },
      }),
    { status: 400 },
  );

  assert.throws(
    () =>
      validateLocationInput({
        name: 'Extra field',
        extra: true,
        coordinates: { type: 'Point', coordinates: [-74, 40] },
      }),
    { status: 400 },
  );
});

test('googleMapLinks builds search URL with coordinates and optional placeId', () => {
  const withPlace = googleMapLinks({
    lat: 41.8826,
    lng: -87.6226,
    placeId: 'ChIJA5n0P5hZwokR0X8B6k-Y7gY',
  });
  assert.ok(withPlace.googleUrl.includes('query=41.8826%2C-87.6226'));
  assert.ok(withPlace.googleUrl.includes('query_place_id=ChIJA5n0P5hZwokR0X8B6k-Y7gY'));

  const coordsOnly = googleMapLinks({
    coordinates: { type: 'Point', coordinates: [-74.0256, 40.7448] },
  });
  assert.equal(
    coordsOnly.googleUrl,
    'https://www.google.com/maps/search/?api=1&query=40.7448%2C-74.0256',
  );
  assert.equal(googleMapLinks(null), null);
});

test('googleDirectionsLinks handles 0, 1, and multi-segment stop chains', () => {
  assert.deepEqual(googleDirectionsLinks([]), []);

  const one = googleDirectionsLinks([{ lat: 41.88, lng: -87.62 }]);
  assert.equal(one.length, 1);
  assert.ok(one[0].googleUrl.includes('/maps/search/'));

  const sixStops = Array.from({ length: 6 }, (_, i) => ({
    lat: 41 + i,
    lng: -87 - i,
  }));
  const segments = googleDirectionsLinks(sixStops);
  assert.equal(segments.length, 2);
  assert.ok(segments[0].googleUrl.includes('/maps/dir/'));
  assert.ok(segments[0].googleUrl.includes('destination=45%2C-91'));
  assert.ok(segments[1].googleUrl.includes('origin=45%2C-91'));
});
