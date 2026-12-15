// Use the existing collection functions.

// Reading, voting and comments are in their own files. Import them from here as before.
import { ObjectId } from 'mongodb';
import { DateTime, IANAZone } from 'luxon';
import {
  fail,
  invalidField,
  isPlainObject,
  validateAllowedFields,
  validateTextField,
} from '../helpers.js';
import { overlapIds } from './eventRules.js';
import { eventDetail } from './eventView.js';
import { validateLocationInput } from './googleMaps.js';
import { writeLog } from './logs.js';
import { getTripWriteContext } from './trips.js';
import { activityFields } from './eventsValidation.js';

export {
  getEvent,
  listEvents,
  eventView,
  eventDetail,
  findEvent,
  scheduleFilter,
} from './eventView.js';
export {
  castAddVote,
  withdrawAddVote,
  castRemoveVote,
  withdrawRemoveVote,
  reconcileRounds,
} from './votes.js';
export { listComments, addComment, deleteComment } from './comments.js';
export { voteFields, votingSummary, overlapIds } from './eventRules.js';
export {
  listItinerary,
  listMap,
  editConfirmedEvent,
  removeConfirmedEvent,
  getItineraryPageData,
} from './itinerary.js';
export { buildTripDays } from './itineraryView.js';
export { validateLocationInput, googleMapLinks, googleDirectionsLinks } from './googleMaps.js';

const ALLOWED_CATEGORIES = ['food', 'transit', 'lodging', 'culture', 'outdoors', 'other'];
const CREATE_EVENT_FIELDS = [
  'title',
  'price',
  'notes',
  'startTime',
  'endTime',
  'startTimeZone',
  'endTimeZone',
  'categories',
  'location',
];

function validateOffsetInstant(value, fieldName) {
  if (typeof value !== 'string' || !/(Z|[+-]\d{2}:\d{2})$/.test(value.trim())) {
    invalidField(fieldName, 'Provide an ISO timestamp with Z or UTC offset.');
  }
  const parsed = DateTime.fromISO(value.trim(), { setZone: true });
  if (!parsed.isValid) invalidField(fieldName, 'Invalid timestamp.');
  return parsed.toJSDate();
}

function validateZone(value, fieldName) {
  if (typeof value !== 'string' || !value.trim() || !IANAZone.isValidZone(value.trim())) {
    invalidField(fieldName, 'Provide a valid IANA time zone.');
  }
  return value.trim();
}

function validateCategories(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value)) invalidField('categories', 'Categories must be an array.');
  if (value.length > 5) invalidField('categories', 'Select at most five categories.');

  const seen = new Set();
  const cleaned = [];
  for (const cat of value) {
    if (typeof cat !== 'string' || !ALLOWED_CATEGORIES.includes(cat)) {
      invalidField('categories', 'Unknown category.');
    }
    if (seen.has(cat)) invalidField('categories', 'Duplicate categories are not allowed.');
    seen.add(cat);
    cleaned.push(cat);
  }
  return cleaned;
}



export async function createEvent(tripId, actorId, body) { 
    const context = await getTripWriteContext(tripId, actorId)
    const fields = activityFields(body, context.trip);
    const eventsCol = context.db.collection('events');
    const eventId = new ObjectId();

    const confirmed = await eventsCol
      .find({ tripId: context.trip._id, status: 'confirmed' })
      .toArray();
    const needsReschedule =
      overlapIds({ _id: eventId, startTime: fields.startTime, endTime: fields.endTime }, confirmed)
        .length > 0;

    const now = new Date();
    await eventsCol.insertOne({
      _id: eventId,
      tripId: context.trip._id,
      creatorId: context.actorId,
      status: 'proposed',
      needsReschedule,
      ...fields,
      forVotes: [],
      againstVotes: [],
      removeVotes: [],
      comments: [],
      createdAt: now,
      updatedAt: now,
    });

    await writeLog(context, 'event.proposed', 'event', eventId, `Proposed "${fields.title}".`);
    return eventDetail(context, String(eventId));
}
/** Creator or host edits a proposed activity. */
export async function updateProposal(tripId, actorId, eventId, body) {
  // TODO: Allow the creator or host to edit proposal fields only.
  // TODO: Clear needsReschedule and add votes only after a real start/end change to a free slot.
  // TODO: Log event.edited and update voting in the same transaction.
  const context = await getTripWriteContext(tripId, actorId)
  const fields = activityFields(body, context.trip);
  const eventsCol = context.db.collection('events');

  const confirmed = await eventsCol
    .find({ tripId: context.trip._id, status: 'confirmed' })
    .toArray();
  const needsReschedule =
    overlapIds({ _id: eventId, startTime: fields.startTime, endTime: fields.endTime }, confirmed)
      .length > 0;

  const updateInfo = eventsCol.findOneAndUpdate(
    { creatorId: actorId },
    { tripId: tripId },
    { eventId: eventId },
    { $set: body },
    { returnDocument: 'after' },
  );
  if (!updateInfo) throw 'Error: Update failed';
  let event = getEvent(tripId, actorId, eventId);
  console.log(event.edited);
  return updateInfo;
}
