// Reading activities and turning stored documents into what pages and the API return.
import { ObjectId } from 'mongodb';
import { DateTime } from 'luxon';
import { dbConnection } from '../config/mongoConnection.js';
import { fail, invalidField, parseObjectId, validateAllowedFields } from '../helpers.js';
import { overlapIds, votingSummary } from './eventRules.js';
import { readTrip } from './trips.js';

const categoryNames = ['food', 'transit', 'lodging', 'culture', 'outdoors', 'other'];
const statusNames = ['proposed', 'confirmed', 'unconfirmed'];

/**
 * @author tianyi
 * @date 2026-12-12 09:30
 * @description Find one activity that really belongs to this trip, or answer 404.
 */
export async function findEvent({ db, session, trip }, eventId) {
  const event = await db
    .collection('events')
    .findOne({ _id: parseObjectId(eventId, 'eventId'), tripId: trip._id }, { session });
  if (!event) fail(404, 'NOT_FOUND', 'Activity not found.');
  return event;
}

/**
 * @author tianyi
 * @date 2026-12-12 09:30
 * @description Look up usernames in one query. Only id and username ever leave here.
 *   Switch to users.getPublicUsers once the account code has it.
 */
export async function publicProfiles(userIds, { db, session }) {
  const ids = [...new Map(userIds.map((id) => [String(id), id])).values()];
  const found = await db
    .collection('users')
    .find({ _id: { $in: ids } }, { session, projection: { username: 1 } })
    .toArray();
  const names = new Map(found.map((user) => [String(user._id), user.username]));

  return new Map(
    ids.map((id) => [
      String(id),
      { id: String(id), username: names.get(String(id)) ?? 'Deleted user' },
    ]),
  );
}

/**
 * @author tianyi
 * @date 2026-12-12 09:30
 * @description One comment as the reader sees it. Only its author gets canDelete.
 */
export function commentView(comment, profiles, trip, actorId) {
  const authorId = String(comment.authorId);
  return {
    id: String(comment._id),
    authorId,
    author: profiles.get(authorId),
    comment: comment.comment,
    createdAt: comment.createdAt.toISOString(),
    canDelete: trip.status === 'active' && authorId === String(actorId),
  };
}

/**
 * @author tianyi
 * @date 2026-12-12 09:30
 * @description Comments oldest first.
 */
export function sortComments(comments = []) {
  return [...comments].sort(
    (a, b) => a.createdAt - b.createdAt || String(a._id).localeCompare(String(b._id)),
  );
}

/**
 * @author tianyi
 * @date 2026-12-12 09:30
 * @description Build the response for one activity: who made it, the vote, clashes
 *   and which buttons this person gets. Detail also carries comments and voter IDs.
 *   Check access before calling this.
 */
export async function eventView(event, trip, actorId, context, detailed = false) {
  const { db, session } = context;
  const confirmed =
    context.confirmed ??
    (await db
      .collection('events')
      .find({ tripId: trip._id, status: 'confirmed' }, { session })
      .toArray());
  const comments = sortComments(event.comments);
  const profiles = await publicProfiles(
    [event.creatorId, ...(detailed ? comments.map((c) => c.authorId) : [])],
    context,
  );

  const me = String(actorId);
  const active = trip.status === 'active';
  const isHost = String(trip.hostId) === me;
  const isCreator = String(event.creatorId) === me;
  const proposed = event.status === 'proposed';
  const isConfirmed = event.status === 'confirmed';
  const voting = votingSummary(event, trip, actorId);
  const clashes = overlapIds(event, confirmed).map(String);
  const withdrawAdd = proposed && voting.canWithdraw;
  const withdrawRemove = isConfirmed && voting.canWithdraw;
  const location = event.location ?? {};

  const view = {
    id: String(event._id),
    tripId: String(event.tripId),
    creatorId: String(event.creatorId),
    creator: profiles.get(String(event.creatorId)),
    title: event.title,
    price: event.price ?? '',
    notes: event.notes ?? '',
    startTime: event.startTime.toISOString(),
    endTime: event.endTime.toISOString(),
    startTimeZone: event.startTimeZone,
    endTimeZone: event.endTimeZone,
    categories: event.categories ?? [],
    location: {
      id: String(location._id ?? ''),
      name: location.name ?? '',
      address: location.address ?? '',
      placeId: location.placeId ?? '',
      coordinates: location.coordinates,
    },
    status: event.status,
    needsReschedule: Boolean(event.needsReschedule),
    timeConflict: clashes.length > 0,
    conflictingEventIds: clashes,
    commentCount: comments.length,
    voting,
    capabilities: {
      canEditProposal: active && proposed && (isHost || isCreator),
      canEditConfirmed: active && isConfirmed && isHost,
      canRemoveDirectly: active && isConfirmed && isHost,
      canVoteAdd: active && proposed && !event.needsReschedule,
      canVoteRemove: active && isConfirmed,
      canWithdraw: withdrawAdd || withdrawRemove,
      canWithdrawAdd: withdrawAdd,
      canWithdrawRemove: withdrawRemove,
      canComment: active && (proposed || isConfirmed),
    },
    createdAt: event.createdAt?.toISOString(),
    updatedAt: event.updatedAt?.toISOString(),
  };

  if (!detailed) return view;
  return {
    ...view,
    comments: comments.map((comment) => commentView(comment, profiles, trip, actorId)),
    forVotes: (event.forVotes ?? []).map(String),
    againstVotes: (event.againstVotes ?? []).map(String),
    removeVotes: (event.removeVotes ?? []).map(String),
  };
}

