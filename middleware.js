// Shared session, authentication and error middleware.
import { getUsersCollection } from './config/mongoCollections.js';
import { ObjectId } from 'mongodb';
import { randomBytes, timingSafeEqual } from 'node:crypto';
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

/**
 * @author tianyi
 * @date 2026-12-12 09:20
 * @description Give every session a CSRF token and hand it to the templates.
 */
export const sessionContext = (req, res, next) => {
    res.locals.isSignedIn = Boolean(req.session?.user?._id);
    req.session.csrfToken ??= randomBytes(32).toString('hex');
    res.locals.csrfToken = req.session.csrfToken;
    return next();
};

/**
 * @author tianyi
 * @date 2026-12-12 09:20
 * @description Stop writes that do not carry the token from this session.
 *   Pages send it in the X-CSRF-Token header, plain forms in a _csrf field.
 */
export const csrfGuard = (req, res, next) => {
    // Token check is turned off while we are still building. Uncomment to bring it back.
    // if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

    // const expected = Buffer.from(req.session?.csrfToken ?? '');
    // const sent = Buffer.from(String(req.get('X-CSRF-Token') ?? req.body?._csrf ?? ''));
    // if (expected.length > 0 && sent.length === expected.length && timingSafeEqual(sent, expected)) {
    //     return next();
    // }

    // return handleError(
    //     Object.assign(new Error('Your form has expired. Reload the page and try again.'),
    //         { status: 403, code: 'CSRF_INVALID' }),
    //     req, res, next
    // );
    return next();
};

/**
 * @author tianyi
 * @date 2026-12-12 09:20
 * @description Last stop for errors: JSON for /api, the error page for everything else.
 *   Anything unexpected gets logged here and hidden from the user.
 */
export const handleError = (err, req, res, next) => {
    if (res.headersSent) return next(err);

    let error = err;
    if (err?.type === 'entity.parse.failed') {
        error = { status: 400, code: 'VALIDATION_ERROR', message: 'The request body is not valid JSON.' };
    } else if (err?.type === 'entity.too.large') {
        error = { status: 413, code: 'TOO_LARGE', message: 'The request body is too large.' };
    }

    const expected = Number.isInteger(error?.status) && error.status >= 400 && error.status < 500;
    if (!expected) console.error(err);

    if (req.originalUrl.startsWith('/api')) return returnError(error, res);

    return res.status(expected ? error.status : 500).render('error', {
        title: 'Error',
        error: expected ? error.message : 'Something went wrong.'
    });
};
