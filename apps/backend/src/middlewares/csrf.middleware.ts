import { config } from '../config'
import type { Request, Response, NextFunction } from 'express'
import { HttpForbiddenError } from '../utils/http-errors'
import { SESSION_COOKIE } from '../utils/session'

export const allowedOrigins = config.WEB_ORIGINS;

export function csrfMiddleware(req: Request, _res: Response, next: NextFunction) {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        return next();
    }

    const authEndpoint = req.path === '/auth/login' || req.path === '/auth/register';
    if (authEndpoint) {
        const mode = req.get('X-Auth-Mode');
        if (mode && mode !== 'cookie' && mode !== 'bearer') {
            throw new HttpForbiddenError('INVALID_AUTH_MODE');
        }

        if (req.get('X-Auth-Mode') === 'bearer') {
            if (req.get('Origin') !== undefined || req.get('sec-fetch-site') !== undefined) {
                throw new HttpForbiddenError('NATIVE_CLIENT_REQUIRED');
            }

            return next();
        }
    }

    if (req.cookies?.[SESSION_COOKIE] !== undefined || authEndpoint) {
        const origin = req.get('Origin');

        if (!origin) {
            throw new HttpForbiddenError('ORIGIN_REQUIRED');
        }

        if (!allowedOrigins.includes(origin)) {
            throw new HttpForbiddenError('ORIGIN_NOT_ALLOWED');
        }
    }

    return next();
}
