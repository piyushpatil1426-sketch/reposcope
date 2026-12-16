import { rateLimit } from 'express-rate-limit';

/**
 * General API rate limiter applied to /api routes.
 */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: (req) => req.originalUrl === '/api/health',
  message: { error: 'Too many requests, please try again later.' },
});
