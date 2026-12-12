import { Router } from 'express';
import * as trips from '../data/trips.js';
import * as events from '../data/events.js';
import { DateTime } from 'luxon';
import { invalidField, validateAllowedFields } from '../helpers.js';
import { requireAuthentication } from '../middleware.js';
import { googleMapsKey } from '../config/settings.js';
const router = Router();

/**
 * @author tianyi
 * @date 2026-12-12 09:45
 * @description Add the readable times and the map link the templates need.
 *   Each end of the activity is shown in its own time zone.
 */
function forDisplay(event) {
  const label = (iso, zone) => DateTime.fromISO(iso, { zone })
    .setLocale('en-US')
    .toFormat('ccc, LLL d, yyyy, h:mm a ZZZZ');
  const point = event.location.coordinates?.coordinates;

  return {
    ...event,
    startLabel: label(event.startTime, event.startTimeZone),
    endLabel: label(event.endTime, event.endTimeZone),
    mapUrl: point
      ? `https://www.google.com/maps/search/?api=1&query=${point[1]},${point[0]}`
      : null,
    comments: event.comments?.map(comment => ({
      ...comment,
      timeLabel: label(comment.createdAt, event.startTimeZone)
    }))
  };
}

// TODO: Require sign-in for the map and itinerary pages.
// TODO: Check membership, stage, host access and trip status in data functions.
// TODO: Reuse API data functions; pass safe data, CSRF and permissions.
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
    isHistory: stage === 'unconfirmed'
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
    event: forDisplay(event)
  });
});

router.route('/trips/:t/itinerary').get(async (req, res, next) => {
  // TODO: Require sign-in; load the filtered itinerary and group by trip-local day.
});

router.route('/trips/:t/map').get(async (req, res, next) => {
  // TODO: Require sign-in; load filtered map stops. Default to the first trip day.
});

/**
 * @author tianyi
 * @date 2026-12-11 11:57
 * @description Temporary page to preview Google Maps.
 */
router.route('/map-demo').get((req, res) => {
  return res.render('map_demo', { title: 'Map demo', mapsKey: googleMapsKey });
});

export default router;
