import * as argon2 from 'argon2'
import { AppDataSource } from '../db'
import { User } from '../entities/user.entity'
import { Session } from '../entities/session.entity'
import { emitGatewayEvent } from '../wss/events'
import type { CreateUserInput, UpdateUserInput } from '../validators/user.schema'
import { HttpConflictError, HttpNotFoundError } from '../utils/http-errors'
import { homeWallpaperFields, normalizeUserPreferences } from '@nodus/shared'
import type { UpdateUserPreferencesInput } from '../validators/user-preferences.schema'
import type { AdminUpdateUserInput, SearchUsersInput } from '../validators/admin.schema'

export class UserService {
    static get repo() {
        return AppDataSource.getRepository(User);
    }

    static async search({ q, status, page, limit }: SearchUsersInput) {
        const query = this.repo.createQueryBuilder('user');

        if (status === 'active' || status === 'disabled') {
            query.andWhere('user.isDisabled = :disabled', { disabled: status === 'disabled' });
        }

        if (q) {
            query.andWhere('(CAST(user.id AS TEXT) = :id OR user.username ILIKE :search OR user.displayName ILIKE :search)', {
                id: q,
                search: `%${q.replace(/[\\%_]/g, '\\$&')}%`
            });
        }

        const [users, total] = await query
            .orderBy('user.id', 'DESC')
            .skip((page - 1) * limit)
            .take(limit)
            .getManyAndCount();

        return {
            data: users,
            meta: {
                page,
                limit,
                total,
                totalPages: Math.max(1, Math.ceil(total / limit))
            }
        };
    }

    static async findById(id: string) {
        const user = await this.repo.findOneBy({ id });
        if (!user) {
            throw new HttpNotFoundError('USER_NOT_FOUND');
        }

        return user;
    }

    static async findForAuthentication(id: string) {
        return await this.repo.findOneBy({ id });
    }

    static async create(data: CreateUserInput, termsAcceptedAt?: Date) {
        const existingUser = await this.repo.findOneBy({ username: data.username });
        if (existingUser) {
            throw new HttpConflictError('USERNAME_ALREADY_EXISTS');
        }

        const user = this.repo.create({
            ...data,
            password: await argon2.hash(data.password),
            termsAcceptedAt: termsAcceptedAt ?? null
        });

        return await this.repo.save(user);
    }

    static async findByUsernameWithPassword(username: string) {
        return await UserService.repo
            .createQueryBuilder('user')
            .addSelect('user.password')
            .where('user.username = :username', { username })
            .getOne();
    }

    static async update(id: string, { username, ...data }: UpdateUserInput | AdminUpdateUserInput) {
        const user = await this.repo.findOneBy({ id });
        if (!user) {
            throw new HttpNotFoundError('USER_NOT_FOUND');
        }

        if (username !== undefined) {
            const existingUser = await this.repo.findOneBy({ username });
            if (existingUser && String(existingUser.id) !== String(id)) {
                throw new HttpConflictError('USERNAME_ALREADY_EXISTS');
            }

            user.username = username;
        }

        Object.assign(user, data);

        const saved = await this.repo.save(user);

        if ('isDisabled' in data && data.isDisabled === true) {
            await AppDataSource.getRepository(Session).delete({ userId: id });

            emitGatewayEvent({ type: 'SESSION_REVOKED', userId: id, code: 'USER_DISABLED' });
        }

        emitGatewayEvent({ type: 'USER_CHANGED', userId: id });

        return saved;
    }

    static async updatePreferences(id: string, preferences: UpdateUserPreferencesInput) {
        const updated = await AppDataSource.transaction(async (manager) => {
            const repo = manager.getRepository(User);
            const user = await repo.findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
            if (!user) {
                throw new HttpNotFoundError('USER_NOT_FOUND');
            }

            const result = await repo
                .createQueryBuilder()
                .update(User)
                .set({ preferences: () => '\"preferences\" || CAST(:preferences AS jsonb)' })
                .setParameter('preferences', JSON.stringify(preferences))
                .where('id = :id', { id })
                .returning('preferences')
                .execute();

            return {
                previous: normalizeUserPreferences(user.preferences),
                preferences: normalizeUserPreferences(result.raw[0].preferences)
            };
        });

        return updated;
    }

    static async isImageReferenced(imageId: string) {
        const wallpaperReferences = homeWallpaperFields.map((field) => `user.preferences ->> '${field}' = :imageId`);

        return this.repo
            .createQueryBuilder('user')
            .where(`(${wallpaperReferences.join(' OR ')})`, { imageId })
            .orWhere(`user.preferences -> 'homeWidgets' @> CAST(:widgetReference AS jsonb)`, { widgetReference: JSON.stringify([{ image: imageId }]) })
            .getExists();
    }

    static async delete(id: string) {
        if (!(await this.repo.delete({ id })).affected) {
            throw new HttpNotFoundError('USER_NOT_FOUND');
        }

        emitGatewayEvent({ type: 'SESSION_REVOKED', userId: id });
    }
}
