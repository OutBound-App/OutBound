import { Router } from 'express';
const router = Router();

// JSON account actions are in api_routes.js.
router.route('/').get(async (req, res, next) => {
  // TODO: Redirect signed-in users to /trips and guests to /login.
});

router.route('/register').get(async (req, res, next) => {
  // TODO: Use redirectIfAuthenticated; render register with CSRF and field errors.
});

router.route('/login').get(async (req, res, next) => {
  // TODO: Use redirectIfAuthenticated; render signin with CSRF and field errors.
});

export default router;
