// Activity logs.

import { ObjectId } from 'mongodb';
import { logs } from '../config/mongoCollections.js';
import { validateNonEmptyString } from '../helpers.js';

/** Write one audit entry. */
export async function writeLog(context, action, targetType, targetId, message) {
  if (typeof context !== 'object' || Array.isArray(context)) throw 'context must be an object';
  if (!Object.hasOwn(context, 'trip')) throw 'context must contain trip';
  if (!Object.hasOwn(context.trip, '_id')) throw 'context.trip must contain _id';
  if (!ObjectId.isValid(context.trip._id)) throw 'context.trip._id must be a valid objectId';
  if (!Object.hasOwn(context, 'actorId')) throw 'context must contain actorId';
  action = validateNonEmptyString(action);
  targetType = validateNonEmptyString(targetType);
  if (!ObjectId.isValid(targetId)) throw 'targetId must be a valid objectId';
  message = validateNonEmptyString(message);

  const logsCollection = await logs();
  await logsCollection.insertOne({
    tripId: context.trip._id,
    actorId: context.actorId,
    action,
    targetType,
    targetId,
    message,
  });
}

// TODO: Log trip, invitation, membership, event, vote, host override, reschedule and comment changes.
// Skip routine reads.
