import { Router } from 'express';
import * as trips from '../data/trips.js';
import * as events from '../data/events.js';
import { googleMapsKey } from '../config/settings.js';
const router = Router();

// TODO: Require sign-in for these pages.
// TODO: Check membership, stage, host access and trip status in data functions.
// TODO: Reuse API data functions; pass safe data, CSRF and permissions.
// Browser pages
router.route('/trips/:t/proposals').get(async (req, res, next) => {
  // TODO: Require sign-in; load trip/proposals and render the form and voting controls.
});

router.route('/trips/:t/events/:e').get(async (req, res, next) => {
  // TODO: Require sign-in; load trip/event and render details, votes, comments and allowed edits.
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
