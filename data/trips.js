// Use the existing collection functions.

/** Return {items: TripSummary[]} for accepted trips. */
export async function listTrips(actorId) {
  // TODO: List accepted trips with roles/dates; sort by startDate then _id.
}

/** Create a trip; return TripDetail. */
export async function createTrip(actorId, body) {
  // TODO: Validate fields and build the trip with UTC dates, timeZone and timestamps.
  // TODO: Set hostId from actorId, accept the host, set active status and revision 0.
  // TODO: Save trip and trip.created together; return {trip,role,capabilities}.
}

/** Return {trip,role,capabilities}. */
export async function getTrip(tripId, actorId) {
  // TODO: Require accepted membership; include dates and visible members.
  // TODO: Only hosts see pending/rejected members. Cancelled trips stay readable.
}

/** Edit trip settings; return TripDetail. */
export async function updateTrip(tripId, actorId, body) {
  // TODO: Use withTripMutation; require host and keep proposed/confirmed events within the new dates.
  // TODO: Save and log trip.edited. Zone changes must not shift event times.
}

/** Cancel without deleting trip content; return TripDetail. */
export async function cancelTrip(tripId, actorId) {
  // TODO: Host only: cancel in withTripMutation, log trip.cancelled and disable all writes.
}

/** Return {items: MembershipView[]}. */
export async function listMembers(tripId, actorId) {
  // TODO: Require accepted membership; show names/roles and hide pending/rejected members from non-hosts.
}

/** Return at most ten {id,username} results. */
export async function searchInvitees(tripId, actorId, filters) {
  // TODO: Host only: validate bounded q text, search username prefix or exact email; escape regex input.
  // TODO: Exclude accepted/pending users; allow re-invites and hide email addresses.
}

/** Accept {userId}; return {membership}. */
export async function inviteMember(tripId, actorId, body) {
  // TODO: In an active-trip transaction, require host and registered user; duplicates return 409 EXISTING_MEMBERSHIP.
  // TODO: Keep one pending entry per user and log invitation.sent.
}

/** Return {items: InvitationView[]} for the signed-in recipient. */
export async function listInvitations(actorId) {
  // TODO: List own pending invites to active trips with host/dates; no accepted membership needed.
}

/** Accept {decision}; return {membership,tripRevision}. */
export async function respondToInvitation(tripId, actorId, body) {
  // TODO: Accept {decision:accepted|rejected} only; use withTripMutation for the actor's own pending invite.
  // TODO: Recount pending proposals after acceptance. Keep confirmed events.
  // TODO: Log invitation.accepted/rejected; cancelled trips return 409 TRIP_CANCELLED.
}

/** Host removes a member/invitation, or an accepted member leaves themself. */
export async function removeMember(tripId, actorId, userId) {
  // TODO: Use withTripMutation; allow host removal or self-leave, but never remove the host.
  // TODO: Remove membership and votes, recount pending proposals and log member.removed.
  // TODO: Keep confirmed events. Revoke page/API access immediately.
}

/** Serialize trip metadata, visible members and capabilities. */
export async function tripView(trip, actorId, context) {
  // TODO: Format IDs and inclusive local dates; resolve member names with getPublicUsers.
  // TODO: Derive role and canEditTrip/canCancelTrip/canInvite/canRemoveMembers/canLeave.
  // TODO: Disable all writes when cancelled; the host cannot leave.
}

// Input validation.

/** Validate a creation or partial trip edit. */
export function tripFields(body, existing) {
  // TODO: Allow title (1-100), destination (1-200), details (0-2000), startDate, endDate and timeZone.
  // TODO: Keep omitted PATCH values; check YYYY-MM-DD dates and IANA zone.
  // TODO: Store UTC bounds from first-day midnight to midnight after the last day.
  // TODO: Reject reversed dates and call validateTripBounds before saving.
}

/** Validate a changed trip window against current activity instants. */
export function validateTripBounds(trip, events) {
  // TODO: Keep proposed/confirmed events within the trip; ignore historical events.
}

// Trip access and transactions, shared with event services.

export const readAccess = async (tripId, actorId, context, status = 'accepted') => {
  // TODO: Use context.db/session in transactions, otherwise dbConnection()/trips().
  // TODO: Match trip ID and userId/status in one members entry via $elemMatch; otherwise 404 NOT_FOUND.
  // TODO: Allow pending membership only for own invitation replies.
};
export const requireHost = (trip, actorId) => {
  // TODO: Require actorId=trip.hostId; otherwise 403 FORBIDDEN.
};
export const requireActive = (trip) => {
  // TODO: Block all cancelled-trip writes with 409 TRIP_CANCELLED, including deletes and leaving.
};
export const withTripMutation = async (tripId, actorId, operation, membership = 'accepted') => {
  // TODO: Await dbConnection(), then use its exported client for a transaction; recheck membership/status.
  // TODO: Increment trip.revision so concurrent trip writes share one lock.
  // TODO: Pass {db,session,trip,actorId}; reuse the session for all reads, writes and logs.
  // TODO: Retry transaction conflicts; keep HTTP responses and external requests outside retries.
  // TODO: Commit changes/logs together; roll back on failure and close the session. No nested transactions.
};
