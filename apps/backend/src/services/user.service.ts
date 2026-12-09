import { hashPassword } from '../utils/password'
import { AppDataSource } from '../db'
import { UserRepository, userRepository } from '../repositories/user.repository'
import { SessionRepository } from '../repositories/session.repository'
import { eventBus } from '../bus'
import type { CreateUserInput, UpdateUserInput } from '../validators/user.schema'
import { HttpConflictError, HttpNotFoundError, HttpForbiddenError } from '../utils/http-errors'
import { normalizeUserPreferences, requiresVerifiedImages, hasFlag } from '@deskelio/shared'
import type { UpdateUserPreferencesInput } from '../validators/user-preferences.schema'
import type { AdminUpdateUserInput, SearchUsersInput } from '../validators/admin.schema'
import { PresenceService } from './presence.service'
import { AccountTokenRepository } from '../repositories/account-token.repository'
import { UserFlags } from '@deskelio/shared'

export class UserService {
    static async search({ q, status, page, limit }: SearchUsersInput) {
        const [users, total] = await userRepository.search({ q, status, page, limit });

        const online = PresenceService.onlineUserIds();

        return {
            data: users.map((user) => ({
                ...user,
                lastActiveAt: user.lastActiveAt?.toISOString() ?? null,
                isOnline: online.has(String(user.id))
            })),
            meta: {
                page,
                limit,
                total,
                totalPages: Math.max(1, Math.ceil(total / limit))
            }
        };
    }

    static async findById(id: string, includeEmail = false) {
        const user = await userRepository.findById(id, includeEmail);
        if (!user) {
            throw new HttpNotFoundError('USER_NOT_FOUND');
        }

        return user;
    }

    static findForAuthentication(id: string) {
        return userRepository.findById(id, true);
    }

    static async create(data: CreateUserInput, termsAcceptedAt?: Date) {
        const existingUser = await userRepository.findByUsername(data.username);
        if (existingUser) {
            throw new HttpConflictError('USERNAME_ALREADY_EXISTS');
        }

        if (await userRepository.findByEmail(data.email)) {
            throw new HttpConflictError('EMAIL_ALREADY_EXISTS');
        }

        try {
            return await userRepository.create({
                ...data,
                password: await hashPassword(data.password),
                termsAcceptedAt: termsAcceptedAt ?? null
            });
        } catch (error) {
            if (userRepository.isUsernameConflict(error)) {
                throw new HttpConflictError('USERNAME_ALREADY_EXISTS');
            }
            if (userRepository.isEmailConflict(error)) {
                throw new HttpConflictError('EMAIL_ALREADY_EXISTS');
            }
            throw error;
        }
    }

    static findByUsernameWithPassword(username: string) {
        return userRepository.findByUsernameWithPassword(username);
    }

    static async update(id: string, { username, ...data }: UpdateUserInput | AdminUpdateUserInput) {
        let saved: Awaited<ReturnType<UserRepository['save']>>;
        const disabling = 'flags' in data && data.flags !== undefined && hasFlag(data.flags, UserFlags.DISABLED);

        try {
            saved = await AppDataSource.transaction(async (manager) => {
                const users = new UserRepository(manager);
                const sessions = new SessionRepository(manager);
                const user = await users.findByIdForUpdate(id);
                if (!user) {
                    throw new HttpNotFoundError('USER_NOT_FOUND');
                }

                if (username !== undefined) {
                    const existingUser = await users.findByUsername(username);
                    if (existingUser && String(existingUser.id) !== String(id)) {
                        throw new HttpConflictError('USERNAME_ALREADY_EXISTS');
                    }
                    user.username = username;
                }

                const emailChanged = 'email' in data && data.email !== undefined && data.email !== user.email;
                Object.assign(user, data);
                if (emailChanged) {
                    user.flags &= ~UserFlags.VERIFIED;
                    await new AccountTokenRepository(manager).deleteByUserId(id);
                }
                const updated = await users.save(user);

                if (disabling) {
                    await sessions.deleteByUserId(id);
                }

                return updated;
            });
        } catch (error) {
            if (userRepository.isUsernameConflict(error)) {
                throw new HttpConflictError('USERNAME_ALREADY_EXISTS');
            }
            if (userRepository.isEmailConflict(error)) {
                throw new HttpConflictError('EMAIL_ALREADY_EXISTS');
            }
            throw error;
        }

        if (disabling) {
            eventBus.publish({ type: 'SESSION_REVOKED', userId: id, code: 'USER_DISABLED' });
        }

        eventBus.publish({ type: 'USER_CHANGED', userId: id });

        return saved;
    }

    static async assertCanUseImages(id: string) {
        const user = await this.findById(id);
        if (hasFlag(user.flags, UserFlags.DISABLED) || !hasFlag(user.flags, UserFlags.VERIFIED)) {
            throw new HttpForbiddenError('EMAIL_VERIFICATION_REQUIRED');
        }
    }

    static async updatePreferences(id: string, preferences: UpdateUserPreferencesInput) {
        return AppDataSource.transaction(async (manager) => {
            const users = new UserRepository(manager);
            const user = await users.findByIdForUpdate(id);
            if (!user) {
                throw new HttpNotFoundError('USER_NOT_FOUND');
            }

            if (!hasFlag(user.flags, UserFlags.VERIFIED) && requiresVerifiedImages(normalizeUserPreferences(user.preferences), preferences)) {
                throw new HttpForbiddenError('EMAIL_VERIFICATION_REQUIRED');
            }
            const merged = await users.mergePreferences(id, preferences);

            return {
                previous: normalizeUserPreferences(user.preferences),
                preferences: normalizeUserPreferences(merged)
            };
        });
    }

    static isImageReferenced(imageId: string) {
        return userRepository.isImageReferenced(imageId);
    }

    static async delete(id: string) {
        if (!(await userRepository.delete(id)).affected) {
            throw new HttpNotFoundError('USER_NOT_FOUND');
        }

        eventBus.publish({ type: 'SESSION_REVOKED', userId: id });
    }
}
