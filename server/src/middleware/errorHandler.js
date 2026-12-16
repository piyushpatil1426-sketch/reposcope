/**
 * Catch-all handler for unmatched routes.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({ error: 'Not found' });
}

/**
 * Centralized Express error-handling middleware.
 */
export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  const isMalformedJson = err.type === 'entity.parse.failed';
  const status = isMalformedJson ? 400 : err.status || err.statusCode || 500;

  if (status >= 500) {
    console.error(err);
  }

  const message = isMalformedJson
    ? 'Invalid JSON payload'
    : status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error';

  res.status(status).json({ error: message });
}
