import { Router } from 'express';
import * as trips from '../data/trips.js';
import * as events from '../data/events.js';
import { DateTime } from 'luxon';
import { invalidField, validateAllowedFields } from '../helpers.js';
import { requireAuthentication } from '../middleware.js';
import { googleMapsKey, googleMapsMapId } from '../config/settings.js';
import { formatEndpointTime } from '../data/itineraryView.js';
const router = Router();

/**
 * @author tianyi
 * @date 2026-12-12 09:45
 * @description Add the readable times and the map link the templates need.
 *   Each end of the activity is shown in its own time zone.
 */
function forDisplay(event) {
  const point = event.location.coordinates?.coordinates;

  return {
    ...event,
    startLabel: formatEndpointTime(event.startTime, event.startTimeZone),
    endLabel: formatEndpointTime(event.endTime, event.endTimeZone),
    mapUrl: point
      ? `https://www.google.com/maps/search/?api=1&query=${point[1]},${point[0]}`
      : null,
    comments: event.comments?.map((comment) => ({
      ...comment,
      timeLabel: formatEndpointTime(comment.createdAt, event.startTimeZone),
    })),
  };
}

// Browser pages
/**
 * @author tianyi
 * @date 2026-12-12 09:45
 * @description Proposals page. ?stage=unconfirmed switches to the history list.
 */
router.route('/trips/:t/proposals').get(requireAuthentication, async (req, res) => {
  validateAllowedFields({ ...req.query }, ['stage']);
  const { stage } = req.query;
  if (stage !== undefined && stage !== 'unconfirmed') invalidField('stage', 'Unknown stage.');

  const actorId = req.session.user._id;
  const tripDetail = await trips.getTrip(req.params.t, actorId);
  const { items } = await events.listEvents(req.params.t, actorId, stage ?? 'proposed');

  return res.render('proposals', {
    ...tripDetail,
    title: `${tripDetail.trip.title} - Proposals`,
    items: items.map(forDisplay),
    isHistory: stage === 'unconfirmed',
    mapsKey: googleMapsKey,
    mapId: googleMapsMapId,
  });
});

/**
 * @author tianyi
 * @date 2026-12-12 09:45
 * @description Activity page with details, voting and comments.
 */
router.route('/trips/:t/events/:e').get(requireAuthentication, async (req, res) => {
  const actorId = req.session.user._id;
  const tripDetail = await trips.getTrip(req.params.t, actorId);
  const { event } = await events.getEvent(req.params.t, actorId, req.params.e);

  return res.render('event', {
    ...tripDetail,
    title: event.title,
    event: forDisplay(event),
    mapsKey: googleMapsKey,
    mapId: googleMapsMapId,
  });
});

/**
 * Confirmed itinerary page with calendar data and filters.
 *
 * @param {import('express').Request} req Request with trip ID and optional day, category, or creatorId filters.
 * @param {import('express').Response} res Renders the itinerary page.
 */
router.route('/trips/:t/itinerary').get(requireAuthentication, async (req, res) => {
  validateAllowedFields({ ...req.query }, ['day', 'category', 'creatorId']);

  const actorId = req.session.user._id;
  const tripDetail = await trips.getTrip(req.params.t, actorId);
  const { trip } = tripDetail;

  const queryFilters = {};
  if (req.query.day) queryFilters.day = req.query.day;
  if (req.query.category) queryFilters.category = req.query.category;
  if (req.query.creatorId) queryFilters.creatorId = req.query.creatorId;

  const pageData = await events.getItineraryPageData(req.params.t, actorId, trip, queryFilters);

  const mapParams = new URLSearchParams({
    day: queryFilters.day || trip.displayStartDate,
  });
  if (queryFilters.category) mapParams.set('category', queryFilters.category);
  if (queryFilters.creatorId) mapParams.set('creatorId', queryFilters.creatorId);

  return res.render('itinerary', {
    ...tripDetail,
    title: `${trip.title} - Itinerary`,
    activeTab: 'itinerary',
    useFullCalendar: true,
    dayOptions: pageData.dayOptions,
    acceptedMembers: pageData.acceptedMembers,
    items: pageData.items,
    calendarJson: JSON.stringify(pageData.calendarConfig),
    mapsKey: googleMapsKey,
    mapId: googleMapsMapId,
    mapLink: `/trips/${trip.id}/map?${mapParams.toString()}`,
    filters: {
      day: queryFilters.day || '',
      category: queryFilters.category || '',
      creatorId: queryFilters.creatorId || '',
    },
  });
});

/**
 * Daily trip map with numbered stops and Google directions links.
 * Defaults to the first trip day when no day is picked.
 *
 * @param {import('express').Request} req Request with trip ID and optional day, category, or creatorId filters.
 * @param {import('express').Response} res Renders the map page.
 */
router.route('/trips/:t/map').get(requireAuthentication, async (req, res) => {
  validateAllowedFields({ ...req.query }, ['day', 'category', 'creatorId']);

  const actorId = req.session.user._id;
  const tripDetail = await trips.getTrip(req.params.t, actorId);
  const { trip } = tripDetail;

  const day = req.query.day || trip.displayStartDate;
  const queryFilters = { day };
  if (req.query.category) queryFilters.category = req.query.category;
  if (req.query.creatorId) queryFilters.creatorId = req.query.creatorId;

  const mapData = await events.listMap(req.params.t, actorId, queryFilters);
  const tripDays = events.buildTripDays(trip);

  /**
   * Format an ISO timestamp in its endpoint time zone for stop cards.
   *
   * @param {string} iso ISO timestamp.
   * @param {string} zone IANA time zone name.
   * @returns {string} Formatted local time with zone abbreviation.
   */
  const formatStopTime = (iso, zone) =>
    DateTime.fromISO(iso, { zone }).setLocale('en-US').toFormat('h:mm a ZZZZ');

  const stops = mapData.stops.map((stop) => ({
    ...stop,
    startLabel: formatStopTime(stop.startTime, stop.startTimeZone),
    endLabel: formatStopTime(stop.endTime, stop.endTimeZone),
  }));

  const directionsLinks = events.googleDirectionsLinks(stops);
  const stopsJson = JSON.stringify(stops);

  return res.render('map', {
    ...tripDetail,
    title: `${trip.title} - Map`,
    activeTab: 'map',
    day: mapData.day,
    tripDays,
    stops,
    stopsJson,
    directionsLinks,
    mapsKey: googleMapsKey,
    mapId: googleMapsMapId,
    filters: {
      day: mapData.day,
      category: req.query.category || '',
      creatorId: req.query.creatorId || '',
    },
  });
});

export default router;
