import multer from 'multer'
import type { RequestHandler } from 'express'
import { maxImageBytes, maxUploadBytes } from '../utils/image'
import { homeWallpaperFields, widgetImageFields } from '@deskelio/shared'

const imageFields = [...homeWallpaperFields, ...widgetImageFields];
const activeUsers = new Set<string>();
let activeUploads = 0;

// Browser FormData requests have a known length. Require it before allocating
// memory; chunked multipart is deliberately rejected rather than buffered unbounded.
export const limitPreferencesUpload: RequestHandler = (req, res, next) => {
    if (!req.is('multipart/form-data')) return next();

    const length = req.get('Content-Length');
    if (!length || !/^\d+$/.test(length)) {
        return res.status(411).json({ code: 'CONTENT_LENGTH_REQUIRED' });
    }
    if (Number(length) > maxUploadBytes) {
        return res.status(413).json({ code: 'WALLPAPER_TOO_LARGE' });
    }

    const userId = String(req.userId);
    if (activeUploads >= 2 || activeUsers.has(userId)) {
        res.set('Retry-After', '5');
        return res.status(503).json({ code: 'UPLOAD_BUSY' });
    }

    activeUploads++;
    activeUsers.add(userId);
    let released = false;
    const release = () => {
        if (released) return;
        released = true;
        activeUploads--;
        activeUsers.delete(userId);
        res.off('finish', release);
        res.off('close', release);
    };
    res.once('finish', release);
    res.once('close', release);
    next();
};

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: maxImageBytes,
        fieldNameSize: 100,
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
            console.error(err)
            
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
