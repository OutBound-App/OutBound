import { DateTime } from 'luxon';

/**
 * Return all YYYY-MM-DD dates in the trip's timeZone from displayStartDate through displayEndDate.
 */
export function buildTripDays(trip) {
  const days = [];
  let cursor = DateTime.fromISO(trip.displayStartDate, { zone: trip.timeZone });
  const endCursor = DateTime.fromISO(trip.displayEndDate, {
    zone: trip.timeZone,
  });
  while (cursor.isValid && endCursor.isValid && cursor <= endCursor) {
    days.push(cursor.toISODate());
    cursor = cursor.plus({ days: 1 });
  }
  return days;
}

/**
 * Return the exclusive end date (YYYY-MM-DD) after displayEndDate for FullCalendar ranges.
 */
export function getTripEndExclusive(trip) {
  return DateTime.fromISO(trip.displayEndDate, { zone: trip.timeZone })
    .plus({ days: 1 })
    .toISODate();
}

export function formatEndpointTime(iso, zone) {
  return DateTime.fromISO(iso, { zone })
    .setLocale('en-US')
    .toFormat('ccc, LLL d, yyyy, h:mm a ZZZZ');
}

/**
 * Format an event's endpoint timestamps in their own zones and in the trip's zone for calendar placement.
 */
export function formatItineraryEvent(event, tripTimeZone) {
  const toLocalInput = (iso, zone) =>
    DateTime.fromISO(iso, { zone }).toFormat("yyyy-MM-dd'T'HH:mm");
  const toCalendarIso = (iso) =>
    DateTime.fromISO(iso, { zone: tripTimeZone }).toFormat("yyyy-MM-dd'T'HH:mm:ss");

  const coords = event.location?.coordinates?.coordinates ?? [];
  return {
    ...event,
    startLabel: formatEndpointTime(event.startTime, event.startTimeZone),
    endLabel: formatEndpointTime(event.endTime, event.endTimeZone),
    startLocalValue: toLocalInput(event.startTime, event.startTimeZone),
    endLocalValue: toLocalInput(event.endTime, event.endTimeZone),
    tripLocalStart: toCalendarIso(event.startTime),
    tripLocalEnd: toCalendarIso(event.endTime),
    latValue: coords.length === 2 ? coords[1] : '',
    lngValue: coords.length === 2 ? coords[0] : '',
  };
}
