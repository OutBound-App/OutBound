// Add votes, removal votes and the recount that follows them.
import { dbConnection } from '../config/mongoConnection.js';
import { fail } from '../helpers.js';
import { acceptedIds, cleanVotes, overlapIds } from './eventRules.js';
import { eventDetail, findEvent } from './eventView.js';
import { writeLog } from './logs.js';
import { withTripMutation } from './trips.js';

const noVotes = () => ({ forVotes: [], againstVotes: [], removeVotes: [] });

/**
 * @author tianyi
 * @date 2026-12-12 09:35
 * @description Shared steps for the four vote actions: check the trip, load the
 *   activity, make sure it is still in the stage the page showed, then answer with
 *   the fresh activity.
 */
async function withBallot(tripId, actorId, eventId, expectedStatus, stage, change) {
  return withTripMutation(tripId, actorId, async (context) => {
    const event = await findEvent(context, eventId);
    if (expectedStatus !== stage || event.status !== stage) {
      fail(409, 'EVENT_STAGE_CHANGED', 'This activity has moved on. Reload and try again.');
    }
    await change(context, event);
    return eventDetail(context, eventId);
  });
}

/**
 * @author tianyi
 * @date 2026-12-12 09:35
 * @description Apply one $addToSet / $pull change to an activity's vote lists.
 */
async function saveVotes({ db }, event, update) {
  await db
    .collection('events')
    .updateOne({ _id: event._id }, { ...update, $set: { updatedAt: new Date() } });
}

/**
 * @author tianyi
 * @date 2026-12-12 09:35
 * @description The actor's user ID as it is stored on the trip.
 */
function voterId({ trip, actorId }) {
  return trip.members.find((member) => String(member.userId) === actorId).userId;
}

/**
 * @author tianyi
 * @date 2026-12-12 09:35
 * @description True if this person is in the vote list.
 */
function votedIn(votes, actorId) {
  return (votes ?? []).some((id) => String(id) === actorId);
}

/**
 * @author tianyi
 * @date 2026-12-12 09:35
 * @description Vote yes or no on a proposal. Voting again just swaps your old choice.
 */
export async function castAddVote(tripId, actorId, eventId, choice, expectedStatus) {
  if (choice !== 'yes' && choice !== 'no') fail(400, 'VALIDATION_ERROR', 'Vote yes or no.');

  return withBallot(
    tripId,
    actorId,
    eventId,
    expectedStatus,
    'proposed',
    async (context, event) => {
      if (event.needsReschedule) {
        fail(
          409,
          'TIME_CONFLICT',
          'This time clashes with a confirmed activity. It needs a new time first.',
        );
      }
      const me = voterId(context);
      const [mine, other] =
        choice === 'yes' ? ['forVotes', 'againstVotes'] : ['againstVotes', 'forVotes'];

      await saveVotes(context, event, {
        $addToSet: { [mine]: me },
        $pull: { [other]: me },
      });
      await writeLog(context, 'vote.cast', 'event', event._id, 'Add vote cast.');
      await reconcileRounds(context);
    },
  );
}

/**
 * @author tianyi
 * @date 2026-12-12 09:35
 * @description Take back your yes or no. Still allowed while the proposal needs a new time.
 */
export async function withdrawAddVote(tripId, actorId, eventId, expectedStatus) {
  return withBallot(
    tripId,
    actorId,
    eventId,
    expectedStatus,
    'proposed',
    async (context, event) => {
      if (
        !votedIn(event.forVotes, context.actorId) &&
        !votedIn(event.againstVotes, context.actorId)
      )
        return;

      const me = voterId(context);
      await saveVotes(context, event, {
        $pull: { forVotes: me, againstVotes: me },
      });
      await writeLog(context, 'vote.withdrawn', 'event', event._id, 'Add vote withdrawn.');
    },
  );
}

/**
 * @author tianyi
 * @date 2026-12-12 09:35
 * @description Vote to take a confirmed activity off the plan. Voting again is allowed,
 *   which matters after someone leaves and the bar drops.
 */
