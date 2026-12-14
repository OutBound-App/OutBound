import test from 'node:test';
import assert from 'node:assert/strict';
import { ObjectId } from 'mongodb';
import { validateConfirmedPatch } from '../data/itineraryValidation.js';

const trip = {
  startDate: new Date('2027-06-10T05:00:00.000Z'),
  endDate: new Date('2027-06-13T05:00:00.000Z'),
};

const existing = {
  _id: new ObjectId(),
  title: 'Millennium Park walk',
  price: '',
  notes: '',
  startTime: new Date('2027-06-10T17:30:00.000Z'),
  endTime: new Date('2027-06-10T18:30:00.000Z'),
  startTimeZone: 'America/Chicago',
  endTimeZone: 'America/Chicago',
  categories: ['outdoors'],
  location: {
    _id: new ObjectId(),
    name: 'Millennium Park',
    address: '201 E Randolph St, Chicago, IL',
    placeId: '',
    coordinates: { type: 'Point', coordinates: [-87.6226, 41.8826] },
  },
};

test('validateConfirmedPatch accepts valid partial updates and preserves location id', () => {
  const updates = validateConfirmedPatch(
    {
      notes: '  Meet at the north entrance.  ',
      location: {
        name: 'Cloud Gate',
        address: '201 E Randolph St',
        placeId: 'ChIJ123',
        coordinates: { type: 'Point', coordinates: [-87.6233, 41.8827] },
      },
    },
    trip,
    existing,
  );

  assert.equal(updates.notes, 'Meet at the north entrance.');
  assert.ok(updates.location._id.equals(existing.location._id));
  assert.equal(updates.location.placeId, 'ChIJ123');
});

test('validateConfirmedPatch rejects empty body, reversed times, and out-of-trip bounds', () => {
  assert.throws(() => validateConfirmedPatch({}, trip, existing), {
    status: 400,
  });

  assert.throws(
    () =>
      validateConfirmedPatch(
        {
          startTime: '2027-06-10T14:00:00-05:00',
          endTime: '2027-06-10T13:00:00-05:00',
        },
        trip,
        existing,
      ),
    { status: 400 },
  );

  assert.throws(
    () =>
      validateConfirmedPatch(
        {
          startTime: '2027-06-14T10:00:00-05:00',
          endTime: '2027-06-14T11:00:00-05:00',
        },
        trip,
        existing,
      ),
    { code: 'EVENT_OUTSIDE_TRIP' },
  );
});

test('validateConfirmedPatch rejects invalid zones and duplicate categories', () => {
  assert.throws(() => validateConfirmedPatch({ startTimeZone: 'Not/A_Zone' }, trip, existing), {
    status: 400,
  });

  assert.throws(() => validateConfirmedPatch({ categories: ['food', 'food'] }, trip, existing), {
    status: 400,
  });
});
