import jwt from 'jsonwebtoken'
import { hasFlag, UserFlags } from '@deskelio/shared'
import { config } from '../config'
import z from 'zod'
import { AuthService } from '../services/auth.service'
import { UserService } from '../services/user.service'
import { HttpForbiddenError, HttpUnauthorizedError } from './http-errors'

export const authenticateSession = async (token: string) => {
    let payload: string | jwt.JwtPayload;

    try {
        payload = jwt.verify(token, config.JWT_SECRET);
    } catch (err) {
        throw new HttpUnauthorizedError(err instanceof jwt.TokenExpiredError ? 'SESSION_EXPIRED' : 'INVALID_TOKEN');
    }

    if (typeof payload === 'string' || !payload.userId) {
        throw new HttpUnauthorizedError('INVALID_TOKEN');
    }

    if (!payload.jti) {
        throw new HttpUnauthorizedError('SESSION_EXPIRED');
    }

    if (!z.uuid().safeParse(payload.jti).success) {
        throw new HttpUnauthorizedError('INVALID_TOKEN');
    }

    const user = await UserService.findForAuthentication(payload.userId);
    if (!user) {
        throw new HttpUnauthorizedError('SESSION_EXPIRED');
    }

    if (hasFlag(user.flags, UserFlags.DISABLED)) {
        throw new HttpForbiddenError('USER_DISABLED');
    }

    const session = await AuthService.findSession(payload.userId, payload.jti, token);
    const now = new Date();
    if (!session || session.expiresAt <= now) {
        throw new HttpUnauthorizedError('SESSION_EXPIRED');
    }

    if (!session.lastActiveAt || now.getTime() - session.lastActiveAt.getTime() >= 60_000) {
        await AuthService.recordSessionActivity([session.id], now);
    }

    return { user, session };
}
