import { verifyAccessToken } from '../utils/tokens.js';
import { HttpError } from '../utils/httpError.js';

export function requireAuth(config) {
  return (req, res, next) => {
    const [scheme, token] = (req.headers.authorization || '').split(' ');
    const userId = scheme === 'Bearer' && token ? verifyAccessToken(token, config.jwtSecret) : null;
    if (!userId) return next(new HttpError(401, 'Please sign in again.'));
    req.userId = userId;
    next();
  };
}