/**
 * @author tianyi
 * @date 2026-12-12 09:30
 * @description The {event, tripRevision} answer used by every single activity request.
 */
export async function eventDetail(context, eventId) {
  const event = await findEvent(context, eventId);
  return {
    event: await eventView(event, context.trip, context.actorId, context, true),
    tripRevision: context.trip.revision ?? 0,
  };
}

/**
 * @author tianyi
 * @date 2026-12-12 09:30
 * @description Full activity for an accepted member. Cancelled trips can still be read.
 */
export async function getEvent(tripId, actorId, eventId) {
  const trip = await readTrip(tripId, actorId);
  return eventDetail({ db: await dbConnection(), trip, actorId: String(actorId) }, eventId);
}

/**
 * @author tianyi
 * @date 2026-12-12 09:30
 * @description Turn day, category and creator filters into a Mongo query for confirmed
 *   activities. A day runs from midnight to midnight in the trip's own time zone.
 */
export function scheduleFilter(trip, filters = {}, dayRequired = false) {
  validateAllowedFields({ ...filters }, ['day', 'category', 'creatorId']);
  const { day, category, creatorId } = filters;
  const query = { tripId: trip._id, status: 'confirmed' };

  if (day !== undefined || dayRequired) {
    const start =
      typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day)
        ? DateTime.fromISO(day, { zone: trip.timeZone })
        : null;
    if (!start?.isValid || start.toJSDate() < trip.startDate || start.toJSDate() >= trip.endDate) {
      invalidField('day', 'Pick a day inside the trip.');
    }
    query.startTime = {
      $gte: start.toJSDate(),
      $lt: start.plus({ days: 1 }).toJSDate(),
    };
  }
  if (category !== undefined) {
    if (!categoryNames.includes(category)) invalidField('category', 'Unknown category.');
    query.categories = category;
  }
  if (creatorId !== undefined) {
    if (typeof creatorId !== 'string' || !ObjectId.isValid(creatorId)) {
      invalidField('creatorId', 'Expected a 24-character hexadecimal ID.');
    }
    query.creatorId = ObjectId.createFromHexString(creatorId);
  }
  return query;
}

/**
 * @author tianyi
 * @date 2026-12-12 09:30
 * @description Activity list for a trip. Without a status you get proposed and confirmed.
 */
export async function listEvents(tripId, actorId, status, filters = {}) {
  const trip = await readTrip(tripId, actorId);
  if (status !== undefined && !statusNames.includes(status)) {
    invalidField('status', 'Unknown status.');
  }
  const query = scheduleFilter(trip, filters);
  query.status = status ?? { $in: ['proposed', 'confirmed'] };

  const db = await dbConnection();
  const events = db.collection('events');
  const found = await events.find(query).sort({ startTime: 1, _id: 1 }).toArray();
  const confirmed = await events.find({ tripId: trip._id, status: 'confirmed' }).toArray();
  const context = { db, confirmed };

  return {
    items: await Promise.all(found.map((event) => eventView(event, trip, actorId, context))),
  };
}
