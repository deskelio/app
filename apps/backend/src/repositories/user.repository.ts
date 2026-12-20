import { QueryFailedError, type EntityManager } from 'typeorm'
import { homeWallpaperFields, UserFlags, type UserPreferences } from '@deskelio/shared'
import { AppDataSource } from '../db'
import { User } from '../entities/user.entity'

type CreateUserData = Pick<User, 'username' | 'email' | 'password' | 'termsAcceptedAt'> & Partial<Pick<User, 'displayName'>>;
interface SearchUsersOptions {
    firstUserId?: string;
    q?: string;
    status?: string;
    page: number;
    limit: number;
}

export class UserRepository {
    constructor(
        private readonly manager: EntityManager = AppDataSource.manager
    ) {}

    private get repo() {
        return this.manager.getRepository(User);
    }

    search({ q, status, page, limit, firstUserId }: SearchUsersOptions) {
        const query = this.repo.createQueryBuilder('user').addSelect('user.lastActiveAt');

        if (status === 'active' || status === 'disabled') {
            query.andWhere(`(user.flags & :disabledFlag) ${status === 'disabled' ? '<>' : '='} 0`, { disabledFlag: UserFlags.DISABLED });
        }

        if (q) {
            query.andWhere('(CAST(user.id AS TEXT) = :id OR user.username ILIKE :search OR user.displayName ILIKE :search)', {
                id: q,
                search: `%${q.replace(/[\\%_]/g, '\\$&')}%`
            });
        }

        if (firstUserId) {
            query.addSelect('CASE WHEN user.id = :firstUserId THEN 0 ELSE 1 END', 'user_priority')
                .setParameter('firstUserId', firstUserId)
                .orderBy('user_priority', 'ASC');
        }
        return query.addOrderBy('user.id', 'DESC').skip((page - 1) * limit).take(limit).getManyAndCount();
    }

    private isColumnConflict(error: unknown, column: string) {
        if (!(error instanceof QueryFailedError) || error.driverError.code !== '23505') {
            return false;
        }

        return this.repo.metadata.uniques.some((constraint) =>
            constraint.name === error.driverError.constraint
            && constraint.columns.length === 1
            && constraint.columns[0].propertyName === column
        );
    }

    isUsernameConflict(error: unknown) {
        return this.isColumnConflict(error, 'username');
    }

    isEmailConflict(error: unknown) {
        return this.isColumnConflict(error, 'email');
    }

    findById(id: string, includeEmail = false) {
        const query = this.repo.createQueryBuilder('user').where('user.id = :id', { id });
        if (includeEmail) {
            query.addSelect('user.email');
        }
        return query.getOne();
    }

    findByUsername(username: string) {
        return this.repo.findOneBy({ username });
    }

    findByEmail(email: string) {
        return this.repo.findOneBy({ email });
    }

    findByUsernameWithPassword(username: string) {
        return this.repo.createQueryBuilder('user')
            .addSelect(['user.password', 'user.email'])
            .where('user.username = :username', { username })
            .getOne();
    }

    findByIdForUpdate(id: string) {
        return this.repo.createQueryBuilder('user')
            .addSelect('user.email')
            .where('user.id = :id', { id })
            .setLock('pessimistic_write')
            .getOne();
    }

    findByIdWithPasswordForUpdate(id: string) {
        return this.repo.createQueryBuilder('user')
            .addSelect('user.password')
            .where('user.id = :id', { id })
            .setLock('pessimistic_write')
            .getOne();
    }

    create(data: CreateUserData) {
        return this.repo.save(this.repo.create(data));
    }

    save(user: User) {
        return this.repo.save(user);
    }

    updatePassword(id: string, password: string) {
        return this.repo.update(id, { password });
    }

    async mergePreferences(id: string, preferences: Partial<UserPreferences>): Promise<UserPreferences> {
        const result = await this.repo.createQueryBuilder()
            .update(User)
            .set({ preferences: () => '"preferences" || CAST(:preferences AS jsonb)' })
            .setParameter('preferences', JSON.stringify(preferences))
            .where('id = :id', { id })
            .returning('preferences')
            .execute();

        return result.raw[0].preferences;
    }

    isImageReferenced(imageId: string) {
        const wallpaperReferences = homeWallpaperFields.map((field) => `user.preferences ->> '${field}' = :imageId`);

        return this.repo.createQueryBuilder('user')
            .where(`(${wallpaperReferences.join(' OR ')})`, { imageId })
            .orWhere(`user.preferences -> 'homeWidgets' @> CAST(:widgetReference AS jsonb)`, { widgetReference: JSON.stringify([{ image: imageId }]) })
            .orWhere('user.avatar = :imageId', { imageId })
            .orWhere('user.banner = :imageId', { imageId })
            .getExists();
    }

    private inactiveQuery(cutoff: Date) {
        return this.repo.createQueryBuilder('user')
            .where('GREATEST(user.createdAt, user.lastActiveAt) < :cutoff', { cutoff })
            .andWhere(`NOT EXISTS (
                SELECT 1 FROM "session" AS "activity"
                WHERE "activity"."userId" = "user"."id"
                AND GREATEST("activity"."createdAt", "activity"."lastActiveAt") >= :cutoff
            )`);
    }

    findInactiveIds(cutoff: Date, limit: number, afterId?: string) {
        const query = this.inactiveQuery(cutoff).select('user.id');
        if (afterId !== undefined) {
            query.andWhere('user.id > :afterId', { afterId });
        }
        return query.orderBy('user.id', 'ASC').take(limit).getMany();
    }

    findInactiveForUpdate(id: string, cutoff: Date) {
        return this.inactiveQuery(cutoff)
            .andWhere('user.id = :id', { id })
            .setLock('pessimistic_write')
            .setOnLocked('skip_locked')
            .getOne();
    }

    delete(id: string) {
        return this.repo.delete({ id });
    }
}

export const userRepository = new UserRepository();
