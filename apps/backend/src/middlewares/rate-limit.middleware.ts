import { rateLimit } from 'express-rate-limit'
import type { RequestHandler } from 'express'

export const apiRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 100,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'RATE_LIMIT_EXCEEDED' }
});

const uploadRateLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 20,
    keyGenerator: (req) => String(req.userId),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { code: 'TOO_MANY_REQUESTS' }
});

export const preferencesUploadLimiter : RequestHandler = (req, res, next) => {
    if (req.is('multipart/form-data')) {
        return uploadRateLimiter(req, res, next);
    }
    
    return next();
};

export const authRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 8,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { message: 'AUTH_RATE_LIMIT_EXCEEDED' }
});
