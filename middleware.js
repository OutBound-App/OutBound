// Shared session, authentication and error middleware.
import { getUsersCollection } from './config/mongoCollections.js';
import { ObjectId } from 'mongodb';
import { fail, returnError } from './helpers.js';

export const redirectIfAuthenticated = (req, res, next) => {
    // TODO: Redirect signed-in users to /trips; otherwise continue.
    if (req.session.user) return res.redirect("/trips");
    return next();
};

export const requireAuthentication = async (req, res, next) => {
    // Redirect guests to /login; otherwise continue.
    const user = await getSessionUser(req.session?.user?._id);

    if (!user) {
        if (req.session?.user) delete req.session.user;
        return res.redirect('/login');
    }

    return next();
};

export const needUser = async (req, res, next) => {
    // Require a session user or return 401 UNAUTHENTICATED.
    try {
        const user = await getSessionUser(req.session?.user?._id);

        if (!user) {
            if (req.session?.user) delete req.session.user;
            fail(401, 'UNAUTHENTICATED', 'Sign in to continue.');
        }
    } catch (error) {
        return returnError(error, res);
    }

    return next();
};

const getSessionUser = async (userId) => {
    if (!ObjectId.isValid(userId)) return null;

    return getUsersCollection.findOne({ _id: new ObjectId(userId) });
}

export const sessionContext = (req, res, next) => {
    res.locals.isSignedIn = Boolean(req.session?.user?._id);
    // TODO: Create and expose a CSRF token.
    return next();
};

export const csrfGuard = (req, res, next) => {
    // TODO: Check X-CSRF-Token on all writes, including auth; return 403 CSRF_INVALID if invalid.
};

export const handleError = (err, req, res, next) => {
    // TODO: Pass on errors if headers were sent; otherwise send JSON errors or an error page.
    // TODO: Use the correct status code and hide internal errors and secrets.
};
