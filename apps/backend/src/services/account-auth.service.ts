import * as argon2 from 'argon2'
import { AppDataSource } from '../db'
import { User } from '../entities/user.entity'
import { Session } from '../entities/session.entity'
import { HttpError, HttpUnauthorizedError } from '../utils/http-errors'
import { emitGatewayEvent } from '../wss/events'

export class AccountAuthService {
    static async changePassword(userId: string, sessionId: string, currentPassword: string, password: string) {
        const revoked = await AppDataSource.transaction(async (manager) => {
            const repo = manager.getRepository(User);
            const user = await repo
                .createQueryBuilder('user')
                .addSelect('user.password')
                .where('user.id = :userId', { userId })
                .setLock('pessimistic_write')
                .getOne();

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
            
            await repo.update(userId, { password: await argon2.hash(password) });
            
            return manager
                .getRepository(Session)
                .createQueryBuilder()
                .delete()
                .where('"userId" = :userId AND id != :sessionId', { userId, sessionId })
                .returning('id')
                .execute();
        });

        for (const session of revoked.raw) {
            emitGatewayEvent({ type: 'SESSION_REVOKED', userId, sessionId: session.id });
        }

        emitGatewayEvent({ type: 'SESSIONS_CHANGED', userId });
    }
}
