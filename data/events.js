// Use the existing collection functions.

// Reading, voting and comments are in their own files. Import them from here as before.
import { ObjectId } from 'mongodb';
import { fail } from '../helpers.js';
import { overlapIds } from './eventRules.js';
import { eventDetail, findEvent } from './eventView.js';
import { reconcileRounds } from './votes.js';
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
/**
 * @author tianyi
 * @date 2026-12-15 10:30
 * @description Creator or host edits a proposed activity. Votes and the reschedule
 *   flag only reset when the start or end really moved to a free slot, so fixing a
 *   typo in the title does not wipe anyone's vote.
 */
export async function updateProposal(tripId, actorId, eventId, body) {
  const context = await getTripWriteContext(tripId, actorId);
  const existing = await findEvent(context, eventId);
  if (existing.status !== 'proposed') {
    fail(409, 'EVENT_NOT_PROPOSED', 'Only proposed activities can be edited here.');
  }

  const isHost = String(context.trip.hostId) === context.actorId;
  const isCreator = String(existing.creatorId) === context.actorId;
  if (!isHost && !isCreator) {
    fail(403, 'FORBIDDEN', 'Only the proposal creator or trip host can edit this proposal.');
  }

  const fields = activityFields(body, context.trip);
  if (existing.location?._id) fields.location._id = existing.location._id;

  const eventsCol = context.db.collection('events');
  const confirmed = await eventsCol
    .find({ tripId: context.trip._id, status: 'confirmed' })
    .toArray();
  const clashes =
    overlapIds({ _id: existing._id, startTime: fields.startTime, endTime: fields.endTime }, confirmed)
      .length > 0;

  const timeChanged =
    fields.startTime.getTime() !== existing.startTime.getTime() ||
    fields.endTime.getTime() !== existing.endTime.getTime();

  // A clash always flags it. A free slot only clears the flag if the time was changed.
  const setFields = {
    ...fields,
    needsReschedule: clashes || (existing.needsReschedule && !timeChanged),
    updatedAt: new Date(),
  };
  if (timeChanged && !clashes) {
    setFields.forVotes = [];
    setFields.againstVotes = [];
  }

  const result = await eventsCol.updateOne(
    { _id: existing._id, tripId: context.trip._id, status: 'proposed' },
    { $set: setFields },
  );
  if (result.matchedCount === 0) {
    fail(409, 'EVENT_STAGE_CHANGED', 'This activity has moved on. Reload and try again.');
  }

  await reconcileRounds(context);
  await writeLog(context, 'event.edited', 'event', existing._id, `Edited "${fields.title}".`);
  return eventDetail(context, String(existing._id));
}
