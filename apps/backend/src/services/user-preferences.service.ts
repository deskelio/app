import { getHomeWidgetKind, homeWallpaperFields, widgetImageFields } from '@deskelio/shared'
import type { UpdateUserPreferencesInput } from '../validators/user-preferences.schema'
import { HttpError } from '../utils/http-errors'
import { imageExists, removeImage, storeImage } from '../utils/image'
import { UserService } from './user.service'
import { eventBus } from '../bus'

type UploadedFiles = Express.Multer.File[] | Record<string, Express.Multer.File[]>;

export class UserPreferencesService {
    static async update(userId: string, input: UpdateUserPreferencesInput, uploads?: UploadedFiles) {
        const files = uploads && !Array.isArray(uploads) ? uploads : {};
        if (Object.values(files).some((items) => items.length > 0)) {
            await UserService.assertCanUseImages(userId);
        }

        const preferences = {
            ...input,
            ...(input.homeWidgets && { homeWidgets: input.homeWidgets.map((widget) => ({ ...widget })) }),
        };

        const widgets = preferences.homeWidgets ?? [];

        const pendingImages = widgets.filter((widget) => getHomeWidgetKind(widget.id) === 'image' && widget.image === null);
        const imageUploads = widgetImageFields.flatMap((field) => files[field] ?? []);
        const uploadedIds: string[] = [];

        let updated: Awaited<ReturnType<typeof UserService.updatePreferences>>;

        if (pendingImages.length !== imageUploads.length) {
            throw new HttpError(422, 'INVALID_WALLPAPER');
        }

        try {
            for (const widget of widgets) {
                if (widget.image) {
                    await imageExists(widget.image);
                }
            }

            for (const [index, widget] of pendingImages.entries()) {
                const id = await storeImage(imageUploads[index].buffer);
                uploadedIds.push(id);
                widget.image = id;
            }

            for (const field of homeWallpaperFields) {
                const file = files[field]?.[0];
                if (file) {
                    const id = await storeImage(file.buffer);
                    uploadedIds.push(id);
                    preferences[field] = id;
                } else if (preferences[field]) {
                    await imageExists(preferences[field]);
                }
            }

            updated = await UserService.updatePreferences(userId, preferences);
        } catch (error) {
            await Promise.all(uploadedIds.map((id) => removeImage(id).catch(console.error)));
            throw error;
        }

        const imageIds = (preferences: typeof updated.preferences) => new Set([
            ...homeWallpaperFields.flatMap((field) => preferences[field] ? [preferences[field]] : []),
            ...preferences.homeWidgets.flatMap((widget) => widget.image ? [widget.image] : [])
        ]);
        
        const currentImages = imageIds(updated.preferences);
        const replacedImages = [...imageIds(updated.previous)].filter((id) => !currentImages.has(id));

        await Promise.all([...replacedImages].map(async (id) => {
            try {
                if (!(await UserService.isImageReferenced(id))) {
                    await removeImage(id);
                }
            } catch (error) {
                if (error.code !== 'ENOENT') {
                    console.error('Wallpaper cleanup:', error);
                }
            }
        }));

        eventBus.publish({ type: 'USER_CHANGED', userId });

        return updated.preferences;
    }
}
