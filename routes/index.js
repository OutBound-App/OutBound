import authRoutes from './auth_routes.js';
import apiRoutes from './api_routes.js';
import tripRoutes from './trip_routes.js';
import eventRoutes from './event_routes.js';

const constructorMethod = (app) => {
  // JSON routes use /api; browser routes use /.
  // TODO: Use needUser for private APIs, requireAuthentication for private pages and csrfGuard for API writes.
  // TODO: Check own pending invitations separately from accepted membership.
  app.use('/api', apiRoutes);
  app.use('/', authRoutes);
  app.use('/', tripRoutes);
  app.use('/', eventRoutes);

  // TODO: Return JSON errors for APIs and HTML for pages; add handleError last.

  app.use((req, res) => {
    return res.status(404).render('error', {
      title: 'Error',
      error: 'Page not found'
    });
  });
};

export default constructorMethod;
