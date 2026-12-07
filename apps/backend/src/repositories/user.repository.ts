import { QueryFailedError, type EntityManager } from 'typeorm'
import { homeWallpaperFields, type UserPreferences } from '@deskelio/shared'
import { AppDataSource } from '../db'
import { User } from '../entities/user.entity'

type CreateUserData = Pick<User, 'username' | 'password' | 'termsAcceptedAt'> & Partial<Pick<User, 'displayName'>>;
type SearchUsersOptions = {
    q?: string;
    status?: string;
    page: number;
    limit: number;
};

export class UserRepository {
    constructor(
        private readonly manager: EntityManager = AppDataSource.manager
    ) {}

    private get repo() {
        return this.manager.getRepository(User);
    }

    search({ q, status, page, limit }: SearchUsersOptions) {
        const query = this.repo.createQueryBuilder('user').addSelect('user.lastActiveAt');

        if (status === 'active' || status === 'disabled') {
            query.andWhere('user.isDisabled = :disabled', { disabled: status === 'disabled' });
        }

        if (q) {
            query.andWhere('(CAST(user.id AS TEXT) = :id OR user.username ILIKE :search OR user.displayName ILIKE :search)', {
                id: q,
                search: `%${q.replace(/[\\%_]/g, '\\$&')}%`
            });
        }

        return query.orderBy('user.id', 'DESC').skip((page - 1) * limit).take(limit).getManyAndCount();
    }

    isUsernameConflict(error: unknown) {
        if (!(error instanceof QueryFailedError) || error.driverError.code !== '23505') return false;

        return this.repo.metadata.uniques.some((constraint) =>
            constraint.name === error.driverError.constraint
            && constraint.columns.length === 1
            && constraint.columns[0].propertyName === 'username'
        );
    }

    findById(id: string) {
        return this.repo.findOneBy({ id });
    }

    findByUsername(username: string) {
        return this.repo.findOneBy({ username });
    }

    findByUsernameWithPassword(username: string) {
        return this.repo.createQueryBuilder('user')
            .addSelect('user.password')
            .where('user.username = :username', { username })
            .getOne();
    }

    findByIdForUpdate(id: string) {
        return this.repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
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
            .getExists();
    }

    delete(id: string) {
        return this.repo.delete({ id });
    }
}

export const userRepository = new UserRepository();
