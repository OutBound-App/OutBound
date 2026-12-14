// Use the existing collection functions.
// TODO: Run all event writes in withTripMutation; reuse {db,session,trip,actorId}.

// Reading, voting and comments are in their own files. Import them from here as before.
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

/** Create a proposed activity; return EventDetail. */
export async function createEvent(tripId, actorId, body) {
  // TODO: Require an accepted member, active trip and valid activity.
  // TODO: Build the event; set tripId, creatorId and proposed status on the server.
  // TODO: Set needsReschedule, empty vote/comment arrays and timestamps.
  // TODO: Save location name/address/placeId and GeoJSON Point [lng,lat]; address/placeId are optional.
  // TODO: In withTripMutation, flag confirmed overlaps and log event.proposed. Do not auto-vote.
}

/** Creator or host edits a proposed activity in withTripMutation. */
export async function updateProposal(tripId, actorId, eventId, body) {
  // TODO: Allow the creator or host to edit proposal fields only.
  // TODO: Clear needsReschedule and add votes only after a real start/end change to a free slot.
  // TODO: Log event.edited and update voting in the same transaction.
}

// Input validation.

/** Validate ActivityInput or a partial activity edit. */
export function activityFields(body, trip, existing) {
  // TODO: Allow title, price, startTime, endTime, startTimeZone, endTimeZone, categories, notes and location.
  // TODO: Require title (1-100), start/end times with offsets, IANA zones and location; check trip bounds.
  // TODO: Limit price to 100 characters, notes to 2000 and categories to five unique food/transit/lodging/culture/outdoors/other values.
  // TODO: Require name and finite Point [lng,lat] within [-180,180]/[-90,90]; address/placeId are optional.
}
