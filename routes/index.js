import authRoutes from './auth_routes.js';
import apiRoutes from './api_routes.js';
import tripRoutes from './trip_routes.js';
import eventRoutes from './event_routes.js';
import { csrfGuard, handleError } from '../middleware.js';

const constructorMethod = (app) => {
  // JSON routes use /api; browser routes use /.
  // TODO: Use needUser for private APIs, requireAuthentication for private pages and csrfGuard for API writes.
  // TODO: Check own pending invitations separately from accepted membership.
  app.use('/api', csrfGuard, apiRoutes);
  app.use('/', authRoutes);
  app.use('/', tripRoutes);
  app.use('/', eventRoutes);

  app.use((req, res) => {
    return res.status(404).render('error', {
      title: 'Error',
      error: 'Page not found',
    });
  });

  app.use(handleError);
};

export default constructorMethod;
