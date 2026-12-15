import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ObjectId } from 'mongodb';
import bcrypt from 'bcryptjs';
import { dbConnection, closeConnection, client } from './config/mongoConnection.js';

// Test data based on Web Project/Database Proposal.docx and the current core scaffold.
export const testPassword = 'OutBound123!';

// Fixed IDs let reruns skip existing samples without deleting or resetting any data.
const seedId = (group, number) =>
  new ObjectId(
    '0b0a0d00' + group.toString(16).padStart(8, '0') + number.toString(16).padStart(8, '0'),
  );

export async function createSeedData() {
  const createdAt = new Date('2026-12-01T15:00:00Z');
  const updatedAt = new Date('2026-12-03T20:00:00Z');
  const names = ['Alice', 'Ben', 'Cara', 'Drew', 'Erin', 'Finn', 'Grace', 'Hugo', 'Iris'];
  const users = await Promise.all(
    names.map(async (name, index) => ({
      _id: seedId(1, index + 1),
      username: 'seed' + name,
      usernameKey: ('seed' + name).toLowerCase(),
      email: name.toLowerCase() + '.seed@example.com',
      hashedPassword: await bcrypt.hash(testPassword, 10),
      createdAt,
      updatedAt: createdAt,
    })),
  );
  const [alice, ben, cara, drew, erin, finn, grace, hugo, iris] = users.map((user) => user._id);
  const chicagoId = seedId(2, 1);
  const cancelledId = seedId(2, 2);
  const emptyId = seedId(2, 3);

  const trips = [
    {
      _id: chicagoId,
      title: 'Seed: Chicago group trip',
      destination: 'Chicago, Illinois',
      details:
        'Three accepted members, one pending invite, one declined invite and one former member.',
      startDate: new Date('2027-06-10T00:00:00-05:00'),
      endDate: new Date('2027-06-13T00:00:00-05:00'),
      timeZone: 'America/Chicago',
      status: 'active',
      hostId: alice,
      members: [
        { userId: alice, status: 'accepted' },
        { userId: ben, status: 'accepted' },
        { userId: cara, status: 'accepted' },
        { userId: drew, status: 'pending' },
        { userId: erin, status: 'rejected' },
      ],
      createdAt,
      updatedAt,
    },
    {
      _id: cancelledId,
      title: 'Seed: Cancelled Boston weekend',
      destination: 'Boston, Massachusetts',
      details: 'Members can read this trip; all writes must be blocked.',
      startDate: new Date('2027-06-20T00:00:00-04:00'),
      endDate: new Date('2027-06-22T00:00:00-04:00'),
      timeZone: 'America/New_York',
      status: 'cancelled',
      hostId: alice,
      members: [
        { userId: alice, status: 'accepted' },
        { userId: ben, status: 'accepted' },
        { userId: drew, status: 'pending' },
      ],
      createdAt,
      updatedAt,
    },
    {
      _id: emptyId,
      title: 'Seed: Empty Hoboken trip',
      destination: 'Hoboken, New Jersey',
      details: 'Host-only trip for testing empty pages and inviting the first member.',
      startDate: new Date('2027-06-25T00:00:00-04:00'),
      endDate: new Date('2027-06-26T00:00:00-04:00'),
      timeZone: 'America/New_York',
      status: 'active',
      hostId: cara,
      members: [{ userId: cara, status: 'accepted' }],
      createdAt,
      updatedAt,
    },
  ];

  const aliceTrips = [
    {
      _id: seedId(2, 4),
      title: 'Seed: Philadelphia day trip',
      destination: 'Philadelphia, Pennsylvania',
      details: 'Visit Reading Terminal Market and Old City.',
      startDate: new Date('2027-07-10T00:00:00-04:00'),
      endDate: new Date('2027-07-11T00:00:00-04:00'),
      hostId: ben,
      aliceStatus: 'accepted',
    },
    {
      _id: seedId(2, 5),
      title: 'Seed: New York museum weekend',
      destination: 'New York, New York',
      details: 'A weekend of museums and galleries.',
      startDate: new Date('2027-07-17T00:00:00-04:00'),
      endDate: new Date('2027-07-19T00:00:00-04:00'),
      hostId: cara,
      aliceStatus: 'pending',
    },
    {
      _id: seedId(2, 6),
      title: 'Seed: Washington DC weekend',
      destination: 'Washington, DC',
      details: 'Explore the National Mall and Smithsonian museums.',
      startDate: new Date('2027-07-24T00:00:00-04:00'),
      endDate: new Date('2027-07-26T00:00:00-04:00'),
      hostId: ben,
      aliceStatus: 'pending',
    },
    {
      _id: seedId(2, 7),
      title: 'Seed: Baltimore harbor day trip',
      destination: 'Baltimore, Maryland',
      details: 'Spend the day around the Inner Harbor.',
      startDate: new Date('2027-07-31T00:00:00-04:00'),
      endDate: new Date('2027-08-01T00:00:00-04:00'),
      hostId: cara,
      aliceStatus: 'rejected',
    },
    {
      _id: seedId(2, 8),
      title: 'Seed: Cancelled Newport weekend',
      destination: 'Newport, Rhode Island',
      details: 'The host cancelled the weekend after Alice accepted.',
      startDate: new Date('2027-08-07T00:00:00-04:00'),
      endDate: new Date('2027-08-09T00:00:00-04:00'),
      status: 'cancelled',
      hostId: ben,
      aliceStatus: 'accepted',
    },
  ].map(({ aliceStatus, ...trip }) => ({
    timeZone: 'America/New_York',
    status: 'active',
    createdAt,
    updatedAt,
    ...trip,
    members: [
      { userId: trip.hostId, status: 'accepted' },
      { userId: alice, status: aliceStatus },
    ],
  }));

  const seattle = {
    _id: seedId(2, 9),
    title: 'Seed: Seattle food and waterfront',
    destination: 'Seattle, Washington',
    details: 'Four travelers are confirmed. The group is deciding which stops to add.',
    startDate: new Date('2027-08-13T00:00:00-07:00'),
    endDate: new Date('2027-08-16T00:00:00-07:00'),
    timeZone: 'America/Los_Angeles',
    hostId: alice,
    members: [
      ...[alice, drew, grace, hugo].map((userId) => ({ userId, status: 'accepted' })),
      { userId: iris, status: 'pending' },
      { userId: erin, status: 'rejected' },
    ],
  };
  const denver = {
    _id: seedId(2, 10),
    title: 'Seed: Denver and Red Rocks',
    destination: 'Denver, Colorado',
    details: 'A flight from Newark, a morning at Red Rocks, and a day in Denver.',
    startDate: new Date('2027-08-20T00:00:00-06:00'),
    endDate: new Date('2027-08-23T00:00:00-06:00'),
    timeZone: 'America/Denver',
    hostId: grace,
    members: [
      ...[grace, alice, finn].map((userId) => ({ userId, status: 'accepted' })),
      { userId: ben, status: 'pending' },
    ],
  };
  const montreal = {
    _id: seedId(2, 11),
    title: 'Seed: Cancelled Montréal getaway',
    destination: 'Montréal, Québec',
    details: 'The itinerary and earlier discussions remain visible to accepted members.',
    startDate: new Date('2027-08-27T00:00:00-04:00'),
    endDate: new Date('2027-08-29T00:00:00-04:00'),
    timeZone: 'America/Toronto',
    status: 'cancelled',
    hostId: erin,
    members: [
      ...[erin, alice, iris].map((userId) => ({ userId, status: 'accepted' })),
      { userId: drew, status: 'pending' },
    ],
  };
  const additionalTrips = [seattle, denver, montreal].map((trip) => ({
    status: 'active',
    createdAt,
    updatedAt,
    ...trip,
  }));

  // No invented Google place IDs: coordinate links work until a real placeId is imported.
  const location = (number, name, address, coordinates) => ({
    _id: seedId(4, number),
    name,
    address,
    coordinates: { type: 'Point', coordinates },
  });
  const comment = (number, authorId, text) => ({
    _id: seedId(5, number),
    authorId,
    comment: text,
    createdAt: new Date('2026-12-02T18:00:00Z'),
  });
  const seedEvent = (number, tripId, timeZone, event) => ({
    _id: seedId(3, number),
    tripId,
    startTimeZone: timeZone,
    endTimeZone: timeZone,
    price: '',
    notes: '',
    status: 'proposed',
    needsReschedule: false,
    forVotes: [],
    againstVotes: [],
    removeVotes: [],
    comments: [],
    createdAt,
    updatedAt,
    ...event,
  });

  const events = [
    {
      title: 'Flight from Newark to Chicago',
      creatorId: alice,
      startTime: new Date('2027-06-10T09:00:00-04:00'),
      endTime: new Date('2027-06-10T10:30:00-05:00'),
      startTimeZone: 'America/New_York',
      endTimeZone: 'America/Chicago',
      status: 'confirmed',
      categories: ['transit'],
      price: 'USD 180 per person',
      location: location(
        1,
        "O'Hare International Airport",
        '10000 W O Hare Ave, Chicago, IL',
        [-87.9073, 41.9742],
      ),
      notes: 'Departure uses New York time; arrival uses Chicago time. The pin marks arrival.',
      comments: [comment(1, alice, 'Meet at Newark airport before departure.')],
    },
    {
      title: 'Millennium Park walk',
      creatorId: ben,
      startTime: new Date('2027-06-10T12:30:00-05:00'),
      endTime: new Date('2027-06-10T13:30:00-05:00'),
      status: 'confirmed',
      categories: ['outdoors'],
      removeVotes: [ben],
      location: location(
        2,
        'Millennium Park',
        '201 E Randolph St, Chicago, IL',
        [-87.6226, 41.8826],
      ),
      comments: [comment(2, ben, 'Can we take a group photo here?')],
    },
    {
      title: 'Lunch after the park',
      creatorId: cara,
      startTime: new Date('2027-06-10T13:30:00-05:00'),
      endTime: new Date('2027-06-10T14:30:00-05:00'),
      status: 'confirmed',
      categories: ['food'],
      price: 'USD 20 per person',
      location: location(
        3,
        'Maggie Daley Park',
        '337 E Randolph St, Chicago, IL',
        [-87.6198, 41.8821],
      ),
      notes: 'Starts exactly when the park walk ends; adjacent intervals do not conflict.',
    },
    {
      title: 'Art Institute visit',
      creatorId: cara,
      startTime: new Date('2027-06-11T10:00:00-05:00'),
      endTime: new Date('2027-06-11T12:00:00-05:00'),
      categories: ['culture'],
      forVotes: [alice],
      againstVotes: [cara],
      price: 'Check current admission prices',
      location: location(
        4,
        'Art Institute of Chicago',
        '111 S Michigan Ave, Chicago, IL',
        [-87.6237, 41.8796],
      ),
      notes: 'Ben can cast the second Yes or No vote to reach the current majority of two.',
      comments: [comment(3, cara, 'Could we visit a different museum instead?')],
    },
    {
      title: 'Riverwalk at an occupied time',
      creatorId: ben,
      startTime: new Date('2027-06-10T13:00:00-05:00'),
      endTime: new Date('2027-06-10T14:00:00-05:00'),
      categories: ['outdoors'],
      needsReschedule: true,
      location: location(
        5,
        'Chicago Riverwalk',
        'Chicago Riverwalk, Chicago, IL',
        [-87.6262, 41.8882],
      ),
      notes: 'Overlaps the confirmed park walk and lunch. Change its time before voting.',
    },
    {
      title: 'Willis Tower waiting for a time edit',
      creatorId: ben,
      startTime: new Date('2027-06-11T14:00:00-05:00'),
      endTime: new Date('2027-06-11T15:00:00-05:00'),
      categories: ['culture'],
      needsReschedule: true,
      forVotes: [alice],
      location: location(6, 'Willis Tower', '233 S Wacker Dr, Chicago, IL', [-87.6359, 41.8789]),
      notes:
        'The conflicting activity was removed. The flag and old vote stay until a valid start/end edit.',
    },
    {
      title: 'Removed afternoon activity',
      creatorId: finn,
      startTime: new Date('2027-06-11T14:00:00-05:00'),
      endTime: new Date('2027-06-11T15:00:00-05:00'),
      status: 'unconfirmed',
      categories: ['outdoors'],
      location: location(7, 'Navy Pier', '600 E Grand Ave, Chicago, IL', [-87.6051, 41.8917]),
      notes:
        'Removed by the host. Finn later left; his historical comment remains, but he has no trip access.',
      comments: [comment(4, finn, 'I suggested this before leaving the trip.')],
    },
    {
      tripId: cancelledId,
      title: 'Boston Common walk',
      creatorId: ben,
      startTime: new Date('2027-06-20T10:00:00-04:00'),
      endTime: new Date('2027-06-20T11:00:00-04:00'),
      startTimeZone: 'America/New_York',
      endTimeZone: 'America/New_York',
      status: 'confirmed',
      categories: ['outdoors'],
      location: location(8, 'Boston Common', '139 Tremont St, Boston, MA', [-71.0656, 42.355]),
      comments: [comment(5, ben, 'This discussion should remain readable after cancellation.')],
    },
  ].map((event, index) => seedEvent(index + 1, chicagoId, 'America/Chicago', event));

  const additionalEvents = [
    {
      trip: seattle,
      title: 'Breakfast at Pike Place Market',
      creatorId: alice,
      startTime: new Date('2027-08-13T09:30:00-07:00'),
      endTime: new Date('2027-08-13T11:00:00-07:00'),
      status: 'confirmed',
      categories: ['food'],
      price: 'USD 15 per person',
      location: location(9, 'Pike Place Market', '85 Pike St, Seattle, WA', [-122.3421, 47.6097]),
      comments: [comment(6, grace, 'Meet at the public market sign.')],
    },
    {
      trip: seattle,
      title: 'Seattle Aquarium visit',
      creatorId: drew,
      startTime: new Date('2027-08-13T11:00:00-07:00'),
      endTime: new Date('2027-08-13T12:30:00-07:00'),
      status: 'confirmed',
      categories: ['culture'],
      removeVotes: [drew, grace],
      location: location(
        10,
        'Seattle Aquarium',
        '1483 Alaskan Way, Seattle, WA',
        [-122.3424, 47.6074],
      ),
      comments: [comment(7, drew, 'Could we leave this time open for the waterfront?')],
    },
    {
      trip: seattle,
      title: 'Picnic at Gas Works Park',
      creatorId: hugo,
      startTime: new Date('2027-08-14T12:00:00-07:00'),
      endTime: new Date('2027-08-14T13:00:00-07:00'),
      status: 'confirmed',
      categories: ['food', 'outdoors'],
      location: location(
        11,
        'Gas Works Park',
        '2101 N Northlake Way, Seattle, WA',
        [-122.3344, 47.6456],
      ),
      comments: [comment(8, hugo, 'Bring a blanket if you have room.')],
    },
    {
      trip: seattle,
      title: 'Space Needle observation deck',
      creatorId: grace,
      startTime: new Date('2027-08-14T15:00:00-07:00'),
      endTime: new Date('2027-08-14T16:00:00-07:00'),
      categories: ['culture'],
      forVotes: [alice, grace],
      againstVotes: [drew],
      location: location(12, 'Space Needle', '400 Broad St, Seattle, WA', [-122.3493, 47.6205]),
      comments: [comment(9, grace, 'We could buy timed tickets after the group decides.')],
    },
    {
      trip: seattle,
      title: 'Seattle Art Museum morning visit',
      creatorId: drew,
      startTime: new Date('2027-08-13T10:30:00-07:00'),
      endTime: new Date('2027-08-13T11:30:00-07:00'),
      categories: ['culture'],
      needsReschedule: true,
      location: location(
        13,
        'Seattle Art Museum',
        '1300 1st Ave, Seattle, WA',
        [-122.3382, 47.6073],
      ),
      notes: 'This proposal overlaps both the market breakfast and the aquarium visit.',
    },
    {
      trip: seattle,
      title: 'Bainbridge Island ferry outing',
      creatorId: hugo,
      startTime: new Date('2027-08-15T10:30:00-07:00'),
      endTime: new Date('2027-08-15T11:30:00-07:00'),
      status: 'unconfirmed',
      categories: ['transit', 'outdoors'],
      location: location(14, 'Colman Dock', '801 Alaskan Way, Seattle, WA', [-122.3385, 47.6023]),
      comments: [comment(10, alice, 'The group decided to keep Sunday free.')],
    },
    {
      trip: denver,
      title: 'Flight from Newark to Denver',
      creatorId: grace,
      startTime: new Date('2027-08-20T08:00:00-04:00'),
      endTime: new Date('2027-08-20T10:25:00-06:00'),
      startTimeZone: 'America/New_York',
      status: 'confirmed',
      categories: ['transit'],
      location: location(
        15,
        'Denver International Airport',
        '8500 Peña Blvd, Denver, CO',
        [-104.6737, 39.8561],
      ),
      comments: [comment(11, alice, 'I will meet you at baggage claim in Denver.')],
    },
    {
      trip: denver,
      title: 'Red Rocks morning walk',
      creatorId: finn,
      startTime: new Date('2027-08-21T09:00:00-06:00'),
      endTime: new Date('2027-08-21T11:00:00-06:00'),
      status: 'confirmed',
      categories: ['outdoors'],
      location: location(
        16,
        'Red Rocks Park and Amphitheatre',
        '18300 W Alameda Pkwy, Morrison, CO',
        [-105.2057, 39.6654],
      ),
      notes: 'Bring water for the walk.',
    },
    {
      trip: denver,
      title: 'Breakfast at Denver Union Station',
      creatorId: alice,
      startTime: new Date('2027-08-22T08:30:00-06:00'),
      endTime: new Date('2027-08-22T09:30:00-06:00'),
      status: 'confirmed',
      categories: ['food', 'transit'],
      location: location(
        17,
        'Denver Union Station',
        '1701 Wynkoop St, Denver, CO',
        [-105.0001, 39.7528],
      ),
      comments: [comment(12, finn, 'Let us meet in the Great Hall.')],
    },
    {
      trip: denver,
      title: 'Denver Botanic Gardens',
      creatorId: grace,
      startTime: new Date('2027-08-21T14:00:00-06:00'),
      endTime: new Date('2027-08-21T16:00:00-06:00'),
      categories: ['outdoors'],
      forVotes: [grace],
      againstVotes: [finn],
      location: location(
        18,
        'Denver Botanic Gardens',
        '1007 York St, Denver, CO',
        [-104.961, 39.7322],
      ),
      comments: [comment(13, finn, 'I would prefer an indoor activity after the morning walk.')],
    },
    {
      trip: montreal,
      title: 'Lunch at Jean-Talon Market',
      creatorId: erin,
      startTime: new Date('2027-08-27T11:30:00-04:00'),
      endTime: new Date('2027-08-27T13:00:00-04:00'),
      status: 'confirmed',
      categories: ['food'],
      location: location(
        19,
        'Jean-Talon Market',
        '7070 Henri-Julien Ave, Montréal, QC',
        [-73.6157, 45.5362],
      ),
      comments: [comment(14, erin, 'We had planned to pick up lunch from the market stalls.')],
    },
    {
      trip: montreal,
      title: 'Old Port walk',
      creatorId: iris,
      startTime: new Date('2027-08-28T10:00:00-04:00'),
      endTime: new Date('2027-08-28T12:00:00-04:00'),
      status: 'confirmed',
      categories: ['culture', 'outdoors'],
      location: location(
        20,
        'Old Port of Montréal',
        '333 Rue de la Commune Ouest, Montréal, QC',
        [-73.5553, 45.5043],
      ),
      comments: [comment(15, iris, 'Keep the waterfront route for a future trip.')],
    },
  ].map(({ trip, ...event }, index) => seedEvent(index + 9, trip._id, trip.timeZone, event));

  // Representative history, rather than a replay of every past ballot.
  const tripCreatedLog = (trip) => ({
    tripId: trip._id,
    actorId: trip.hostId,
    action: 'trip.created',
    targetType: 'trip',
    targetId: trip._id,
    message: 'Trip created.',
    createdAt,
  });
  const eventLogs = (event) => [
    {
      tripId: event.tripId,
      actorId: event.creatorId,
      action: 'event.proposed',
      targetType: 'event',
      targetId: event._id,
      message: 'Activity proposed.',
      createdAt: new Date('2026-12-01T16:00:00Z'),
    },
    ...event.comments.map((entry) => ({
      tripId: event.tripId,
      actorId: entry.authorId,
      action: 'comment.added',
      targetType: 'comment',
      targetId: entry._id,
      message: 'Comment added.',
      createdAt: entry.createdAt,
    })),
  ];

  const logs = [
    ...trips.map(tripCreatedLog),
    ...events.flatMap(eventLogs),
    {
      tripId: chicagoId,
      actorId: alice,
      action: 'invitation.sent',
      targetType: 'invitation',
      targetId: drew,
      message: 'Invitation sent.',
    },
    {
      tripId: chicagoId,
      actorId: erin,
      action: 'invitation.rejected',
      targetType: 'invitation',
      targetId: erin,
      message: 'Invitation declined.',
    },
    {
      tripId: chicagoId,
      actorId: ben,
      action: 'vote.cast',
      targetType: 'event',
      targetId: events[1]._id,
      message: 'Removal vote cast.',
    },
    {
      tripId: chicagoId,
      actorId: alice,
      action: 'event.removed_by_host',
      targetType: 'event',
      targetId: events[6]._id,
      message: 'Host removed the activity; overlapping proposals still need rescheduling.',
    },
    {
      tripId: chicagoId,
      actorId: finn,
      action: 'member.removed',
      targetType: 'membership',
      targetId: finn,
      message: 'Member left; access and votes removed.',
    },
    {
      tripId: cancelledId,
      actorId: alice,
      action: 'trip.cancelled',
      targetType: 'trip',
      targetId: cancelledId,
      message: 'Trip cancelled.',
    },
    ...aliceTrips.map(tripCreatedLog),

    // Append new history so previously seeded log IDs keep their meaning.
    ...additionalTrips.map(tripCreatedLog),
    ...additionalEvents.flatMap(eventLogs),
    {
      tripId: seattle._id,
      actorId: alice,
      action: 'invitation.sent',
      targetType: 'invitation',
      targetId: iris,
      message: 'Invitation sent.',
    },
    {
      tripId: seattle._id,
      actorId: erin,
      action: 'invitation.rejected',
      targetType: 'invitation',
      targetId: erin,
      message: 'Invitation declined.',
    },
    {
      tripId: denver._id,
      actorId: grace,
      action: 'invitation.sent',
      targetType: 'invitation',
      targetId: ben,
      message: 'Invitation sent.',
    },
    {
      tripId: montreal._id,
      actorId: erin,
      action: 'trip.cancelled',
      targetType: 'trip',
      targetId: montreal._id,
      message: 'Trip cancelled.',
    },
  ];

  return {
    users,
    trips: [...trips, ...aliceTrips, ...additionalTrips],
    events: [...events, ...additionalEvents],
    logs: logs.map((log, index) => ({
      _id: seedId(6, index + 1),
      createdAt: updatedAt,
      ...log,
    })),
  };
}

