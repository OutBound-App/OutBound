import assert from 'node:assert/strict';
import test from 'node:test';
import { Settings } from 'luxon';
import { parseObjectId } from '../helpers.js';
import * as validation from '../data/tripsValidation.js';

const invalidField = field => error => error instanceof Error &&
    error.status === 400 && error.code === 'VALIDATION_ERROR' &&
    Object.hasOwn(error.fields, field);

const tripBody = {
    title: ' Chicago ', destination: ' Chicago, IL ',
    startDate: '2027-06-10', endDate: '2027-06-12', timeZone: 'America/Chicago'
};

function freezeClock(t) {
    const now = Settings.now;
    Settings.now = () => Date.UTC(2010, 0, 1);
    t.after(() => { Settings.now = now; });
}

test('date strings accept real calendar dates and return trimmed strings', () => {
    for (const date of ['2026-12-04', '2024-02-29', '2000-02-29', '2026-04-30', '2011-12-30']) {
        assert.equal(validation.isValidDateString(` ${date} `), date);
    }
});

test('date strings reject impossible dates and formats other than YYYY-MM-DD', () => {
    for (const date of [
        '2025-02-29', '1900-02-29', '2024-04-31', '2024-13-01',
        '2024-00-01', '2024-01-00', '2024-01-32', '2024-2-09',
        '2024-02-9', '2024/02/09', '2024-02-09T00:00:00Z', 'not a date'
    ]) {
        assert.throws(() => validation.isValidDateString(date, 'startDate'),
            invalidField('startDate'));
    }
});

test('date strings reject missing, empty and non-string input', () => {
    for (const date of [undefined, null, '', '   ', 20261204, true, [], {}, new Date()]) {
        assert.throws(() => validation.isValidDateString(date),
            invalidField('date'));
    }
});

test('time zones accept IANA identifiers and UTC and trim surrounding spaces', () => {
    for (const timeZone of ['America/New_York', 'Asia/Tokyo', 'Etc/GMT+5', 'UTC']) {
        assert.equal(validation.isValidTimeZone(` ${timeZone} `), timeZone);
    }
});

test('time zones reject unknown names and fixed offset strings', () => {
    for (const timeZone of [
        'America/Not_A_Zone', 'Mars/Olympus', 'UTC+05:00',
        '+05:00', '-05:00', '+0500', '-05', 'local', 'system'
    ]) {
        assert.throws(() => validation.isValidTimeZone(timeZone),
            invalidField('timeZone'));
    }
});

test('time zones reject missing, empty and non-string input', () => {
    for (const timeZone of [undefined, null, '', '   ', 5, true, [], {}]) {
        assert.throws(() => validation.isValidTimeZone(timeZone),
            invalidField('timeZone'));
    }
});

test('trip creation converts local day starts to UTC across time zones and DST', t => {
    freezeClock(t);
    for (const [date, timeZone, expected] of [
        ['2026-12-04', 'America/New_York', '2026-12-04T05:00:00.000Z'],
        ['2026-07-04', 'America/New_York', '2026-07-04T04:00:00.000Z'],
        ['2026-03-08', 'America/New_York', '2026-03-08T05:00:00.000Z'],
        ['2026-03-09', 'America/New_York', '2026-03-09T04:00:00.000Z'],
        ['2026-11-01', 'America/New_York', '2026-11-01T04:00:00.000Z'],
        ['2026-11-02', 'America/New_York', '2026-11-02T05:00:00.000Z'],
        ['2026-12-04', 'Asia/Tokyo', '2026-12-03T15:00:00.000Z'],
        ['2026-12-04', 'Asia/Kathmandu', '2026-12-03T18:15:00.000Z'],
        ['2026-12-04', 'UTC', '2026-12-04T00:00:00.000Z']
    ]) {
        const trip = validation.isValidTrip({
            ...tripBody, startDate: ` ${date} `, endDate: date, timeZone: ` ${timeZone} `
        });
        assert.ok(trip.startDate instanceof Date);
        assert.equal(trip.startDate.toISOString(), expected);
    }
});

test('trip creation rejects invalid calendar dates and formats', t => {
    freezeClock(t);
    for (const date of [undefined, null, '', 20261204, '2025-02-29', '2026-04-31', '2026-2-04', '2026-12-04T10:00:00']) {
        assert.throws(() => validation.isValidTrip({ ...tripBody, startDate: date }),
            invalidField('startDate'));
    }
});

test('trip creation requires a valid explicit time zone', () => {
    for (const timeZone of [undefined, null, '', '   ', 5, {}, 'Mars/Olympus', '+05:00']) {
        assert.throws(() => validation.isValidTrip({ ...tripBody, timeZone }),
            invalidField('timeZone'));
    }
});

test('trip creation rejects a day skipped entirely in its time zone', t => {
    freezeClock(t);
    const body = { ...tripBody, startDate: '2011-12-29', endDate: '2011-12-31', timeZone: 'Pacific/Apia' };
    assert.throws(() => validation.isValidTrip({ ...body, startDate: '2011-12-30' }),
        invalidField('startDate'));
    assert.throws(() => validation.isValidTrip({ ...body, endDate: '2011-12-30' }),
        invalidField('endDate'));
});

test('trip creation normalizes text and stores endDate at next-day local midnight', t => {
    freezeClock(t);
    const trip = validation.isValidTrip(tripBody);
    assert.equal(trip.title, 'Chicago');
    assert.equal(trip.destination, 'Chicago, IL');
    assert.equal(trip.details, '');
    assert.equal(trip.endDate.toISOString(), '2027-06-13T05:00:00.000Z');
});

test('trip creation reports invalid bodies, unknown fields and invalid text', () => {
    assert.throws(() => validation.isValidTrip(null), invalidField('body'));
    assert.throws(() => validation.isValidTrip([]), invalidField('body'));
    assert.throws(() => validation.isValidTrip({ ...tripBody, hostId: 'client-supplied' }),
        invalidField('hostId'));
    assert.throws(() => validation.isValidTrip({ ...tripBody, title: ' ' }),
        invalidField('title'));
    assert.throws(() => validation.isValidTrip({ ...tripBody, details: null }),
        invalidField('details'));
});

test('parseObjectId returns a MongoDB ID and reports the caller-supplied field for invalid input', () => {
    const id = '0b0a0d000000000100000001';
    assert.equal(parseObjectId(` ${id} `, 'actorId')?.toHexString(), id);
    assert.throws(() => parseObjectId('invalid', 'tripId'), invalidField('tripId'));
});
