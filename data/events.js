// Use the existing collection functions.
// TODO: Run all event writes in withTripMutation; reuse {db,session,trip,actorId}.

// Reading, voting and comments are in their own files. Import them from here as before.
export { getEvent, listEvents, eventView, eventDetail, findEvent, scheduleFilter } from './eventView.js';
export { castAddVote, withdrawAddVote, castRemoveVote, withdrawRemoveVote, reconcileRounds } from './votes.js';
export { listComments, addComment, deleteComment } from './comments.js';
export { voteFields, votingSummary, overlapIds } from './eventRules.js';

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

/** Return confirmed EventSummary items. */
export async function listItinerary(tripId, actorId, filters) {
  // TODO: Require accepted membership; AND day/category/creator filters; sort by startTime then id.
}

/** Return map response. */
export async function listMap(tripId, actorId, filters) {
  // TODO: Require accepted membership and day; reuse itinerary query. Return {day,timeZone,stops} with order/eventId/title/startTime/lat/lng/address/placeId.
}

/** Host-only confirmed event edit. */
export async function editConfirmedEvent(tripId, actorId, eventId, body) {
  // TODO: In withTripMutation, require host/confirmed status; validate bounds and reject confirmed overlaps.
  // TODO: Reset removal votes after a material edit; flag conflicting proposals and log the host edit.
}

/** Host-only direct removal. */
export async function removeConfirmedEvent(tripId, actorId, eventId) {
  // TODO: In withTripMutation, require host/confirmed status; mark unconfirmed, clear votes and log event.removed_by_host. Keep history.
}

/** Parse a Google Maps link before saving an event. */
export async function previewLocation(tripId, actorId, link) {
  // TODO: Require an accepted member and active trip; check approved Google Maps HTTPS URLs.
  // TODO: Parse full links or expand allowed share links outside transaction retries.
  // TODO: Return {location,googleUrl} without saving; include name/address/placeId and exact pin when found.
  // TODO: Allow null coordinates in preview; require an exact pin before saving.
}


// Input validation.

/** Validate ActivityInput or a partial activity edit. */
export function activityFields(body, trip, existing) {
  // TODO: Allow title, price, startTime, endTime, startTimeZone, endTimeZone, categories, notes and location.
  // TODO: Require title (1-100), start/end times with offsets, IANA zones and location; check trip bounds.
  // TODO: Limit price to 100 characters, notes to 2000 and categories to five unique food/transit/lodging/culture/outdoors/other values.
  // TODO: Require name and finite Point [lng,lat] within [-180,180]/[-90,90]; address/placeId are optional.
}

// Google Maps link preview and display helpers. Use built-in fetch for network requests.

export function parseGoogleMapsUrl(link) {
  // TODO: Parse place/pin/search links and placeId. Never use the @ camera center as the pin.
}
export async function expandGoogleMapsLink(link) {
  // TODO: Expand maps.app.goo.gl or goo.gl/maps only; check each HTTPS redirect host/path.
  // TODO: Limit redirects, response size and time; reject private/unknown hosts and send no credentials.
  // TODO: Return 422 LOCATION_UNRESOLVED on failure; allow manual location entry.
}
export function googleMapLinks(location, embedKey) {
  // TODO: Build encoded Google links using placeId, coordinates or name.
  // TODO: Add embed URL only with a configured key; key is public and must be referrer-restricted.
}
export function googleDirectionsLinks(stops, embedKey) {
  // TODO: Build Google directions/optional embeds in filtered itinerary order.
  // TODO: Split long routes at shared stops; handle zero or one stop.
}
