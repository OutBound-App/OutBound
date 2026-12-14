// Use the existing collection functions.
import {
  getTripsCollection,
  getUsersCollection,
  getLogsCollection,
  getEventsCollection,
} from '../config/mongoCollections.js';
import { dbConnection, client } from '../config/mongoConnection.js';
import {
  invalidField,
  fail,
  parseObjectId,
  validateAllowedFields,
  validateTextField,
} from '../helpers.js';
import { isValidTrip } from './tripsValidation.js';
import { reconcileRounds } from './events.js';
import { ObjectId } from 'mongodb';
import { DateTime } from 'luxon';

/** Return {items: TripSummary[]} for accepted trips. */
export async function listTrips(actorId) {
  const viewerId = parseObjectId(actorId, 'actorId');

  const trips = await getTripsCollection
    .find({
      members: { $elemMatch: { userId: viewerId, status: 'accepted' } },
    })
    .sort({ startDate: 1, _id: 1 })
    .toArray();

  return {
    items: trips.map((trip) => {
      const role = trip.hostId.equals(viewerId) ? 'host' : 'member';
      return toTripSummary(trip, role);
    }),
  };
}

/** Create a trip; return TripDetail. */
export async function createTrip(actorId, body) {
  const hostId = parseObjectId(actorId, 'actorId');
  const fields = isValidTrip(body);

  const now = new Date();

  const newTrip = {
    ...fields,
    _id: new ObjectId(),
    hostId,
    members: [{ userId: hostId, status: 'accepted' }],
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };

  const newLog = {
    tripId: newTrip._id,
    actorId: hostId,
    action: 'trip.created',
    targetType: 'trip',
    targetId: newTrip._id,
    message: 'Trip created.',
    createdAt: now,
  };

  // Save trip and trip.created log together; return tripDetail: {trip,role,capabilities}.
  await dbConnection();
  const session = client.startSession();

  try {
    return await session.withTransaction(async () => {
      const insertedTrip = await getTripsCollection.insertOne(newTrip, {
        session,
      });
      await getLogsCollection.insertOne(newLog, { session });

      newTrip._id = insertedTrip.insertedId;

      return toTripDetail(newTrip, 'host');
    });
  } finally {
    await session.endSession();
  }
}

/** Return tripDetail: {trip,role,capabilities}. */
export async function getTrip(tripId, actorId) {
  const trip = await readTrip(tripId, actorId);
  const userId = parseObjectId(actorId, 'actorId');
  const role = trip.hostId.equals(userId) ? 'host' : 'member';

  return toTripDetail(trip, role);
}

/** Edit trip settings; return TripDetail. */
export async function updateTrip(tripId, actorId, body) {
  const session = client.startSession();
  let savedTrip;

  try {
    savedTrip = await session.withTransaction(async () => {
      //read trip and require host membership; throw 403 FORBIDDEN if not host.
      const existingTrip = await readTrip(tripId, actorId, { session });
      requireHost(existingTrip, actorId);
      //require active trip; throw 409 TRIP_CANCELLED if cancelled.
      requireActive(existingTrip);
      // Merge existing trip with body and validate;
      const updatedBody = isValidTrip(body, existingTrip);

      // validate the trip window
      const scheduleChanged =
        updatedBody.startDate.getTime() !== existingTrip.startDate.getTime() ||
        updatedBody.endDate.getTime() !== existingTrip.endDate.getTime() ||
        updatedBody.timeZone !== existingTrip.timeZone;

      if (scheduleChanged) {
        // Validate that all proposed/confirmed events are still within the new trip window.
        const events = await getEventsCollection
          .find({ tripId: existingTrip._id }, { session })
          .toArray();
        validateTripBounds(updatedBody, events);
      }

      const updatedAt = new Date();
      // Save and log trip.edited. Zone changes must not shift event times.
      const updatedTrip = await getTripsCollection.findOneAndUpdate(
        { _id: existingTrip._id },
        { $set: { ...updatedBody, updatedAt } },
        { session, returnDocument: 'after' },
      );

      await getLogsCollection.insertOne(
        {
          tripId: existingTrip._id,
          actorId: existingTrip.hostId,
          action: 'trip.edited',
          targetType: 'trip',
          targetId: existingTrip._id,
          message: 'Trip settings updated.',
          createdAt: new Date(),
        },
        { session },
      );

      return updatedTrip;
    });
  } finally {
    await session.endSession();
  }

  return toTripDetail(savedTrip, 'host');
}