export function validateSeedData(data) {
  const ids = (records) => records.map((record) => record._id.toHexString());
  const userIds = new Set(ids(data.users));
  for (const documents of Object.values(data)) {
    assert.equal(new Set(ids(documents)).size, documents.length, 'Duplicate seed ID');
  }
  for (const trip of data.trips) {
    assert(trip.startDate < trip.endDate, 'Invalid trip dates');
    assert.equal(
      new Set(trip.members.map((member) => member.userId.toHexString())).size,
      trip.members.length,
    );
    assert(
      trip.members.some(
        (member) => member.userId.equals(trip.hostId) && member.status === 'accepted',
      ),
    );
    for (const member of trip.members) assert(userIds.has(member.userId.toHexString()));
  }
  for (const event of data.events) {
    const trip = data.trips.find((trip) => trip._id.equals(event.tripId));
    assert(trip && userIds.has(event.creatorId.toHexString()), 'Missing trip or creator');
    assert(
      trip.startDate <= event.startTime &&
        event.startTime < event.endTime &&
        event.endTime <= trip.endDate,
    );
    const accepted = new Set(
      trip.members
        .filter((member) => member.status === 'accepted')
        .map((member) => member.userId.toHexString()),
    );
    const votes = [...event.forVotes, ...event.againstVotes, ...event.removeVotes].map((id) =>
      id.toHexString(),
    );
    assert.equal(new Set(votes).size, votes.length, 'Duplicate or conflicting votes');
    assert(
      votes.every((id) => accepted.has(id)),
      'Ineligible voter',
    );
    assert(event.status === 'proposed' || (!event.forVotes.length && !event.againstVotes.length));
    assert(event.status === 'confirmed' || !event.removeVotes.length);
    assert.equal(event.location.coordinates.type, 'Point');
    const [lng, lat] = event.location.coordinates.coordinates;
    assert(
      Number.isFinite(lng) && Math.abs(lng) <= 180 && Number.isFinite(lat) && Math.abs(lat) <= 90,
    );
    for (const entry of event.comments) assert(userIds.has(entry.authorId.toHexString()));
    if (event.status === 'confirmed') {
      assert(!event.needsReschedule);
      assert(
        !data.events.some(
          (other) =>
            other !== event &&
            other.tripId.equals(trip._id) &&
            other.status === 'confirmed' &&
            event.startTime < other.endTime &&
            other.startTime < event.endTime,
        ),
        'Confirmed activities overlap',
      );
    }
  }
  const targets = {
    trip: new Set(ids(data.trips)),
    event: new Set(ids(data.events)),
    comment: new Set(ids(data.events.flatMap((event) => event.comments))),
    invitation: userIds,
    membership: userIds,
  };
  for (const log of data.logs) {
    assert(
      data.trips.some((trip) => trip._id.equals(log.tripId)) &&
        userIds.has(log.actorId.toHexString()),
    );
    assert(targets[log.targetType]?.has(log.targetId.toHexString()), 'Missing log target');
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== '--check' && arg !== '--reset')) {
    throw new Error('Usage: node seed.js [--check | --reset]');
  }
  const hasCheck = args.includes('--check');
  const shouldReset = args.includes('--reset');
  if (hasCheck && shouldReset) {
    throw new Error('Cannot combine --check and --reset.');
  }
  const data = await createSeedData();
  validateSeedData(data);
  if (hasCheck) {
    console.log('Seed data checks passed. No database connection or writes.');
    return;
  }
  if (process.env.NODE_ENV === 'production')
    throw new Error('Seed data is for development/testing only.');

  try {
    const db = await dbConnection();
    if (shouldReset) {
      await db.dropDatabase();
      console.log('Dropped database: ' + db.databaseName);
    }
    // Delay this import: the current collection module also opens connections at import time.
    const collections = await import('./config/mongoCollections.js');
    const userCollection = await collections.users();
    await userCollection.createIndex({ email: 1 }, { unique: true });
    await userCollection.createIndex({ usernameKey: 1 }, { unique: true });

    // Stop on account collisions instead of linking a trip to a different person's account.
    for (const user of data.users) {
      const existing = await userCollection.findOne({
        $or: [{ _id: user._id }, { email: user.email }, { usernameKey: user.usernameKey }],
      });
      if (
        existing &&
        (!existing._id.equals(user._id) ||
          existing.email !== user.email ||
          existing.usernameKey !== user.usernameKey)
      ) {
        throw new Error('Seed account conflicts with an existing account: ' + user.email);
      }
    }

    console.log('Seeding database: ' + db.databaseName);
    for (const [name, documents] of Object.entries(data)) {
      const collection = await collections[name]();
      const result = await collection.bulkWrite(
        documents.map((document) => ({
          updateOne: {
            filter: { _id: document._id },
            update: { $setOnInsert: document },
            upsert: true,
          },
        })),
      );
      console.log(
        name +
          ': ' +
          result.upsertedCount +
          ' inserted, ' +
          result.matchedCount +
          ' already present.',
      );
    }
    console.log('Test accounts: ' + data.users.map((user) => user.email).join(', '));
    console.log('Password for newly inserted accounts: ' + testPassword);
    console.log(
      shouldReset
        ? 'Done. Database was reset and seeded.'
        : 'Done. Existing documents and sessions were preserved.',
    );
  } finally {
    if (client) await closeConnection();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch((error) => {
    console.error('Seed failed: ' + error.message);
    process.exitCode = 1;
  });
}