export async function castRemoveVote(tripId, actorId, eventId, expectedStatus) {
  return withBallot(
    tripId,
    actorId,
    eventId,
    expectedStatus,
    'confirmed',
    async (context, event) => {
      await saveVotes(context, event, {
        $addToSet: { removeVotes: voterId(context) },
      });
      await writeLog(context, 'vote.cast', 'event', event._id, 'Removal vote cast.');
      await reconcileRounds(context, String(event._id));
    },
  );
}

/**
 * @author tianyi
 * @date 2026-12-12 09:35
 * @description Take back your removal vote. This never removes anything.
 */
export async function withdrawRemoveVote(tripId, actorId, eventId, expectedStatus) {
  return withBallot(
    tripId,
    actorId,
    eventId,
    expectedStatus,
    'confirmed',
    async (context, event) => {
      if (!votedIn(event.removeVotes, context.actorId)) return;

      await saveVotes(context, event, {
        $pull: { removeVotes: voterId(context) },
      });
      await writeLog(context, 'vote.withdrawn', 'event', event._id, 'Removal vote withdrawn.');
    },
  );
}

/**
 * @author tianyi
 * @date 2026-12-12 09:35
 * @description Recount the trip's activities after a vote or a change of members.
 *   Proposals are handled oldest first, so the first one to pass takes the time slot.
 *   A confirmed activity only comes off when its ID is passed in by a removal vote.
 *   trips.js still calls this from its own transaction, so pass its session through.
 */
export async function reconcileRounds(context, removalBallotEventId = null) {
  const { session, trip } = context;
  const db = context.db ?? (await dbConnection());
  const events = db.collection('events');
  const accepted = acceptedIds(trip);
  const needed = Math.floor(accepted.size / 2) + 1;
  const open = await events
    .find({ tripId: trip._id, status: { $in: ['proposed', 'confirmed'] } }, { session })
    .sort({ createdAt: 1, _id: 1 })
    .toArray();

  const changes = new Map();
  const change = (event, fields) => {
    Object.assign(event, fields);
    changes.set(event, { ...changes.get(event), ...fields });
  };
  const logs = [];
  const note = (action, event, message) => logs.push([action, event._id, message]);

  for (const event of open) {
    const votes = cleanVotes(event, accepted);
    const changed = Object.keys(votes).some(
      (key) => votes[key].length !== (event[key]?.length ?? 0),
    );
    if (changed) change(event, votes);
  }

  for (const event of open.filter((e) => e.status === 'confirmed')) {
    if (
      String(event._id) === String(removalBallotEventId) &&
      (event.removeVotes?.length ?? 0) >= needed
    ) {
      change(event, { status: 'unconfirmed', ...noVotes() });
      note('event.removed_by_vote', event, 'Removed by group vote.');
    }
  }

  const confirmed = open.filter((event) => event.status === 'confirmed');
  const proposals = open.filter((event) => event.status === 'proposed');
  for (const event of proposals) {
    if (event.needsReschedule || overlapIds(event, confirmed).length > 0) continue;

    if ((event.forVotes?.length ?? 0) >= needed) {
      change(event, { status: 'confirmed', ...noVotes() });
      confirmed.push(event);
      note('event.confirmed', event, 'Confirmed by group vote.');
    } else if ((event.againstVotes?.length ?? 0) >= needed) {
      change(event, { status: 'unconfirmed', ...noVotes() });
      note('event.rejected', event, 'Voted down.');
    }
  }

  // Flag last, so proposals checked before the winner get flagged too.
  for (const event of proposals) {
    if (
      event.status === 'proposed' &&
      !event.needsReschedule &&
      overlapIds(event, confirmed).length > 0
    ) {
      change(event, { needsReschedule: true });
      note('event.reschedule_required', event, 'Time now clashes with a confirmed activity.');
    }
  }

  const updatedAt = new Date();
  for (const [event, fields] of changes) {
    await events.updateOne({ _id: event._id }, { $set: { ...fields, updatedAt } }, { session });
  }
  for (const [action, eventId, message] of logs) {
    await writeLog(context, action, 'event', eventId, message);
  }
}
