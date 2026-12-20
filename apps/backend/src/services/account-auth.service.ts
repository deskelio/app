import { hasFlag, UserFlags } from '@deskelio/shared'
import { hashPassword, verifyPassword } from '../utils/password'
import { AppDataSource } from '../db'
import { UserRepository } from '../repositories/user.repository'
import { SessionRepository } from '../repositories/session.repository'
import { HttpError, HttpUnauthorizedError } from '../utils/http-errors'
import { eventBus } from '../bus'
import { AccountTokenRepository } from '../repositories/account-token.repository'

export class AccountAuthService {
    static async changePassword(userId: string, sessionId: string, currentPassword: string, password: string) {
        const revoked = await AppDataSource.transaction(async (manager) => {
            const users = new UserRepository(manager);
            const sessions = new SessionRepository(manager);
            const user = await users.findByIdWithPasswordForUpdate(userId);

            if (!user || hasFlag(user.flags, UserFlags.DISABLED)) {
                throw new HttpUnauthorizedError();
            }
            
            if (
                !user.password
                || !currentPassword
                || !(await verifyPassword(user.password, currentPassword))
            ) {
                throw new HttpError(422, 'CURRENT_PASSWORD_INVALID');
            }
            
            await users.updatePassword(userId, await hashPassword(password));
            await new AccountTokenRepository(manager).deleteByUserId(userId, 'reset');

            return sessions.deleteOthers(userId, sessionId);
        });

        for (const session of revoked) {
            eventBus.publish({ type: 'SESSION_REVOKED', userId, sessionId: session.id });
        }

        eventBus.publish({ type: 'SESSIONS_CHANGED', userId });
    }
}