/** Cancel without deleting trip content; return TripDetail. */
export async function cancelTrip(tripId, actorId) {
  // Host only: cancel and log trip.cancelled and disable all writes.
  const session = client.startSession();
  let cancelTrip;
  try {
    cancelTrip = await session.withTransaction(async () => {
      const trip = await readTrip(tripId, actorId, { session });
      requireHost(trip, actorId);
      requireActive(trip);

      const cancelledTrip = await getTripsCollection.findOneAndUpdate(
        { _id: trip._id, hostId: trip.hostId },
        { $set: { status: 'cancelled', updatedAt: new Date() } },
        { session, returnDocument: 'after' },
      );

      await getLogsCollection.insertOne(
        {
          tripId: trip._id,
          actorId: trip.hostId,
          action: 'trip.cancelled',
          targetType: 'trip',
          targetId: trip._id,
          message: 'Trip cancelled.',
          createdAt: new Date(),
        },
        { session },
      );
      return cancelledTrip;
    });
  } finally {
    await session.endSession();
  }
  return toTripDetail(cancelTrip, 'host');
}

/** Return {items: MembershipView[]}. */
export async function listMembers(tripId, actorId) {
  // Require accepted membership; show names/roles and hide pending/rejected members from non-hosts.
  const trip = await readTrip(tripId, actorId);
  const isHost = trip.hostId.equals(parseObjectId(actorId, 'actorId'));
  const visibleMembers = isHost
    ? trip.members
    : trip.members.filter((member) => member.status === 'accepted');
  return {
    items: await toMembershipView(visibleMembers, trip.hostId),
  };
}

/** Return at most ten {id,username} results. */
export async function searchInvitees(tripId, actorId, filters) {
  // Host only: validate bounded q text, search username prefix or exact email; escape regex input.
  const trip = await readTrip(tripId, actorId);
  requireHost(trip, actorId);
  requireActive(trip);
  validateAllowedFields(filters, ['q']);
  const q = validateTextField(filters, 'q', 254);
  const escapedQuery = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  // Exclude accepted/pending users; allow re-invites the rejected and hide email addresses.
  const excludedUserIds = trip.members
    .filter((m) => m.status === 'accepted' || m.status === 'pending')
    .map((m) => m.userId);

  const users = await getUsersCollection
    .find(
      {
        _id: { $nin: excludedUserIds },
        $or: [
          { username: new RegExp(`^${escapedQuery}`, 'i') },
          { email: new RegExp(`^${escapedQuery}$`, 'i') },
        ],
      },
      { projection: { username: 1 }, limit: 10 },
    )
    .toArray();

  return {
    items: users.map((u) => ({
      id: u._id.toHexString(),
      username: u.username,
    })),
  };
}

