import { Router } from "express";
import { authenticateUser, createUser } from "../data/users.js";
import {
    checkUsername,
    checkPassword,
    checkEmail,
    validateNonEmptyString,
    returnError
} from "../helpers.js";
import * as trips from "../data/trips.js";
import * as events from "../data/events.js";
import { redirectIfAuthenticated, needUser } from "../middleware.js";

const router = Router();

// Mounted at /api. This file returns JSON; page routes render Handlebars.
// TODO: Use the session user ID, validate input and pass errors to handleError.
// TODO: Return {data:result}, or an empty 204 response.
// TODO: Require sign-in except for session/register/login; check CSRF on all writes.
// TODO: Check membership and trip status in data functions; own pending invites use a separate check.

// Accounts
// TODO: Check CSRF on auth writes; keep GET /api/auth/session public.
// TODO: Require sign-in for logout only.
/**
 * @author tianyi
 * @date 2026-12-12 09:20
 * @description Tell the browser who is signed in and which CSRF token to send.
 */
router.route("/auth/session").get((req, res) => {
    const user = req.session.user;
    return res.json({
        data: {
            user: user ? { id: String(user._id), username: user.username, email: user.email } : null,
            csrfToken: req.session.csrfToken
        }
    });
});

router
    .route("/auth/register")
    .post(redirectIfAuthenticated, async (req, res, next) => {
        // TODO: Check CSRF; call users.createUser with validated fields; return 201 {data:{user}} without signing in.
        try {
            req.body.username = checkUsername(req.body.username);
            req.body.password = checkPassword(req.body.password);
            req.body.email = checkEmail(req.body.email);
        } catch (error) {
            return res.status(400).json({ error });
        }

        let createdUser;
        try {
            createdUser = await createUser(
                req.body.username,
                req.body.password,
                req.body.email,
            );
        } catch (error) {
            if (error === "DUPLICATE_ACCOUNT")
                return res.status(409).json({
                    error: "a duplicate account was found with that username or email",
                });
            return res.status(500).json({ error });
        }

        return res.json(createdUser);
    });

router
    .route("/auth/login")
    .post(redirectIfAuthenticated, async (req, res, next) => {
        // TODO: Check CSRF; call users.authenticateUser with validated email/password.
        // TODO: Regenerate the session and CSRF token; save the public user. Return 200 {data:{user}} and fresh X-CSRF-Token.
        try {
            req.body.email = checkEmail(req.body.email);
            req.body.password = validateNonEmptyString(req.body.password);
        } catch (error) {
            return res.status(400).json({ error });
        }

        let user;
        try {
            user = await authenticateUser(req.body.email, req.body.password);
        } catch (error) {
            if (error === "INVALID_CREDENTIALS")
                return res
                    .status(400)
                    .json({ error: "invalid username or password" });
            return res.status(500).json({ error });
        }

        req.session.user = user;
        return res.json(user);
    });

router.route("/auth/logout").post(async (req, res, next) => {
    // TODO: Require sign-in/CSRF; destroy session, clear cookie and return empty 204.
});

// Trips and members
router
    .route("/trips")
    .get(needUser, async (req, res, next) => {

        //Call trips.listTrips; return 200 {data:{items}} for accepted trips.
        try {
            const tripsList = await trips.listTrips(req.session.user._id);
            return res.status(200).json({ data: tripsList });
        }
        catch (error) {
            return returnError(error, res);
        }

    })
    .post(needUser, async (req, res, next) => {
        // TODO: Validate and call trips.createTrip; return 201 {data:TripDetail}.
        try {
            const trip = await trips.createTrip(req.session.user._id, req.body);
            return res.status(201).json({ data: trip });
        }
        catch (error) {
            return returnError(error, res);
        }
    });

router
    .route("/trips/:t")
    .get(needUser, async (req, res, next) => {
        // Require accepted membership; call trips.getTrip; return 200 {data:TripDetail}.
        try {
            const trip = await trips.getTrip(req.params.t, req.session.user._id);
            return res.status(200).json({ data: trip });
        }
        catch (error) {
            return returnError(error, res);
        }
    })
    .patch(needUser,async (req, res, next) => {
        // Active host only: call trips.updateTrip; return 200 {data:TripDetail}.
        try {
            const trip = await trips.updateTrip(req.params.t, req.session.user._id, req.body);
            return res.status(200).json({ data: trip });
        }
        catch (error) {
            return returnError(error, res);
        }
    });

router.route("/trips/:t/cancel").post(needUser, async (req, res, next) => {
    // Active host only, empty body: call trips.cancelTrip; return 200 {data:TripDetail}.
    try {
        const trip = await trips.cancelTrip(req.params.t, req.session.user._id);
        return res.status(200).json({ data: trip });
    }
    catch (error) {
        return returnError(error, res);
    }
});

router.route("/trips/:t/members").get(needUser, async (req, res, next) => {
    // Require accepted membership; call trips.listMembers; return 200 {data:{items}} with allowed rows.
    try {
        const members = await trips.listMembers(req.params.t, req.session.user._id);
        return res.status(200).json({ data: members });
    }
    catch (error) {
        return returnError(error, res);
    }
});

router.route("/trips/:t/invitees").get(needUser, async (req, res, next) => {
    // Host only: call trips.searchInvitees with q; return 200 {data:{items}}.
    try {
        const invitees = await trips.searchInvitees(req.params.t, req.session.user._id, req.query);
        return res.status(200).json({ data: invitees });
    }
    catch (error) {
        return returnError(error, res);
    }
});

