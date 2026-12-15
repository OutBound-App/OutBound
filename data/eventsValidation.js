import { DateTime, IANAZone } from 'luxon';
import {
  fail,
  invalidField,
  isPlainObject,
  validateAllowedFields,
  validateTextField,
} from '../helpers.js'; 
import { validateLocationInput } from './googleMaps.js'; 
import { ObjectId } from 'mongodb';

const CREATE_EVENT_FIELDS = [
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

const ALLOWED_CATEGORIES = ['food', 'transit', 'lodging', 'culture', 'outdoors', 'other'];

function validateOffsetInstant(value, fieldName) {
  if (typeof value !== 'string' || !/(Z|[+-]\d{2}:\d{2})$/.test(value.trim())) {
    invalidField(fieldName, 'Provide an ISO timestamp with Z or UTC offset.');
  }
  const parsed = DateTime.fromISO(value.trim(), { setZone: true });
  if (!parsed.isValid) invalidField(fieldName, 'Invalid timestamp.');
  return parsed.toJSDate();
}

function validateZone(value, fieldName) {
  if (typeof value !== 'string' || !value.trim() || !IANAZone.isValidZone(value.trim())) {
    invalidField(fieldName, 'Provide a valid IANA time zone.');
  }
  return value.trim();
}

function validateCategories(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value)) invalidField('categories', 'Categories must be an array.');
  if (value.length > 5) invalidField('categories', 'Select at most five categories.');

  const seen = new Set();
  const cleaned = [];
  for (const cat of value) {
    if (typeof cat !== 'string' || !ALLOWED_CATEGORIES.includes(cat)) {
      invalidField('categories', 'Unknown category.');
    }
    if (seen.has(cat)) invalidField('categories', 'Duplicate categories are not allowed.');
    seen.add(cat);
    cleaned.push(cat);
  }
  return cleaned;
}

export function activityFields(body, trip) {
  if (!isPlainObject(body)) {
    fail(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.');
  }
  validateAllowedFields(body, CREATE_EVENT_FIELDS);

  const title = validateTextField(body, 'title', 100, true);
  const price = validateTextField(body, 'price', 100, false);
  const notes = validateTextField(body, 'notes', 2000, false);
  const startTime = validateOffsetInstant(body.startTime, 'startTime');
  const endTime = validateOffsetInstant(body.endTime, 'endTime');
  const startTimeZone = validateZone(body.startTimeZone, 'startTimeZone');
  const endTimeZone = validateZone(body.endTimeZone, 'endTimeZone');
  const categories = validateCategories(body.categories);
  const location = { _id: new ObjectId(), ...validateLocationInput(body.location) };

  if (startTime >= endTime) {
    invalidField('endTime', 'End time must be after start time.');
  }
  if (startTime < trip.startDate || endTime > trip.endDate) {
    fail(409, 'EVENT_OUTSIDE_TRIP', 'Activity times must fall within the trip dates.');
  }

  return {
    title,
    price,
    notes,
    startTime,
    endTime,
    startTimeZone,
    endTimeZone,
    categories,
    location,
  };
}
