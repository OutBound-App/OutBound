import { Router } from 'express';
import { csrfGuard, redirectIfAuthenticated } from '../middleware.js';
const router = Router();

// JSON account actions are in api_routes.js.
router.route('/').get(async (req, res, next) => {
  // TODO: Redirect signed-in users to /trips and guests to /login.
  if (req.session.user) return res.redirect('/trips');
  return res.render('home', { active: { home: true } });
});

router.route('/register').get(redirectIfAuthenticated, async (req, res) => {
  // TODO: Use redirectIfAuthenticated; render register with CSRF and field errors.
  return res.render('register');
});

router.route('/login').get(redirectIfAuthenticated, async (req, res, next) => {
  // TODO: Use redirectIfAuthenticated; render signin with CSRF and field errors.
  return res.render('signin');
});

router.route('/logout').post(csrfGuard, async (req, res, next) => {
  const { path, domain, httpOnly, sameSite, secure } = req.session.cookie;
  req.session.destroy((err) => {
    if (err) {
      return next(err);
    }
    res.clearCookie('EventAuthState', {
      path,
      domain,
      httpOnly,
      sameSite,
      secure,
    });
    return res.redirect(303, '/login');
  });
});

export default router;
