import { DateTime, IANAZone } from 'luxon';
import { invalidField, validateAllowedFields, validateTextField } from '../helpers.js';

export const tripFields = Object.freeze({
    fields: ['title', 'destination', 'startDate', 'endDate', 'timeZone', 'details'],
    title: { field: 'title', required: true, maxLength: 100 },
    destination: { field: 'destination', required: true, maxLength: 200 },
    startDate: { field: 'startDate', required: true },
    endDate: { field: 'endDate', required: true },
    timeZone: { field: 'timeZone', required: true },
    details: { field: 'details', required: false, maxLength: 2000 }
});

const datePattern = /^\d{4}-\d{2}-\d{2}$/;

/** Validate a creation or partial trip edit. */
export function isValidTrip(body, existing = null) {
    // Validate that the body contains only known fields, and that required fields are present.
    validateAllowedFields(body, tripFields.fields);
    // If the body is empty and this is an update, throw an error.
    if (existing && Object.keys(body).length === 0) {
        invalidField('body', 'Provide at least one field to update');
    }
    
    // Allow title (1-100), destination (1-200), details (0-2000), startDate, endDate and timeZone.
    const mergedTrip = existing ? { ...existing, ...body } : body;
    const textFields = {
        title: validateTextField(mergedTrip, tripFields.title.field, tripFields.title.maxLength, tripFields.title.required),
        destination: validateTextField(mergedTrip, tripFields.destination.field, tripFields.destination.maxLength, tripFields.destination.required),
        details: validateTextField(mergedTrip, tripFields.details.field, tripFields.details.maxLength, tripFields.details.required)
    };

    const has = field => Object.hasOwn(body, field);
    const hasDateOrTimeZone = ['startDate', 'endDate', 'timeZone'].some(has);

    if (existing && !hasDateOrTimeZone) {
        return {
            ...textFields,
            startDate: existing.startDate,
            endDate: existing.endDate,
            timeZone: existing.timeZone
        };
    }

    const storedDay = date =>
        DateTime.fromJSDate(date, { zone: existing.timeZone }).toISODate();

    const previousStartDay = existing ? storedDay(existing.startDate) : null;
    const startDay = existing && !has('startDate')
        ? previousStartDay
        : body.startDate;
    const endDay = existing && !has('endDate')
        ? storedDay(new Date(existing.endDate.getTime() - 1))
        : body.endDate;

    return {
        ...textFields,
        ...isValidTripDate(startDay, endDay, mergedTrip.timeZone, previousStartDay)
    };
}

const isValidTripDate = (startDateStr, endDateStr, timeZone, previousStartDay = null) => {
    timeZone = isValidTimeZone(timeZone);
    const today = DateTime.now().setZone(timeZone).startOf('day');
    const localStartDate = convertDate(startDateStr, timeZone, 'startDate', true, 'start');

    if (localStartDate.toISODate() !== previousStartDay && localStartDate.toMillis() < today.toMillis()) {
        invalidField('startDate', 'Date cannot be in the past');
    }

    const startDate = localStartDate.toUTC().toJSDate();
    const endDate = convertDate(endDateStr, timeZone, 'endDate', false, 'end').toJSDate();
    if (endDate <= startDate) {
        invalidField('endDate', 'Date cannot be before startDate');
    }

    return { startDate, endDate, timeZone };
};

function convertDate(value, timeZone, field, toLocal = false, ofTime = null) {
    const date = isValidDateString(value, field);
    const dt = DateTime.fromISO(date, { zone: timeZone });
    if (dt.toISODate() !== date) {
        invalidField(field, 'Date does not exist in the selected time zone');
    }
    if (ofTime === 'start') {
        return toLocal ? dt.startOf('day') : dt.startOf('day').toUTC();
    } else if (ofTime === 'end') {
        const nextMidnight = dt.plus({ days: 1 }).startOf('day');
        return toLocal ? nextMidnight : nextMidnight.toUTC();
    }
    return toLocal ? dt : dt.toUTC();
}

/** Validate a YYYY-MM-DD calendar date and return the trimmed string. */
export const isValidDateString = (dateString, fieldName = 'date') => {
    dateString = validateTextField({ [fieldName]: dateString }, fieldName, Infinity);
    if (!datePattern.test(dateString) || !DateTime.fromISO(dateString, { zone: 'UTC' }).isValid) {
        invalidField(fieldName, 'Expected a valid date in YYYY-MM-DD format');
    }
    return dateString;
};

/** Validate an IANA time zone (including UTC) and return the trimmed string. */
export const isValidTimeZone = (timeZone) => {
    timeZone = validateTextField({ timeZone }, 'timeZone', Infinity);
    if (/^[+-]/.test(timeZone) || !IANAZone.isValidZone(timeZone)) {
        invalidField('timeZone', 'Expected a valid IANA time zone');
    }
    return timeZone;
};
