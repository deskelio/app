import type { Request, Response, NextFunction } from 'express'
import { hasFlag, UserFlags } from '@deskelio/shared'
import { SiteStatusService } from '../services/site-status.service'
import { authenticateSession } from '../utils/authenticate-session'
import { SESSION_COOKIE } from '../utils/session'

const allowed = new Set(['/site/status', '/auth/login', '/auth/logout']);

export const maintenanceMiddleware = async (req: Request, res: Response, next: NextFunction) => {
    if (!SiteStatusService.get().maintenance.enabled || allowed.has(req.path)) return next();

    const authorization = req.headers.authorization;
    const token = req.cookies?.[SESSION_COOKIE] ?? (authorization?.startsWith('Bearer ') ? authorization.slice(7) : undefined);
    if (typeof token === 'string') {
        try {
            const { user } = await authenticateSession(token);
            if (hasFlag(user.flags, UserFlags.ADMIN)) return next();
        } catch (error) {
            if (![401, 403].includes(error.statusCode)) throw error;
        }
    }

    return res.status(503).set({
        'Retry-After': '60',
        'Cache-Control': 'no-store'
    }).json({
        code: 'MAINTENANCE',
        data: SiteStatusService.get()
    });
};