router.route("/trips/:t/invitations").post(needUser, async (req, res, next) => {
    // Active host only, {userId}: call trips.inviteMember; return 201 {data:{membership}}.
    try {
        const membership = await trips.inviteMember(req.params.t, req.session.user._id, req.body);
        return res.status(201).json({ data: membership });
    }
    catch (error) {
        return returnError(error, res);
    }
});

router.route("/invitations").get(needUser, async (req, res, next) => {
    // Call trips.listInvitations; return 200 {data:{items}} for own active pending invites. No accepted-member guard.
    try {
        const invitations = await trips.listInvitations(req.session.user._id);
        return res.status(200).json({ data: invitations });
    }  catch (error) {
        return returnError(error, res);
    }
});

router.route("/trips/:t/invitation").patch(needUser, async (req, res, next) => {
    // Own pending invite, {decision}: call trips.respondToInvitation; return 200 {data:{membership,tripRevision}}.
    try {
        const response = await trips.respondToInvitation(req.params.t, req.session.user._id, req.body);
        return res.status(200).json({ data: response });
    } catch (error) {
        return returnError(error, res);
    }
});

router.route("/trips/:t/members/:u").delete(needUser, async (req, res, next) => {
    // Active host or self-leave: call trips.removeMember; never remove host. Return empty 204.
    try {
        await trips.removeMember(req.params.t, req.session.user._id, req.params.u);
        return res.status(204).end();
    } catch (error) {
        return returnError(error, res);
    }
});

// Events, voting, comments and maps
router
    .route("/trips/:t/events")
    .get(needUser, async (req, res) => {
        // Activity list; ?status=unconfirmed shows history.
        const { status, ...filters } = req.query;
        const data = await events.listEvents(req.params.t, req.session.user._id, status, filters);
        return res.json({ data });
    })
    .post(async (req, res, next) => {
        // TODO: Active accepted member: call events.createEvent; return 201 {data:EventDetail}.
    });

router
    .route("/trips/:t/events/:e")
    .get(needUser, async (req, res) => {
        // One activity with votes and comments.
        const data = await events.getEvent(req.params.t, req.session.user._id, req.params.e);
        return res.json({ data });
    })
    .patch(async (req, res, next) => {
        // TODO: Active proposal creator/host: call events.updateProposal; return 200 {data:EventDetail}.
    });

/**
 * @author tianyi
 * @date 2026-12-12 09:45
 * @description Yes/No on a proposal, or take that vote back.
 */
router
    .route("/trips/:t/events/:e/votes/add")
    .put(needUser, async (req, res) => {
        const { choice, expectedStatus } = events.voteFields(req.body, "add");
        const { t, e } = req.params;
        return res.json({ data: await events.castAddVote(t, req.session.user._id, e, choice, expectedStatus) });
    })
    .delete(needUser, async (req, res) => {
        const { expectedStatus } = events.voteFields(req.body, "add", true);
        const { t, e } = req.params;
        return res.json({ data: await events.withdrawAddVote(t, req.session.user._id, e, expectedStatus) });
    });

/**
 * @author tianyi
 * @date 2026-12-12 09:45
 * @description Vote to drop a confirmed activity, or take that vote back.
 */
router
    .route("/trips/:t/events/:e/votes/remove")
    .put(needUser, async (req, res) => {
        const { expectedStatus } = events.voteFields(req.body, "remove");
        const { t, e } = req.params;
        return res.json({ data: await events.castRemoveVote(t, req.session.user._id, e, expectedStatus) });
    })
    .delete(needUser, async (req, res) => {
        const { expectedStatus } = events.voteFields(req.body, "remove", true);
        const { t, e } = req.params;
        return res.json({ data: await events.withdrawRemoveVote(t, req.session.user._id, e, expectedStatus) });
    });

function cleanScheduleQuery(query = {}) {
    const filters = {};
    if (query.day) filters.day = query.day;
    if (query.category) filters.category = query.category;
    if (query.creatorId) filters.creatorId = query.creatorId;
    return filters;
}

router.route("/trips/:t/itinerary").get(needUser, async (req, res) => {
    const data = await events.listItinerary(req.params.t, req.session.user._id, cleanScheduleQuery(req.query));
    return res.json({ data });
});

router
    .route("/trips/:t/itinerary/:e")
    .patch(needUser, async (req, res) => {
        const data = await events.editConfirmedEvent(
            req.params.t,
            req.session.user._id,
            req.params.e,
            req.body
        );
        return res.json({ data });
    })
    .delete(needUser, async (req, res) => {
        await events.removeConfirmedEvent(req.params.t, req.session.user._id, req.params.e);
        return res.status(204).end();
    });

router.route("/trips/:t/map").get(needUser, async (req, res) => {
    const data = await events.listMap(req.params.t, req.session.user._id, cleanScheduleQuery(req.query));
    return res.json({ data });
});

/**
 * @author tianyi
 * @date 2026-12-12 09:45
 * @description Read the discussion or add to it.
 */
router
    .route("/trips/:t/events/:e/comments")
    .get(needUser, async (req, res) => {
        const { t, e } = req.params;
        return res.json({ data: await events.listComments(t, req.session.user._id, e) });
    })
    .post(needUser, async (req, res) => {
        const { t, e } = req.params;
        const data = await events.addComment(t, req.session.user._id, e, req.body);
        return res.status(201).json({ data });
    });

/**
 * @author tianyi
 * @date 2026-12-12 09:45
 * @description Remove your own comment.
 */
router
    .route("/trips/:t/events/:e/comments/:c")
    .delete(needUser, async (req, res) => {
        const { t, e, c } = req.params;
        await events.deleteComment(t, req.session.user._id, e, c);
        return res.status(204).end();
    });

export default router;
