// Comments live inside their activity document.
import { ObjectId } from 'mongodb';
import { dbConnection } from '../config/mongoConnection.js';
import { fail, parseObjectId, validateAllowedFields, validateTextField } from '../helpers.js';
import { commentView, findEvent, publicProfiles, sortComments } from './eventView.js';
import { writeLog } from './logs.js';
import { readTrip, withTripMutation } from './trips.js';

/**
 * @author tianyi
 * @date 2026-12-12 09:40
 * @description The discussion under one activity, oldest first. Old and cancelled
 *   activities stay readable.
 */
export async function listComments(tripId, actorId, eventId) {
  const trip = await readTrip(tripId, actorId);
  const context = { db: await dbConnection(), trip };
  const event = await findEvent(context, eventId);
  const comments = sortComments(event.comments);
  const profiles = await publicProfiles(
    comments.map((c) => c.authorId),
    context,
  );

  return {
    items: comments.map((comment) => commentView(comment, profiles, trip, actorId)),
  };
}

/**
 * @author tianyi
 * @date 2026-12-12 09:40
 * @description Post a comment on a proposed or confirmed activity.
 */
export async function addComment(tripId, actorId, eventId, body) {
  validateAllowedFields(body, ['comment']);
  const text = validateTextField(body, 'comment', 1000);

  return withTripMutation(tripId, actorId, async (context) => {
    const { db, trip } = context;
    const event = await findEvent(context, eventId);
    if (event.status !== 'proposed' && event.status !== 'confirmed') {
      fail(409, 'EVENT_STAGE_CHANGED', 'This activity is closed, so it takes no new comments.');
    }
    const comment = {
      _id: new ObjectId(),
      authorId: parseObjectId(context.actorId, 'actorId'),
      comment: text,
      createdAt: new Date(),
    };
    await db.collection('events').updateOne(
      { _id: event._id },
      {
        $push: { comments: comment },
        $set: { updatedAt: comment.createdAt },
      },
    );
    await writeLog(context, 'comment.added', 'comment', comment._id, 'Comment added.');

    const profiles = await publicProfiles([comment.authorId], context);
    return { comment: commentView(comment, profiles, trip, context.actorId) };
  });
}

/**
 * @author tianyi
 * @date 2026-12-12 09:40
 * @description Delete your own comment. The host cannot delete other people's.
 */
export async function deleteComment(tripId, actorId, eventId, commentId) {
  const id = parseObjectId(commentId, 'commentId');

  await withTripMutation(tripId, actorId, async (context) => {
    const { db } = context;
    const event = await findEvent(context, eventId);
    const comment = (event.comments ?? []).find((item) => item._id.equals(id));
    if (!comment) fail(404, 'NOT_FOUND', 'Comment not found.');
    if (String(comment.authorId) !== context.actorId) {
      fail(403, 'FORBIDDEN', 'You can only delete your own comments.');
    }
    await db
      .collection('events')
      .updateOne(
        { _id: event._id },
        { $pull: { comments: { _id: id } }, $set: { updatedAt: new Date() } },
      );
    await writeLog(context, 'comment.deleted', 'comment', id, 'Comment deleted.');
  });
}
