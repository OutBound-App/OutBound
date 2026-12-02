// Activity logs.

/** Write one audit entry in the current transaction. */
export async function writeLog(context, action, targetType, targetId, message) {
  // TODO: Save tripId, actorId, action, targetType, targetId, message and createdAt.
  // TODO: Exclude passwords, session/CSRF tokens and comment text.
}

// TODO: Log trip, invitation, membership, event, vote, host override, reschedule and comment changes.
// Skip routine reads.