/** Accept {userId}; return {membership}. */
export async function inviteMember(tripId, actorId, body) {
  validateAllowedFields(body, ['userId']);

  const session = client.startSession();

  try {
    return await session.withTransaction(async () => {
      // In an active-trip transaction, require host and registered user; duplicates return 409 EXISTING_MEMBERSHIP.
      const trip = await readTrip(tripId, actorId, { session });
      requireHost(trip, actorId);
      requireActive(trip);

      // Validate userId
      const userId = parseObjectId(body.userId, 'userId');

      // Check if duplicated
      const memberIdx = trip.members.findIndex((m) => m.userId.equals(userId));
      const status = trip.members[memberIdx]?.status;

      if (status === 'accepted' || status === 'pending') {
        fail(409, 'EXISTING_MEMBERSHIP', 'User is already a member or has a pending invitation.');
      }

      // Check if registered user
      const user = await getUsersCollection.findOne(
        { _id: userId },
        { session, projection: { username: 1 } },
      );
      if (!user) {
        fail(404, 'NOT_FOUND', 'The user to be invited does not exist.');
      }

      // update the member status
      const members = [...trip.members];
      if (memberIdx === -1) {
        members.push({ userId, status: 'pending' });
      } else {
        // Update the existing member's status to 'pending' if they were previously rejected.
        members[memberIdx] = { ...members[memberIdx], status: 'pending' };
      }

      // Keep one pending entry per user and log invitation.sent.
      const now = new Date();
      await getTripsCollection.findOneAndUpdate(
        { _id: trip._id },
        { $set: { members, updatedAt: now } },
        { session },
      );

      await getLogsCollection.insertOne(
        {
          tripId: trip._id,
          actorId: trip.hostId,
          action: 'invitation.sent',
          targetType: 'invitation',
          targetId: userId,
          message: 'Invitation sent.',
          createdAt: now,
        },
        { session },
      );

      return {
        membership: {
          userId: user._id.toHexString(),
          username: user.username,
          status: 'pending',
          role: 'member',
        },
      };
    });
  } finally {
    await session.endSession();
  }
}

/** Return {items: InvitationView[]} for the signed-in recipient. */
export async function listInvitations(actorId) {
  // List own pending invites to active trips with host/dates; no accepted membership needed.
  const userId = parseObjectId(actorId, 'actorId');
  const trips = await getTripsCollection
    .find({
      status: 'active',
      members: { $elemMatch: { userId, status: 'pending' } },
    })
    .sort({ startDate: 1, _id: 1 })
    .toArray();

  const hostIds = trips.map((t) => t.hostId);
  const hosts = await getUsersCollection
    .find({ _id: { $in: hostIds } }, { projection: { _id: 1, username: 1 } })
    .toArray();

  return {
    items: trips.map((trip) => {
      return {
        tripId: trip._id.toHexString(),
        title: trip.title,
        destination: trip.destination,
        startDate: trip.startDate.toISOString(),
        endDate: trip.endDate.toISOString(),
        displayStartDate: DateTime.fromJSDate(trip.startDate, {
          zone: trip.timeZone,
        }).toISODate(),

        displayEndDate: DateTime.fromJSDate(trip.endDate, {
          zone: trip.timeZone,
        })
          .minus({ milliseconds: 1 })
          .toISODate(),
        hostUsername: hosts.find((h) => h._id.equals(trip.hostId))?.username || 'Unknown user',
      };
    }),
  };
}

/** Accept {decision}; return {membership}. */
export async function respondToInvitation(tripId, actorId, body) {
  //Accept {decision:accepted|rejected} only;
  validateAllowedFields(body, ['decision']);
  if (body.decision !== 'accepted' && body.decision !== 'rejected') {
    invalidField('decision', 'Expected "accepted" or "rejected".');
  }
  const { decision } = body;
  const session = client.startSession();

  try {
    return await session.withTransaction(async () => {
      const trip = await readTrip(tripId, actorId, {
        status: 'pending',
        session,
      });
      requireActive(trip);

      const userId = parseObjectId(actorId, 'actorId');
      const user = await getUsersCollection.findOne(
        { _id: userId },
        { session, projection: { username: 1 } },
      );

      // Log invitation.accepted/rejected; cancelled trips return 409 TRIP_CANCELLED.
      const memberIdx = trip.members.findIndex(
        (m) => m.userId.equals(userId) && m.status === 'pending',
      );
      trip.members[memberIdx].status = decision;

      const now = new Date();
      const updatedTrip = await getTripsCollection.findOneAndUpdate(
        { _id: trip._id },
        { $set: { members: trip.members, updatedAt: now } },
        { session, returnDocument: 'after' },
      );

      // Recount pending proposals after acceptance. Keep confirmed events.
      if (decision === 'accepted') {
        await reconcileRounds({
          db: await dbConnection(),
          session,
          trip: updatedTrip,
          actorId: userId,
        });
      }

      await getLogsCollection.insertOne(
        {
          tripId: trip._id,
          actorId: userId,
          action: `invitation.${body.decision}`,
          targetType: 'invitation',
          targetId: userId,
          message: `Invitation ${body.decision}.`,
          createdAt: now,
        },
        { session },
      );

      return {
        membership: {
          userId: user._id.toHexString(),
          username: user.username,
          status: body.decision,
          role: 'member',
        },
      };
    });
  } finally {
    await session.endSession();
  }
}

