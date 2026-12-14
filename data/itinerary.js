import { dbConnection } from '../config/mongoConnection.js';
import { fail } from '../helpers.js';
import { overlapIds } from './eventRules.js';
import { eventDetail, findEvent, listEvents, scheduleFilter } from './eventView.js';
import { googleMapLinks } from './googleMaps.js';
import { validateConfirmedPatch } from './itineraryValidation.js';
import { buildTripDays, getTripEndExclusive, formatItineraryEvent } from './itineraryView.js';
import { writeLog } from './logs.js';
import { readTrip, requireHost, withTripMutation } from './trips.js';

function hasMaterialChange(existing, updates) {
  for (const [key, nextVal] of Object.entries(updates)) {
    const prevVal = existing[key];
    if (key === 'startTime' || key === 'endTime') {
      if (prevVal?.getTime() !== nextVal.getTime()) return true;
    } else if (key === 'categories') {
      const a = prevVal ?? [];
      if (a.length !== nextVal.length || a.some((v, i) => v !== nextVal[i])) return true;
    } else if (key === 'location') {
      const pCoords = prevVal?.coordinates?.coordinates ?? [];
      const nCoords = nextVal.coordinates.coordinates;
      if (
        (prevVal?.name ?? '') !== nextVal.name ||
        (prevVal?.address ?? '') !== nextVal.address ||
        (prevVal?.placeId ?? '') !== nextVal.placeId ||
        pCoords[0] !== nCoords[0] ||
        pCoords[1] !== nCoords[1]
      ) {
        return true;
      }
    } else if ((prevVal ?? '') !== nextVal) {
      return true;
    }
  }
  return false;
}

/**
 * Return confirmed itinerary events matching optional day/category/creatorId filters.
 */
export async function listItinerary(tripId, actorId, filters = {}) {
  return listEvents(tripId, actorId, 'confirmed', filters);
}

/**
 * Return ordered map stops for a single trip-local day.
 */
export async function listMap(tripId, actorId, filters = {}) {
  const trip = await readTrip(tripId, actorId);
  const query = scheduleFilter(trip, filters, true);

  const db = await dbConnection();
  const found = await db.collection('events').find(query).sort({ startTime: 1, _id: 1 }).toArray();

  const stops = found.map((event, index) => {
    const location = event.location ?? {};
    const coords = location.coordinates?.coordinates;
    const hasCoords = Array.isArray(coords) && coords.length === 2;
    const links = googleMapLinks(location);

    return {
      order: index + 1,
      eventId: String(event._id),
      title: event.title,
      startTime: event.startTime.toISOString(),
      endTime: event.endTime.toISOString(),
      startTimeZone: event.startTimeZone,
      endTimeZone: event.endTimeZone,
      lat: hasCoords ? coords[1] : null,
      lng: hasCoords ? coords[0] : null,
      address: location.address ?? '',
      placeId: location.placeId ?? '',
      googleUrl: links?.googleUrl ?? null,
    };
  });

  return {
    day: filters.day,
    timeZone: trip.timeZone,
    stops,
  };
}

/**
 * Return formatted confirmed itinerary data for page rendering.
 */
export async function getItineraryPageData(tripId, actorId, trip, filters = {}) {
  const { items } = await listItinerary(tripId, actorId, filters);
  const tripDays = buildTripDays(trip);
  const dayOptions = tripDays.map((date, idx) => ({
    date,
    label: `Day ${idx + 1} (${date})`,
  }));

  const memberMap = new Map();
  for (const m of trip.members ?? []) {
    if (m.status === 'accepted') {
      memberMap.set(String(m.userId), {
        userId: String(m.userId),
        username: m.username,
      });
    }
  }
  for (const item of items) {
    const cid = String(item.creatorId);
    if (!memberMap.has(cid)) {
      memberMap.set(cid, {
        userId: cid,
        username: item.creator?.username || 'Deleted user',
      });
    }
  }
  const acceptedMembers = [...memberMap.values()];

  const formattedItems = items.map((item) => ({
    ...formatItineraryEvent(item, trip.timeZone),
    googleUrl: googleMapLinks(item.location)?.googleUrl ?? null,
  }));

  const calendarEvents = formattedItems.map((item) => ({
    id: item.id,
    title: item.title,
    start: item.tripLocalStart,
    end: item.tripLocalEnd,
    locationName: item.location?.name || '',
  }));

  return {
    dayOptions,
    acceptedMembers,
    items: formattedItems,
    calendarConfig: {
      tripId: trip.id,
      startDate: trip.displayStartDate,
      endExclusive: getTripEndExclusive(trip),
      dayCount: tripDays.length,
      selectedDay: filters.day || '',
      events: calendarEvents,
    },
  };
}

