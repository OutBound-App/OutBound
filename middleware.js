// Shared session, authentication and error middleware.

export const redirectIfAuthenticated = (req, res, next) => {
    // TODO: Redirect signed-in users to /trips; otherwise continue.
    if (req.session.user) return res.redirect("/trips");
    return next();
};

export const requireAuthentication = (req, res, next) => {
    // TODO: Redirect guests to /login; otherwise continue.
    if (!req.session.user) return res.redirect("/login");
    return next();
};

export const needUser = (req, res, next) => {
    // TODO: Require a session user or return 401 UNAUTHENTICATED.
};

export const sessionContext = (req, res, next) => {
    // TODO: Create a random CSRF token and expose safe user/token values.
};

export const csrfGuard = (req, res, next) => {
    // TODO: Check X-CSRF-Token on all writes, including auth; return 403 CSRF_INVALID if invalid.
};

export const handleError = (err, req, res, next) => {
    // TODO: Pass on errors if headers were sent; otherwise send JSON errors or an error page.
    // TODO: Use the correct status code and hide internal errors and secrets.
};
