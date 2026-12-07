import jwt from 'jsonwebtoken'
import { randomUUID } from 'crypto'
import * as argon2 from 'argon2'
import { SessionRepository, sessionRepository } from '../repositories/session.repository'
import { UserRepository } from '../repositories/user.repository'
import { AppDataSource } from '../db'
import { config } from '../config'
import { HttpForbiddenError, HttpNotFoundError, HttpUnauthorizedError } from '../utils/http-errors'
import type { CreateUserInput } from '../validators/user.schema'
import { UserService } from './user.service'
import { eventBus } from '../bus'

export class AuthService {
    static findSessionById(userId: string, id: string) {
        return sessionRepository.findById(userId, id);
    }

    static async generateSession(userId: string, userAgent: string | null, ipAddress: string | null, expectedPasswordHash?: string) {
        const id = randomUUID();

        const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        const token = jwt.sign({ userId }, config.JWT_SECRET, { expiresIn: '7d', jwtid: id });
        const tokenHash = await argon2.hash(token);
        await AppDataSource.transaction(async (manager) => {
            const users = new UserRepository(manager);
            const sessions = new SessionRepository(manager);

            const user = await users.findByIdWithPasswordForUpdate(userId);
            if (!user || expectedPasswordHash !== undefined && user.password !== expectedPasswordHash) {
                throw new HttpUnauthorizedError('INVALID_CREDENTIALS');
            }

            if (user.isDisabled) {
                throw new HttpForbiddenError('USER_DISABLED');
            }

            await sessions.create({ id, userId, tokenHash, expiresAt, userAgent, ipAddress });
        });

        eventBus.publish({ type: 'SESSIONS_CHANGED', userId });

        return token;
    }

    static async register(data: CreateUserInput, userAgent: string | null, ipAddress: string | null) {
        const user = await UserService.create({
            username: data.username,
            password: data.password,
            displayName: data.displayName
        }, new Date());

        delete user.password;

        return {
            token: await this.generateSession(user.id, userAgent, ipAddress),
            user
        };
    }

    static async login(username: string, password: string, userAgent: string | null, ipAddress: string | null) {
        const user = await UserService.findByUsernameWithPassword(username);
        if (!user || !user.password) {
            throw new HttpUnauthorizedError('INVALID_CREDENTIALS');
        }

        const passwordValid = await argon2.verify(user.password, password).catch(() => false);
        if (!passwordValid) {
            throw new HttpUnauthorizedError('INVALID_CREDENTIALS');
        }

        if (user.isDisabled) {
            throw new HttpForbiddenError('USER_DISABLED');
        }

        const passwordHash = user.password;
        delete user.password;

        return {
            token: await this.generateSession(user.id, userAgent, ipAddress, passwordHash),
            user
        };
    }

    static async findSession(userId: string, id: string, token: string) {
        const session = await sessionRepository.findByIdWithTokenHash(userId, id);

        if (!session || !(await argon2.verify(session.tokenHash, token).catch(() => false))) {
            return null;
        }

        return session;
    }

    static async listSessions(userId: string, currentSessionId: string) {
        const sessions = await sessionRepository.findActiveByUserId(userId);

        return sessions.map((session) => ({
            id: session.id,
            userAgent: session.userAgent,
            ipAddress: session.ipAddress,
            lastActiveAt: session.lastActiveAt?.toISOString() ?? null,
            isCurrent: session.id === currentSessionId
        }));
    }

    static recordSessionActivity(ids: string[], at = new Date()) {
        return sessionRepository.recordActivity(ids, at);
    }

    static removeExpiredSessions() {
        return sessionRepository.deleteExpired();
    }

    static async revokeSession(userId: string, sessionId: string) {
        const result = await sessionRepository.delete(userId, sessionId);
        if (!result.affected) {
            throw new HttpNotFoundError('SESSION_NOT_FOUND');
        }

        eventBus.publish({ type: 'SESSION_REVOKED', userId, sessionId });
        eventBus.publish({ type: 'SESSIONS_CHANGED', userId });
    }

    static async revokeAllSessions(userId: string) {
        await sessionRepository.deleteByUserId(userId);

        eventBus.publish({ type: 'SESSION_REVOKED', userId });
        eventBus.publish({ type: 'SESSIONS_CHANGED', userId });
    }

    static async logout(userId: string, sessionId: string) {
        const result = await sessionRepository.delete(userId, sessionId);

        eventBus.publish({
            type: 'SESSION_REVOKED',
            userId,
            sessionId,
            code: 'LOGGED_OUT'
        });

        eventBus.publish({ type: 'SESSIONS_CHANGED', userId });

        return result;
    }
}
