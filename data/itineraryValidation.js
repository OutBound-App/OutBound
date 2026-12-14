import { ObjectId } from 'mongodb';
import { DateTime, IANAZone } from 'luxon';
import { fail, invalidField, isPlainObject, validateAllowedFields } from '../helpers.js';
import { validateLocationInput } from './googleMaps.js';

const ALLOWED_CATEGORIES = ['food', 'transit', 'lodging', 'culture', 'outdoors', 'other'];
const EDITABLE_EVENT_FIELDS = [
  'title',
  'price',
  'notes',
  'startTime',
  'endTime',
  'startTimeZone',
  'endTimeZone',
  'categories',
  'location',
];

function validateOffsetInstant(value, fieldName) {
  if (typeof value !== 'string' || !/(Z|[+-]\d{2}:\d{2})$/.test(value.trim())) {
    invalidField(fieldName, 'Provide an ISO timestamp with Z or UTC offset.');
  }
  const parsed = DateTime.fromISO(value.trim(), { setZone: true });
  if (!parsed.isValid) {
    invalidField(fieldName, 'Invalid timestamp.');
  }
  return parsed.toJSDate();
}

function validateZone(value, fieldName) {
  if (typeof value !== 'string' || !value.trim() || !IANAZone.isValidZone(value.trim())) {
    invalidField(fieldName, 'Provide a valid IANA time zone.');
  }
  return value.trim();
}

function validateCategories(value) {
  if (!Array.isArray(value)) {
    invalidField('categories', 'Categories must be an array.');
  }
  if (value.length > 5) {
    invalidField('categories', 'Select at most five categories.');
  }
  const seen = new Set();
  const cleaned = [];
  for (const cat of value) {
    if (typeof cat !== 'string' || !ALLOWED_CATEGORIES.includes(cat)) {
      invalidField('categories', 'Unknown category.');
    }
    if (seen.has(cat)) {
      invalidField('categories', 'Duplicate categories are not allowed.');
    }
    seen.add(cat);
    cleaned.push(cat);
  }
  return cleaned;
}

function validateTextLimit(value, fieldName, min, max) {
  if (typeof value !== 'string') {
    invalidField(fieldName, `${fieldName} must be a string.`);
  }
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    invalidField(fieldName, `${fieldName} must be ${min} to ${max} characters.`);
  }
  return trimmed;
}

/**
 * Validate a partial update against an existing confirmed event and its parent trip bounds.
 */
export function validateConfirmedPatch(body, trip, existing) {
  if (!isPlainObject(body)) {
    fail(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
  }
  validateAllowedFields(body, EDITABLE_EVENT_FIELDS);
  if (Object.keys(body).length === 0) {
    fail(400, 'VALIDATION_ERROR', 'Provide at least one field to update.');
  }

  const updates = {};
  if (body.title !== undefined) updates.title = validateTextLimit(body.title, 'title', 1, 100);
  if (body.price !== undefined) updates.price = validateTextLimit(body.price, 'price', 0, 100);
  if (body.notes !== undefined) updates.notes = validateTextLimit(body.notes, 'notes', 0, 2000);
  if (body.startTime !== undefined)
    updates.startTime = validateOffsetInstant(body.startTime, 'startTime');
  if (body.endTime !== undefined) updates.endTime = validateOffsetInstant(body.endTime, 'endTime');
  if (body.startTimeZone !== undefined)
    updates.startTimeZone = validateZone(body.startTimeZone, 'startTimeZone');
  if (body.endTimeZone !== undefined)
    updates.endTimeZone = validateZone(body.endTimeZone, 'endTimeZone');
  if (body.categories !== undefined) updates.categories = validateCategories(body.categories);

  if (body.location !== undefined) {
    const loc = validateLocationInput(body.location);
    updates.location = {
      _id: existing.location?._id ?? new ObjectId(),
      ...loc,
    };
  }

  const startTime = updates.startTime ?? existing.startTime;
  const endTime = updates.endTime ?? existing.endTime;
  if (startTime >= endTime) {
    invalidField('endTime', 'End time must be after start time.');
  }
  if (startTime < trip.startDate || endTime > trip.endDate) {
    fail(409, 'EVENT_OUTSIDE_TRIP', 'Activity times must fall within the trip dates.');
  }

  return updates;
}
