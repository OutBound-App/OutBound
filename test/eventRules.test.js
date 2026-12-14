import test from 'node:test';
import assert from 'node:assert/strict';
import { ObjectId } from 'mongodb';
import { overlapIds, voteFields, votingSummary } from '../data/eventRules.js';

const [alice, ben, cara, gone] = [1, 2, 3, 4].map(() => new ObjectId());
const trip = {
  status: 'active',
  members: [alice, ben, cara].map((userId) => ({ userId, status: 'accepted' })),
};
const at = (hour) => new Date(Date.UTC(2027, 5, 10, hour));
const slot = (start, end) => ({
  _id: new ObjectId(),
  startTime: at(start),
  endTime: at(end),
});

test('touching activities do not clash, overlapping ones do', () => {
  const lunch = slot(12, 13);
  assert.deepEqual(overlapIds(slot(13, 14), [lunch]), []);
  assert.deepEqual(overlapIds(slot(11, 12), [lunch]), []);
  assert.deepEqual(overlapIds(slot(12, 14), [lunch]), [lunch._id]);
  assert.deepEqual(overlapIds(lunch, [lunch]), []);
});

test('votes from former members and double votes are not counted', () => {
  const event = {
    status: 'proposed',
    forVotes: [alice, alice, gone, ben],
    againstVotes: [ben],
  };
  const summary = votingSummary(event, trip, alice);
  assert.equal(summary.yesCount, 1);
  assert.equal(summary.noCount, 0);
  assert.equal(summary.requiredYes, 2);
  assert.equal(summary.myChoice, 'yes');
  assert.equal(summary.canWithdraw, true);
});

test('cancelled trips cannot withdraw', () => {
  const event = { status: 'confirmed', removeVotes: [cara] };
  const summary = votingSummary(event, { ...trip, status: 'cancelled' }, cara);
  assert.equal(summary.phase, 'remove');
  assert.equal(summary.myChoice, 'yes');
  assert.equal(summary.canWithdraw, false);
});

test('removal only accepts yes, and a wrong stage is reported', () => {
  assert.throws(() => voteFields({ choice: 'no', expectedStatus: 'confirmed' }, 'remove'), {
    status: 400,
  });
  assert.throws(() => voteFields({ choice: 'yes', expectedStatus: 'proposed' }, 'remove'), {
    code: 'EVENT_STAGE_CHANGED',
  });
  assert.deepEqual(voteFields({ expectedStatus: 'proposed' }, 'add', true), {
    expectedStatus: 'proposed',
  });
});
