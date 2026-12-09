import { hasFlag, UserFlags } from '@deskelio/shared'
import { AppDataSource } from '../db'
import { UserRepository } from '../repositories/user.repository'
import { UserService } from './user.service'
import { HttpError, HttpConflictError, HttpForbiddenError, HttpUnauthorizedError } from '../utils/http-errors'
import { storeImage, removeImage } from '../utils/image'
import type { UpdateProfileInput } from '../validators/profile.schema'
import { eventBus } from '../bus'

type ProfileImages = Partial<Record<'avatar' | 'banner', Express.Multer.File>>;
const imageFields = ['avatar', 'banner'] as const;
const textFields = ['username', 'displayName', 'bio', 'pronouns', 'primaryColor'] as const;

export class ProfileService {
    static async update(userId: string, input: UpdateProfileInput, files: ProfileImages = {}) {
        if ((input.avatarCrop && !files.avatar) || (input.bannerCrop && !files.banner) ||
            (files.avatar && input.removeAvatar) || (files.banner && input.removeBanner) ||
            (!files.avatar && !files.banner && !input.removeAvatar && !input.removeBanner &&
                !textFields.some((field) => input[field] !== undefined))) {
            throw new HttpError(422, 'INVALID_PROFILE');
        }
        const uploading = !!(files.avatar || files.banner);
        if (uploading) {
            await UserService.assertCanUseImages(userId);
        }
        const stored: Partial<Record<typeof imageFields[number], string>> = {};
        let saved: { user: Awaited<ReturnType<UserRepository['save']>>; previousImages: (string | null)[] };
        try {
            for (const field of imageFields) {
                const file = files[field];
                if (file) {
                    stored[field] = await storeImage(file.buffer, input[field === 'avatar' ? 'avatarCrop' : 'bannerCrop']);
                }
            }
            saved = await AppDataSource.transaction(async (manager) => {
                const users = new UserRepository(manager);
                const user = await users.findByIdForUpdate(userId);
                if (!user || hasFlag(user.flags, UserFlags.DISABLED)) {
                    throw new HttpUnauthorizedError();
                }

                if (uploading && !hasFlag(user.flags, UserFlags.VERIFIED)) {
                    throw new HttpForbiddenError('EMAIL_VERIFICATION_REQUIRED');
                }
                const previousImages = imageFields.map((field) => user[field]);
                if (input.username !== undefined) {
                    const existing = await users.findByUsername(input.username);
                    if (existing && String(existing.id) !== String(user.id)) {
                        throw new HttpConflictError('USERNAME_ALREADY_EXISTS');
                    }
                    user.username = input.username;
                }

                if (input.displayName !== undefined) {
                    user.displayName = input.displayName;
                }

                if (input.primaryColor !== undefined) {
                    user.primaryColor = input.primaryColor;
                }

                if (input.bio !== undefined) {
                    user.bio = input.bio || null;
                }

                if (input.pronouns !== undefined) {
                    user.pronouns = input.pronouns || null;
                }

                if (stored.avatar) {
                    user.avatar = stored.avatar;
                }
                else if (input.removeAvatar) {
                    user.avatar = null;
                }

                if (stored.banner) {
                    user.banner = stored.banner;
                }
                else if (input.removeBanner) {
                    user.banner = null;
                }
                return { user: await users.save(user), previousImages };
            });
        } catch (error) {
            for (const image of Object.values(stored)) await removeImage(image).catch(console.error);
            if (new UserRepository().isUsernameConflict(error)) {
                throw new HttpConflictError('USERNAME_ALREADY_EXISTS');
            }
            throw error;
        }
        eventBus.publish({ type: 'USER_CHANGED', userId });
        for (const image of new Set(saved.previousImages)) {
            if (!image || image === saved.user.avatar || image === saved.user.banner) {
                continue;
            }
            try {
                if (!(await UserService.isImageReferenced(image))) {
                    await removeImage(image);
                }
            } catch (error) { console.error('Profile image cleanup:', error); }
        }
        return saved.user;
    }
}
