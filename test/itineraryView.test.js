import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTripDays, formatItineraryEvent, getTripEndExclusive } from '../data/itineraryView.js';

test('buildTripDays and getTripEndExclusive enumerate local dates cleanly', () => {
  const chicagoTrip = {
    displayStartDate: '2027-06-10',
    displayEndDate: '2027-06-12',
    timeZone: 'America/Chicago',
  };

  assert.deepEqual(buildTripDays(chicagoTrip), ['2027-06-10', '2027-06-11', '2027-06-12']);
  assert.equal(getTripEndExclusive(chicagoTrip), '2027-06-13');
});

test('formatItineraryEvent keeps endpoint zones for labels and converts to trip zone for calendar', () => {
  const flight = {
    id: '0b0a0d000000000300000001',
    tripId: '0b0a0d000000000200000001',
    title: 'Flight from Newark to Chicago',
    startTime: '2027-06-10T13:00:00.000Z',
    endTime: '2027-06-10T15:30:00.000Z',
    startTimeZone: 'America/New_York',
    endTimeZone: 'America/Chicago',
    location: {
      coordinates: { type: 'Point', coordinates: [-87.9073, 41.9742] },
    },
  };

  const formatted = formatItineraryEvent(flight, 'America/Chicago');
  assert.match(formatted.startLabel, /9:00 AM EDT/);
  assert.match(formatted.endLabel, /10:30 AM CDT/);
  assert.equal(formatted.tripLocalStart, '2027-06-10T08:00:00');
  assert.equal(formatted.tripLocalEnd, '2027-06-10T10:30:00');
  assert.equal(formatted.latValue, 41.9742);
  assert.equal(formatted.lngValue, -87.9073);
});