/**
 * Host-only edit on a confirmed itinerary activity.
 */
export async function editConfirmedEvent(tripId, actorId, eventId, body) {
  return withTripMutation(tripId, actorId, async (context) => {
    requireHost(context.trip, actorId);

    const existing = await findEvent(context, eventId);
    if (existing.status !== 'confirmed') {
      fail(409, 'EVENT_STAGE_CHANGED', 'Only confirmed itinerary activities can be edited here.');
    }

    const updates = validateConfirmedPatch(body, context.trip, existing);
    const eventsCol = context.db.collection('events');

    const otherConfirmed = await eventsCol
      .find({
        tripId: context.trip._id,
        status: 'confirmed',
        _id: { $ne: existing._id },
      })
      .toArray();

    const candidate = {
      _id: existing._id,
      startTime: updates.startTime ?? existing.startTime,
      endTime: updates.endTime ?? existing.endTime,
    };

    if (overlapIds(candidate, otherConfirmed).length > 0) {
      fail(409, 'TIME_CONFLICT', 'Confirmed activities cannot overlap.');
    }

    const material = hasMaterialChange(existing, updates);
    const now = new Date();
    const setFields = { ...updates, updatedAt: now };
    if (material) {
      setFields.removeVotes = [];
    }

    await eventsCol.updateOne({ _id: existing._id }, { $set: setFields });

    if (material && (updates.startTime || updates.endTime)) {
      const proposals = await eventsCol
        .find({
          tripId: context.trip._id,
          status: 'proposed',
          needsReschedule: { $ne: true },
        })
        .toArray();
      const conflictedIds = proposals
        .filter((proposal) => overlapIds(proposal, [candidate]).length > 0)
        .map((proposal) => proposal._id);

      if (conflictedIds.length > 0) {
        await eventsCol.updateMany(
          { _id: { $in: conflictedIds } },
          { $set: { needsReschedule: true, updatedAt: now } },
        );
        for (const proposalId of conflictedIds) {
          await writeLog(
            context,
            'event.reschedule_required',
            'event',
            proposalId,
            'Time now clashes with a confirmed activity.',
          );
        }
      }
    }

    if (material) {
      await writeLog(
        context,
        'event.edited',
        'event',
        existing._id,
        'Host updated confirmed activity.',
      );
    }

    return eventDetail(context, eventId);
  });
}

/**
 * Host-only direct removal of a confirmed itinerary activity.
 */
export async function removeConfirmedEvent(tripId, actorId, eventId) {
  return withTripMutation(tripId, actorId, async (context) => {
    requireHost(context.trip, actorId);

    const existing = await findEvent(context, eventId);
    if (existing.status !== 'confirmed') {
      fail(409, 'EVENT_STAGE_CHANGED', 'Only confirmed itinerary activities can be removed here.');
    }

    await context.db.collection('events').updateOne(
      { _id: existing._id },
      {
        $set: {
          status: 'unconfirmed',
          forVotes: [],
          againstVotes: [],
          removeVotes: [],
          updatedAt: new Date(),
        },
      },
    );

    await writeLog(
      context,
      'event.removed_by_host',
      'event',
      existing._id,
      'Host removed confirmed activity.',
    );
  });
}
