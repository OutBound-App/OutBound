// Pure voting and schedule rules. No database here, so they are easy to test.
import { fail, invalidField, validateAllowedFields } from '../helpers.js';

/**
 * @author tianyi
 * @date 2026-12-12 09:25
 * @description IDs of the confirmed activities that clash with this one.
 *   Back to back is fine: one may start the minute another ends.
 */
export function overlapIds(event, confirmedEvents) {
  return confirmedEvents
    .filter(
      (other) =>
        !other._id.equals(event._id) &&
        event.startTime < other.endTime &&
        event.endTime > other.startTime,
    )
    .map((other) => other._id);
}

/**
 * @author tianyi
 * @date 2026-12-12 09:25
 * @description The people who can vote on this trip, as hex strings.
 */
export function acceptedIds(trip) {
  return new Set(
    trip.members
      .filter((member) => member.status === 'accepted')
      .map((member) => String(member.userId)),
  );
}

/**
 * @author tianyi
 * @date 2026-12-12 09:25
 * @description Keep one copy of each vote and drop people who are no longer on the trip.
 *   Someone listed under both Yes and No counts for neither.
 */
export function cleanVotes(event, accepted) {
  const eligible = (votes) => [
    ...new Map(
      (votes ?? []).filter((id) => accepted.has(String(id))).map((id) => [String(id), id]),
    ).values(),
  ];
  const yes = eligible(event.forVotes);
  const no = eligible(event.againstVotes);
  const both = new Set(yes.map(String).filter((id) => no.some((other) => String(other) === id)));

  return {
    forVotes: yes.filter((id) => !both.has(String(id))),
    againstVotes: no.filter((id) => !both.has(String(id))),
    removeVotes: eligible(event.removeVotes),
  };
}

/**
 * @author tianyi
 * @date 2026-12-12 09:25
 * @description Where the vote stands right now, seen by one person.
 */
export function votingSummary(event, trip, actorId) {
  const accepted = acceptedIds(trip);
  const votes = cleanVotes(event, accepted);
  const me = String(actorId);
  const has = (list) => list.some((id) => String(id) === me);
  const phase = { proposed: 'add', confirmed: 'remove' }[event.status] ?? 'closed';

  let yesCount = 0;
  let noCount = 0;
  let myChoice = null;
  if (phase === 'add') {
    yesCount = votes.forVotes.length;
    noCount = votes.againstVotes.length;
    if (has(votes.forVotes)) myChoice = 'yes';
    else if (has(votes.againstVotes)) myChoice = 'no';
  } else if (phase === 'remove') {
    yesCount = votes.removeVotes.length;
    if (has(votes.removeVotes)) myChoice = 'yes';
  }

  return {
    phase,
    activeMemberCount: accepted.size,
    requiredYes: Math.floor(accepted.size / 2) + 1,
    yesCount,
    noCount,
    myChoice,
    canWithdraw: myChoice !== null && trip.status === 'active' && accepted.has(me),
  };
}

/**
 * @author tianyi
 * @date 2026-12-12 09:25
 * @description Check the body of a vote request. Add votes take yes or no,
 *   removal only takes yes, and withdrawing sends just the expected status.
 */
export function voteFields(body, phase, withdrawing = false) {
  validateAllowedFields(body, withdrawing ? ['expectedStatus'] : ['choice', 'expectedStatus']);

  const stage = phase === 'add' ? 'proposed' : 'confirmed';
  const { choice, expectedStatus } = body;
  if (!['proposed', 'confirmed', 'unconfirmed'].includes(expectedStatus)) {
    invalidField('expectedStatus', `Expected "${stage}".`);
  }
  if (expectedStatus !== stage) {
    fail(409, 'EVENT_STAGE_CHANGED', 'This activity has moved on. Reload and try again.');
  }
  if (withdrawing) return { expectedStatus };

  const choices = phase === 'add' ? ['yes', 'no'] : ['yes'];
  if (!choices.includes(choice)) invalidField('choice', `Expected ${choices.join(' or ')}.`);
  return { choice, expectedStatus };
}
