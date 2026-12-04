import * as argon2 from 'argon2'
import { AppDataSource } from '../db'
import { UserRepository } from '../repositories/user.repository'
import { SessionRepository } from '../repositories/session.repository'
import { HttpError, HttpUnauthorizedError } from '../utils/http-errors'
import { eventBus } from '../bus'

export class AccountAuthService {
    static async changePassword(userId: string, sessionId: string, currentPassword: string, password: string) {
        const revoked = await AppDataSource.transaction(async (manager) => {
            const users = new UserRepository(manager);
            const sessions = new SessionRepository(manager);
            const user = await users.findByIdWithPasswordForUpdate(userId);

            if (!user || user.isDisabled) {
                throw new HttpUnauthorizedError();
            }
            
            if (
                !user.password
                || !currentPassword
                || !(await argon2.verify(user.password, currentPassword).catch(() => false))
            ) {
                throw new HttpError(422, 'CURRENT_PASSWORD_INVALID');
            }
            
            await users.updatePassword(userId, await argon2.hash(password));

            return sessions.deleteOthers(userId, sessionId);
        });

        for (const session of revoked) {
            eventBus.publish({ type: 'SESSION_REVOKED', userId, sessionId: session.id });
        }

        eventBus.publish({ type: 'SESSIONS_CHANGED', userId });
    }
}
