import multer from 'multer'
import type { RequestHandler } from 'express'
import { maxImageBytes } from '../utils/image'
import { homeWallpaperFields, widgetImageFields } from '@deskelio/shared'

const imageFields = [...homeWallpaperFields, ...widgetImageFields];

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: maxImageBytes,
        files: imageFields.length,
        fields: 1,
        fieldSize: 16 * 1024,
        parts: imageFields.length + 1
    }
}).fields(imageFields.map((name) => ({ name, maxCount: 1 })));

export const parsePreferencesUpload: RequestHandler = (req, res, next) => {
    if (!req.is('multipart/form-data')) {
        return next();
    }

    return upload(req, res, (err) => {
        if (err) {
            return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 422).json({
                code: err.code === 'LIMIT_FILE_SIZE' ? 'WALLPAPER_TOO_LARGE' : 'INVALID_WALLPAPER'
            });
        }

        try {
            if (typeof req.body?.preferences !== 'string') {
                throw new Error();
            }

            req.body = JSON.parse(req.body.preferences);

            if (req.files && req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
                for (const field of homeWallpaperFields) {
                    if (!Array.isArray(req.files) && req.files[field]?.length) {
                        req.body[field] = null;
                    }
                }
            }

            return next();
        } catch {
            return res.status(422).json({ code: 'INVALID_PREFERENCES' });
        }
    });
};