/** Host removes a member/invitation, or an accepted member leaves themself. */
export async function removeMember(tripId, actorId, userId) {
  // allow host removal or self-leave, but never remove the host.
  const callerId = parseObjectId(actorId, 'actorId');
  const targetId = parseObjectId(userId, 'userId');
  const session = client.startSession();

  try {
    await session.withTransaction(async () => {
      const trip = await readTrip(tripId, actorId, { session });
      requireActive(trip);

      if (trip.hostId.equals(targetId)) {
        fail(403, 'FORBIDDEN', 'The trip host cannot be removed.');
      }
      if (!trip.hostId.equals(callerId) && !callerId.equals(targetId)) {
        fail(403, 'FORBIDDEN', 'Only the host can remove other members.');
      }

      // Remove membership and votes, recount pending proposals and log member.removed.
      const members = trip.members.filter((member) => !member.userId.equals(targetId));
      if (members.length === trip.members.length) {
        fail(404, 'NOT_FOUND', 'Trip membership not found.');
      }

      const now = new Date();
      const updatedTrip = await getTripsCollection.findOneAndUpdate(
        { _id: trip._id },
        { $set: { members, updatedAt: now } },
        { session, returnDocument: 'after' },
      );

      // Keep confirmed events. Revoke page/API access immediately.
      await getEventsCollection.updateMany(
        {
          tripId: trip._id,
          $or: [{ forVotes: targetId }, { againstVotes: targetId }, { removeVotes: targetId }],
        },
        {
          $pull: {
            forVotes: targetId,
            againstVotes: targetId,
            removeVotes: targetId,
          },
          $set: { updatedAt: now },
        },
        { session },
      );

      await reconcileRounds({
        db: await dbConnection(),
        session,
        trip: updatedTrip,
        actorId: callerId,
      });

      await getLogsCollection.insertOne(
        {
          tripId: trip._id,
          actorId: callerId,
          action: `member.removed`,
          targetType: 'membership',
          targetId: targetId,
          message: `Member removed`,
          createdAt: now,
        },
        { session },
      );
    });
  } finally {
    await session.endSession();
  }
}

// Output helpers
function toTripSummary(trip, role = 'member') {
  return {
    id: trip.insertedId?.toHexString() || trip._id?.toHexString(),
    title: trip.title,
    destination: trip.destination,

    startDate: trip.startDate.toISOString(),
    endDate: trip.endDate.toISOString(),
    timeZone: trip.timeZone,

    displayStartDate: DateTime.fromJSDate(trip.startDate, {
      zone: trip.timeZone,
    }).toISODate(),

    displayEndDate: DateTime.fromJSDate(trip.endDate, { zone: trip.timeZone })
      .minus({ milliseconds: 1 })
      .toISODate(),

    status: trip.status,
    role: role,
  };
}

async function toTripRecord(trip, role = 'member') {
  const { role: _summaryRole, ...summaryFields } = toTripSummary(trip, role);
  const membershipView = await toMembershipView(trip.members, trip.hostId);
  const filteredMembers =
    role === 'host' ? membershipView : membershipView.filter((m) => m.status === 'accepted');
  return {
    ...summaryFields,
    details: trip.details,
    hostId: trip.hostId.toHexString(),

    members: filteredMembers,

    createdAt: trip.createdAt.toISOString(),
    updatedAt: trip.updatedAt.toISOString(),
  };
}

