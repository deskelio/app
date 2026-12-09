import { rateLimit } from 'express-rate-limit'
import type { RequestHandler } from 'express'
import { createHash } from 'crypto'
import { clientIpKey } from '../utils/client-ip'

export const apiRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 100,
    keyGenerator: clientIpKey,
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
    keyGenerator: clientIpKey,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: { message: 'AUTH_RATE_LIMIT_EXCEEDED' }
});

export const accountLoginRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 8,
    keyGenerator: (req) => createHash('sha256').update(String(req.body.username).toLowerCase()).digest('hex'),
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'AUTH_RATE_LIMIT_EXCEEDED' }
});

export const accountEmailRateLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    keyGenerator: clientIpKey,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'AUTH_RATE_LIMIT_EXCEEDED' }
});

export const registrationRateLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    keyGenerator: clientIpKey,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'AUTH_RATE_LIMIT_EXCEEDED' }
});
