const app = require('../backend/src/app');
const connectDB = require('../backend/src/config/database');
const logger = require('../backend/src/utils/logger');

const normalizeApiPath = (requestUrl) => {
  const parsedUrl = new URL(requestUrl || '/', 'http://localhost');
  const forwardedPath = parsedUrl.searchParams.get('__api_path');

  if (forwardedPath !== null) {
    parsedUrl.searchParams.delete('__api_path');
    const query = parsedUrl.searchParams.toString();
    const path = `/api/${forwardedPath.replace(/^\/+/, '')}`;
    return query ? `${path}?${query}` : path;
  }

  const [pathname, query] = (requestUrl || '/').split(/\?(.*)/s, 2);
  if (pathname === '/api' || pathname.startsWith('/api/')) {
    return requestUrl || '/';
  }
  return `/api${pathname.startsWith('/') ? pathname : `/${pathname}`}${query ? `?${query}` : ''}`;
};

module.exports = async (req, res) => {
  req.url = normalizeApiPath(req.url);
  const isHealthCheck = req.method === 'GET' && req.url.split('?')[0] === '/api/health';

  if (!isHealthCheck) {
    try {
      await connectDB();
    } catch (error) {
      logger.error(`API database connection failed: ${error.name}`);
      res.statusCode = 503;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({
        success: false,
        message: 'Database connection unavailable.',
      }));
      return;
    }
  }

  return app(req, res);
};
