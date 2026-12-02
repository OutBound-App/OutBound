import { Router } from 'express';
import * as users from '../data/users.js';
import * as trips from '../data/trips.js';
import * as events from '../data/events.js';
const router = Router();

// Mounted at /api. This file returns JSON; page routes render Handlebars.
// TODO: Use the session user ID, validate input and pass errors to handleError.
// TODO: Return {data:result}, or an empty 204 response.
// TODO: Require sign-in except for session/register/login; check CSRF on all writes.
// TODO: Check membership and trip status in data functions; own pending invites use a separate check.

// Accounts
// TODO: Check CSRF on auth writes; keep GET /api/auth/session public.
// TODO: Require sign-in for logout only.
router
  .route('/auth/session')
  .get(async (req, res, next) => {
    // TODO: Return 200 {data:{user,csrfToken}}; use null for guests. Grant no trip access.
  });

router
  .route('/auth/register')
  .post(async (req, res, next) => {
    // TODO: Check CSRF; call users.createUser with validated fields; return 201 {data:{user}} without signing in.
  });

router
  .route('/auth/login')
  .post(async (req, res, next) => {
    // TODO: Check CSRF; call users.authenticateUser with validated email/password.
    // TODO: Regenerate the session and CSRF token; save the public user. Return 200 {data:{user}} and fresh X-CSRF-Token.
  });

router
  .route('/auth/logout')
  .post(async (req, res, next) => {
    // TODO: Require sign-in/CSRF; destroy session, clear cookie and return empty 204.
  });

// Trips and members
router
  .route('/trips')
  .get(async (req, res, next) => {
    // TODO: Call trips.listTrips; return 200 {data:{items}} for accepted trips.
  })
  .post(async (req, res, next) => {
    // TODO: Validate and call trips.createTrip; return 201 {data:TripDetail}.
  });

router
  .route('/trips/:t')
  .get(async (req, res, next) => {
    // TODO: Require accepted membership; call trips.getTrip; return 200 {data:TripDetail}.
  })
  .patch(async (req, res, next) => {
    // TODO: Active host only: call trips.updateTrip; return 200 {data:TripDetail}.
  });

router
  .route('/trips/:t/cancel')
  .post(async (req, res, next) => {
    // TODO: Active host only, empty body: call trips.cancelTrip; return 200 {data:TripDetail}.
  });

router
  .route('/trips/:t/members')
  .get(async (req, res, next) => {
    // TODO: Require accepted membership; call trips.listMembers; return 200 {data:{items}} with allowed rows.
  });

router
  .route('/trips/:t/invitees')
  .get(async (req, res, next) => {
    // TODO: Host only: call trips.searchInvitees with q; return 200 {data:{items}}.
  });

router
  .route('/trips/:t/invitations')
  .post(async (req, res, next) => {
    // TODO: Active host only, {userId}: call trips.inviteMember; return 201 {data:{membership}}.
  });

router
  .route('/invitations')
  .get(async (req, res, next) => {
    // TODO: Call trips.listInvitations; return 200 {data:{items}} for own active pending invites. No accepted-member guard.
  });

router
  .route('/trips/:t/invitation')
  .patch(async (req, res, next) => {
    // TODO: Own pending invite, {decision}: call trips.respondToInvitation; return 200 {data:{membership,tripRevision}}.
  });

router
  .route('/trips/:t/members/:u')
  .delete(async (req, res, next) => {
    // TODO: Active host or self-leave: call trips.removeMember; never remove host. Return empty 204.
  });

// Events, voting, comments and maps
router
  .route('/trips/:t/events')
  .get(async (req, res, next) => {
    // TODO: Call events.listEvents with status/filters; return 200 {data:{items}}, including requested history.
  })
  .post(async (req, res, next) => {
    // TODO: Active accepted member: call events.createEvent; return 201 {data:EventDetail}.
  });

router
  .route('/trips/:t/events/:e')
  .get(async (req, res, next) => {
    // TODO: Require accepted membership and matching trip/event; call events.getEvent; return 200 {data:EventDetail}.
  })
  .patch(async (req, res, next) => {
    // TODO: Active proposal creator/host: call events.updateProposal; return 200 {data:EventDetail}.
  });

router
  .route('/trips/:t/events/:e/votes/add')
  .put(async (req, res, next) => {
    // TODO: Validate {choice:yes|no,expectedStatus:proposed}; call castAddVote; return 200 {data:EventDetail}. Reject blocked proposals.
  })
  .delete(async (req, res, next) => {
    // TODO: Validate {expectedStatus:proposed}; call withdrawAddVote; return 200 {data:EventDetail}. Allow blocked proposals.
  });

router
  .route('/trips/:t/events/:e/votes/remove')
  .put(async (req, res, next) => {
    // TODO: Validate {choice:yes,expectedStatus:confirmed}; call castRemoveVote for this event only; return 200 {data:EventDetail}.
  })
  .delete(async (req, res, next) => {
    // TODO: Validate {expectedStatus:confirmed}; call withdrawRemoveVote; return 200 {data:EventDetail}.
  });

router
  .route('/trips/:t/itinerary')
  .get(async (req, res, next) => {
    // TODO: Call listItinerary with AND day/category/creatorId filters; return confirmed 200 {data:{items}}.
  });

router
  .route('/trips/:t/itinerary/:e')
  .patch(async (req, res, next) => {
    // TODO: Active host only: call editConfirmedEvent, check bounds/overlaps and return 200 {data:EventDetail}.
  })
  .delete(async (req, res, next) => {
    // TODO: Active host only: call removeConfirmedEvent, retain history and return empty 204.
  });

router
  .route('/trips/:t/map')
  .get(async (req, res, next) => {
    // TODO: Require trip-local day; call listMap and return ordered 200 {data:{day,timeZone,stops}}.
  });

router
  .route('/trips/:t/events/:e/comments')
  .get(async (req, res, next) => {
    // TODO: Call listComments; return 200 {data:{items}}. Accepted members may read history/cancelled trips.
  })
  .post(async (req, res, next) => {
    // TODO: Active proposed/confirmed event, {comment}: call addComment; return 201 {data:{comment}}.
  });

router
  .route('/trips/:t/events/:e/comments/:c')
  .delete(async (req, res, next) => {
    // TODO: Active trip, own comment only: call deleteComment; return empty 204.
  });

router
  .route('/trips/:t/location-preview')
  .post(async (req, res, next) => {
    // TODO: Active accepted member, {link}: call previewLocation; return 200 {data:{location,googleUrl}} without saving.
  });

export default router;
