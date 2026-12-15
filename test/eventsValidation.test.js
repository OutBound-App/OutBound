import test from 'node:test';
import assert from 'node:assert/strict';
import { activityFields } from '../data/eventsValidation.js';

const trip = {
  startDate: new Date('2027-06-10T05:00:00.000Z'),
  endDate: new Date('2027-06-13T05:00:00.000Z'),
};

const validBody = {
  title: 'Art Institute',
  price: '$25',
  notes: 'Meet by the lions.',
  startTime: '2027-06-10T10:00:00-05:00',
  endTime: '2027-06-10T12:00:00-05:00',
  startTimeZone: 'America/Chicago',
  endTimeZone: 'America/Chicago',
  categories: ['culture'],
  location: {
    name: 'Art Institute of Chicago',
    address: '111 S Michigan Ave, Chicago, IL',
    placeId: 'ChIJ123',
    coordinates: { type: 'Point', coordinates: [-87.6237, 41.8796] },
  },
};

test('activityFields accepts a valid proposal body', () => {
  const cleaned = activityFields(validBody, trip);
  assert.equal(cleaned.title, 'Art Institute');
  assert.deepEqual(cleaned.location.coordinates.coordinates, [-87.6237, 41.8796]);
});

test('activityFields rejects missing title, reversed times, and out-of-trip bounds', () => {
  assert.throws(() => activityFields({ ...validBody, title: '   ' }, trip), { status: 400 });
  assert.throws(
    () =>
      activityFields(
        {
          ...validBody,
          startTime: '2027-06-10T14:00:00-05:00',
          endTime: '2027-06-10T13:00:00-05:00',
        },
        trip,
      ),
    { status: 400 },
  );
  assert.throws(
    () =>
      activityFields(
        {
          ...validBody,
          startTime: '2027-06-14T10:00:00-05:00',
          endTime: '2027-06-14T11:00:00-05:00',
        },
        trip,
      ),
    { code: 'EVENT_OUTSIDE_TRIP' },
  );
});

test('activityFields rejects invalid zones, duplicate categories, and bad coords', () => {
  assert.throws(() => activityFields({ ...validBody, startTimeZone: 'Mars/Olympus' }, trip), {
    status: 400,
  });
  assert.throws(() => activityFields({ ...validBody, categories: ['food', 'food'] }, trip), {
    status: 400,
  });
  assert.throws(
    () =>
      activityFields(
        {
          ...validBody,
          location: {
            ...validBody.location,
            coordinates: { type: 'Point', coordinates: [200, 41.8] },
          },
        },
        trip,
      ),
    { status: 400 },
  );
});
