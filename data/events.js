// Use the existing collection functions.
// TODO: Run all event writes in withTripMutation; reuse {db,session,trip,actorId}.

/** Create a proposed activity; return EventDetail. */
export async function createEvent(tripId, actorId, body) {
  // TODO: Require an accepted member, active trip and valid activity.
  // TODO: Build the event; set tripId, creatorId and proposed status on the server.
  // TODO: Set needsReschedule, empty vote/comment arrays and timestamps.
  // TODO: Save location name/address/placeId and GeoJSON Point [lng,lat]; address/placeId are optional.
  // TODO: In withTripMutation, flag confirmed overlaps and log event.proposed. Do not auto-vote.
}

/** Return full EventDetail. */
export async function getEvent(tripId, actorId, eventId) {
  // TODO: Require accepted membership and match event ID plus tripId.
  // TODO: Include author names, conflicts, votes and permissions; full comments/voter IDs belong in detail.
}

/** Return EventSummary items. */
export async function listEvents(tripId, actorId, status, filters) {
  // TODO: Require accepted membership; filter proposed, confirmed or requested history.
  // TODO: Return conflict/vote summaries without comment bodies or voter arrays.
}

/** Creator or host edits a proposed activity in withTripMutation. */
export async function updateProposal(tripId, actorId, eventId, body) {
  // TODO: Allow the creator or host to edit proposal fields only.
  // TODO: Clear needsReschedule and add votes only after a real start/end change to a free slot.
  // TODO: Log event.edited and update voting in the same transaction.
}

/** Cast/replace a Yes or No add vote. */
export async function castAddVote(tripId, actorId, eventId, choice, expectedStatus) {
  // TODO: Require an accepted member, active trip and expectedStatus=proposed.
  // TODO: Replace the old add choice; blocked proposals return 409 TIME_CONFLICT.
  // TODO: Check majority and log vote.cast in the same transaction.
}

/** Withdraw the actor’s active add vote. */
export async function withdrawAddVote(tripId, actorId, eventId, expectedStatus) {
  // TODO: Require an accepted member, active trip and expectedStatus=proposed; allow blocked proposals and log vote.withdrawn.
}

/** Join/reaffirm a removal vote on a confirmed event. */
export async function castRemoveVote(tripId, actorId, eventId, expectedStatus) {
  // TODO: Require an accepted member, active trip and expectedStatus=confirmed; add one removal vote and check this event only.
  // TODO: Log vote.cast in the same transaction; repeated votes never add duplicates.
}

/** Withdraw a removal vote. */
export async function withdrawRemoveVote(tripId, actorId, eventId, expectedStatus) {
  // TODO: Require an accepted member, active trip and expectedStatus=confirmed; remove own vote and log vote.withdrawn. Roster changes cannot remove events.
}

/** Recalculate eligible votes/statuses. */
export async function reconcileRounds(context, removalBallotEventId = null) {
  // TODO: Keep one add choice per accepted voter; remove departed and duplicate votes.
  // TODO: Process proposals by createdAt then _id; confirm at a Yes majority or unconfirm at a No majority.
  // TODO: Check [start,end) conflicts before confirming; keep needsReschedule until a valid time edit.
  // TODO: Only an explicit removal ballot/reaffirmation may unconfirm an already confirmed event.
  // TODO: Clear votes on transitions and log status/reschedule changes in the same transaction.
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

/** Return ordered comments. */
export async function listComments(tripId, actorId, eventId) {
  // TODO: Require accepted membership and matching trip/event; include history/cancelled trips. Sort by createdAt then id.
}

/** Create an embedded comment. */
export async function addComment(tripId, actorId, eventId, body) {
  // TODO: Accept {comment} only; trim and require 1-1000 characters.
  // TODO: In withTripMutation, require a proposed/confirmed event; save {_id,authorId,comment,createdAt} and comment.added.
}

/** Delete only the authenticated author’s comment. */
export async function deleteComment(tripId, actorId, eventId, commentId) {
  // TODO: Require an active trip, accepted member and matching trip/event/comment; author only, including hosts. Log comment.deleted.
}

/** Parse a Google Maps link before saving an event. */
export async function previewLocation(tripId, actorId, link) {
  // TODO: Require an accepted member and active trip; check approved Google Maps HTTPS URLs.
  // TODO: Parse full links or expand allowed share links outside transaction retries.
  // TODO: Return {location,googleUrl} without saving; include name/address/placeId and exact pin when found.
  // TODO: Allow null coordinates in preview; require an exact pin before saving.
}


/** Serialize one event with safe public profiles and permissions. */
export async function eventView(event, trip, actorId, context, detailed = false) {
  // TODO: Format IDs/dates; use getPublicUsers and votingSummary. Include comments only in detail.
  // TODO: Set edit/vote/remove/comment and own-delete permissions; disable writes when cancelled.
  // TODO: Host edits confirmed events; creator/host edits proposals; authors delete their comments.
}

// Input validation.

/** Validate ActivityInput or a partial activity edit. */
export function activityFields(body, trip, existing) {
  // TODO: Allow title, price, startTime, endTime, startTimeZone, endTimeZone, categories, notes and location.
  // TODO: Require title (1-100), start/end times with offsets, IANA zones and location; check trip bounds.
  // TODO: Limit price to 100 characters, notes to 2000 and categories to five unique food/transit/lodging/culture/outdoors/other values.
  // TODO: Require name and finite Point [lng,lat] within [-180,180]/[-90,90]; address/placeId are optional.
}

/** Build the confirmed-event filter. */
export function scheduleFilter(trip, filters, dayRequired = false) {
  // TODO: Validate day/category/creatorId; AND filters using consecutive midnights in the trip zone.
}

/** Validate stage-aware ballot input. */
export function voteFields(body, phase, withdrawing = false) {
  // TODO: Accept expectedStatus and PUT choice; add=yes/no, remove=yes.
  // TODO: Require proposed for add and confirmed for remove; stale stage returns 409 EVENT_STAGE_CHANGED.
}

// Voting and schedule rules.

/** Calculate current stage, counts and actor choice. */
export function votingSummary(event, trip, actorId) {
  // TODO: Count accepted members once; majority is floor(N/2)+1. Count only unique eligible votes.
  // TODO: Return stage, counts and actor choice; confirmed yesCount counts removeVotes and noCount is 0.
}

/** Return overlapping confirmed event IDs. */
export function overlapIds(event, confirmedEvents) {
  // TODO: Check UTC [start,end) overlap; exclude this event.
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
