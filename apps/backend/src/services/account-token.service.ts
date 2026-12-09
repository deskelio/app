import { createHash, randomBytes } from 'crypto'
import { UserFlags, hasFlag } from '@deskelio/shared'
import { AppDataSource } from '../db'
import { AccountTokenRepository } from '../repositories/account-token.repository'
import { UserRepository } from '../repositories/user.repository'
import { SessionRepository } from '../repositories/session.repository'
import { MailService } from './mail.service'
import { HttpError } from '../utils/http-errors'
import { hashPassword } from '../utils/password'
import { eventBus } from '../bus'

export const hashAccountToken = (token: string) => createHash('sha256').update(token).digest('hex');

export class AccountTokenService {
    static async request(purpose: 'reset' | 'verify', identity: string) {
        
        const delivery = await AppDataSource.transaction(async (manager) => {
            const users = new UserRepository(manager);
            const candidate = purpose === 'reset' ? await users.findByEmail(identity) : null;
            const id = purpose === 'reset' ? candidate?.id : identity;
            if (!id) return null;
            const user = await users.findByIdForUpdate(id);
            if (!user || hasFlag(user.flags, UserFlags.DISABLED) || !user.email || (purpose === 'verify' && hasFlag(user.flags, UserFlags.VERIFIED))) return null;
            const tokens = new AccountTokenRepository(manager);
            await tokens.deleteByUserId(id, purpose);
            const token = randomBytes(32).toString('hex');
            await tokens.create({
                tokenHash: hashAccountToken(token), userId: id, purpose, email: user.email,
                createdAt: new Date(),
                expiresAt: new Date(Date.now() + (purpose === 'reset' ? 30 * 60_000 : 24 * 60 * 60_000))
            });
            return { email: user.email, token };
        });
        if (delivery) {
            try {
                await MailService.sendAccountToken(delivery.email, purpose, delivery.token);
            } catch {
                await new AccountTokenRepository().deleteByHash(hashAccountToken(delivery.token));
                // Do not disclose whether the requested account exists, even on SMTP failure.
                console.error('Account email delivery failed');
            }
        }
    }

    static async consume(purpose: 'reset' | 'verify', token: string, password?: string) {
        const tokenHash = hashAccountToken(token);
        const passwordHash = purpose === 'reset' ? await hashPassword(password!) : undefined;
        const userId = await AppDataSource.transaction(async (manager) => {
            const tokens = new AccountTokenRepository(manager);
            const candidate = await tokens.findByHash(tokenHash, purpose);
            if (!candidate) throw new HttpError(422, 'ACCOUNT_LINK_INVALID');
            // Same lock order as issuing links and editing accounts.
            const users = new UserRepository(manager);
            const user = await users.findByIdForUpdate(candidate.userId);
            const link = await tokens.findByHash(tokenHash, purpose);
            if (!user || hasFlag(user.flags, UserFlags.DISABLED) || !link || link.expiresAt.getTime() <= Date.now() || user.email !== link.email) {
                throw new HttpError(422, 'ACCOUNT_LINK_INVALID');
            }
            if (purpose === 'reset') {
                await users.updatePassword(user.id, passwordHash!);
                await new SessionRepository(manager).deleteByUserId(user.id);
                await tokens.deleteByUserId(user.id, 'reset');
            } else {
                user.flags |= UserFlags.VERIFIED;
                await users.save(user);
                await tokens.deleteByHash(tokenHash);
            }
            return user.id;
        });
        if (purpose === 'reset') {
            eventBus.publish({ type: 'SESSION_REVOKED', userId });
            eventBus.publish({ type: 'SESSIONS_CHANGED', userId });
        } else {
            eventBus.publish({ type: 'USER_CHANGED', userId });
        }
    }
}
