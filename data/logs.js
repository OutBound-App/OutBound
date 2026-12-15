// Activity logs.

/** Write one audit entry. */
export async function writeLog(_context, _action, _targetType, _targetId, _message) {
  // TODO: Save tripId, actorId, action, targetType, targetId, message and createdAt.
  // TODO: Exclude passwords, session/CSRF tokens and comment text.
}

// TODO: Log trip, invitation, membership, event, vote, host override, reschedule and comment changes.
// Skip routine reads.
