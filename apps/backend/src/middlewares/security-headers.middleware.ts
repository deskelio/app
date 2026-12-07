import type { RequestHandler } from 'express'
import { config } from '../config'

export const securityHeaders: RequestHandler = (_req, res, next) => {
    res.set({
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=(self)',
        'Content-Security-Policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'"
    });

    if (config.NODE_ENV === 'production') {
        res.set('Strict-Transport-Security', 'max-age=31536000');
    }

    next();
};