async function toTripDetail(trip, role = 'member') {
  const tripRecord = await toTripRecord(trip, role);
  return {
    trip: tripRecord,
    role: role,
    capabilities: getCapabilities(role, trip.status),
  };
}

async function toMembershipView(members, hostId = null) {
  if (hostId !== null && typeof hostId !== 'string') {
    hostId = hostId.toHexString();
  }

  const users = await getUsersCollection
    .find({ _id: { $in: members.map((member) => member.userId) } }, { projection: { username: 1 } })
    .toArray();

  const usernames = new Map(users.map((user) => [user._id.toHexString(), user.username]));

  return members.map((m) => {
    const userId = m.userId.toHexString();
    return {
      userId: userId,
      username: usernames.get(userId) ?? 'Unknown user',
      status: m.status,
      role: hostId !== null && m.userId.toHexString() === hostId ? 'host' : 'member',
    };
  });
}

function getCapabilities(role, status = 'active') {
  const activeHost = status === 'active' && role === 'host';

  return {
    canEditTrip: activeHost,
    canCancelTrip: activeHost,
    canInvite: activeHost,
    canRemoveMembers: activeHost,
    canLeave: status === 'active' && role === 'member',
  };
}

// Input validation.

/** Validate a changed trip window against current activity instants. */
export function validateTripBounds(trip, events) {
  // Keep proposed/confirmed events within the trip; ignore historical events.
  for (const event of events) {
    if (event.status !== 'proposed' && event.status !== 'confirmed') {
      continue;
    }

    const fits =
      trip.startDate <= event.startTime &&
      event.startTime < event.endTime &&
      event.endTime <= trip.endDate;

    if (!fits) {
      fail(409, 'EVENT_OUTSIDE_TRIP', `${event.title} is outside the new trip window.`);
    }
  }
}

// Trip access and transactions, shared with event services.

export const readTrip = async (tripId, actorId, { status = 'accepted', session } = {}) => {
  tripId = parseObjectId(tripId, 'tripId');
  actorId = parseObjectId(actorId, 'actorId');

  // Match trip ID and userId/status in one members entry via $elemMatch; otherwise 404 NOT_FOUND.
  const Trip = await getTripsCollection.findOne(
    {
      _id: tripId,
      members: { $elemMatch: { userId: actorId, status: status } },
    },
    { session: session },
  );
  if (!Trip) {
    fail(404, 'NOT_FOUND', status === 'pending' ? 'Trip invitation not found.' : 'Trip not found.');
  }

  return Trip;
};

export const requireHost = (trip, actorId) => {
  //Require actorId=trip.hostId; otherwise 403 FORBIDDEN.
  actorId = parseObjectId(actorId, 'actorId');
  if (!trip.hostId.equals(actorId)) {
    fail(403, 'FORBIDDEN', 'Only the host can perform this action.');
  }
};

export const requireActive = (trip) => {
  // Block all cancelled-trip writes with 409 TRIP_CANCELLED, including deletes and leaving.
  if (trip.status === 'cancelled') {
    fail(409, 'TRIP_CANCELLED', 'Trip is cancelled; no further changes are allowed.');
  }
};

/**
 * @author tianyi
 * @date 2026-12-12 09:20
 * @description Common start for a trip write: check the person is on the trip and it
 *   is not cancelled, bump trip.revision, then run the write.
 */
export async function withTripMutation(tripId, actorId, operation, membership = 'accepted') {
  const db = await dbConnection();
  const found = await readTrip(tripId, actorId, { status: membership });
  requireActive(found);
  const trip = await db
    .collection('trips')
    .findOneAndUpdate({ _id: found._id }, { $inc: { revision: 1 } }, { returnDocument: 'after' });
  return operation({ db, trip, actorId: String(actorId) });
}
