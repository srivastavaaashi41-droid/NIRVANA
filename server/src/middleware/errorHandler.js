import { HttpError } from '../utils/httpError.js';

export function notFound(req, res, next) {
  next(new HttpError(404, 'Route not found'));
}

// Express recognises an error handler by its four arguments.
export function errorHandler(err, req, res, next) {
  const status = err.status || 500;
  if (status >= 500) console.error(err.message);
  // Never leak internal details to the browser.
  const safe = err.expose ?? status < 500;
  res.status(status).json({
    error: safe ? err.message : 'Something went wrong',
    ...(safe && typeof err.code === 'string' && { code: err.code }),
  });
}
