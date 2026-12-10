import { Router } from "express";
import * as trips from "../data/trips.js";
import { requireAuthentication } from "../middleware.js";
const router = Router();

// TODO: Require sign-in for these pages.
// TODO: Check membership, stage, host access and trip status in data functions.
// TODO: Reuse API data functions; pass safe data, CSRF and permissions.
// Browser pages


router.route("/trips").get(requireAuthentication, async (req, res, next) => {
    // TODO: Require sign-in; use trips.listTrips and render trips with a create form.
    const { items: tripsList } = await trips.listTrips(req.session.user._id);
    return res.render("trips", { trips: tripsList });
});

router.route("/invitations").get(requireAuthentication, async (req, res, next) => {
    // Require sign-in; use trips.listInvitations for own active pending invites.
    const { items: invitations } = await trips.listInvitations(req.session.user._id);
    return res.render("invitations", { invitations });
});

router.route("/trips/:t").get(requireAuthentication, async (req, res, next) => {
    // Require sign-in; use trips.getTrip and render trip details, members and status.
    const trip = await trips.getTrip(req.params.t, req.session.user._id);
    return res.render("trip", { trip });
});

router.route("/trips/:t/members").get(requireAuthentication, async (req, res, next) => {
    // Require sign-in; load trip/members and render allowed host controls.
    const trip = await trips.getTrip(req.params.t, req.session.user._id);
    const members = await trips.listMembers(req.params.t, req.session.user._id);
    return res.render("members", { trip, members });
});

export default router;
