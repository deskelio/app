import { LessThanOrEqual, MoreThan, type EntityManager } from 'typeorm'
import { AppDataSource } from '../db'
import { Session } from '../entities/session.entity'
import { User } from '../entities/user.entity'

type CreateSessionData = Pick<Session, 'id' | 'userId' | 'tokenHash' | 'expiresAt' | 'userAgent' | 'ipAddress'>;

export class SessionRepository {
    constructor(
        private readonly manager: EntityManager = AppDataSource.manager
    ) {}

    private get repo() {
        return this.manager.getRepository(Session);
    }

    create(data: CreateSessionData) {
        return this.repo.save(this.repo.create(data));
    }

    findById(userId: string, id: string) {
        return this.repo.findOneBy({ userId, id });
    }

    findByIdWithTokenHash(userId: string, id: string) {
        return this.repo.createQueryBuilder('session')
            .addSelect('session.tokenHash')
            .where('session.id = :id AND session.userId = :userId', { id, userId })
            .getOne();
    }

    findActiveByUserId(userId: string) {
        return this.repo.find({
            where: { userId, expiresAt: MoreThan(new Date()) },
            select: { id: true, userAgent: true, ipAddress: true, lastActiveAt: true },
            order: { createdAt: 'DESC' }
        });
    }

    async recordActivity(ids: string[], at: Date) {
        if (!ids.length) return;

        await this.manager.transaction(async (manager) => {
            await manager.getRepository(User).createQueryBuilder()
                .update()
                .set({ lastActiveAt: at })
                .where('CAST(id AS TEXT) IN (SELECT "userId" FROM "session" WHERE id IN (:...ids))', { ids })
                .andWhere('("lastActiveAt" IS NULL OR "lastActiveAt" < :at)', { at })
                .execute();

            await manager.getRepository(Session).createQueryBuilder()
                .update()
                .set({ lastActiveAt: at })
                .where('id IN (:...ids)', { ids })
                .andWhere('("lastActiveAt" IS NULL OR "lastActiveAt" < :at)', { at })
                .execute();
        });
    }

    delete(userId: string, id: string) {
        return this.repo.delete({ userId, id });
    }

    deleteByUserId(userId: string) {
        return this.repo.delete({ userId });
    }

    deleteExpired(now = new Date()) {
        return this.repo.delete({ expiresAt: LessThanOrEqual(now) });
    }

    async deleteOthers(userId: string, sessionId: string): Promise<Array<Pick<Session, 'id'>>> {
        const result = await this.repo.createQueryBuilder()
            .delete()
            .where('"userId" = :userId AND id != :sessionId', { userId, sessionId })
            .returning('id')
            .execute();

        return result.raw;
    }
}

export const sessionRepository = new SessionRepository();
