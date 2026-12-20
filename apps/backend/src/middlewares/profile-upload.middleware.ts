import multer from 'multer'
import type { RequestHandler } from 'express'
import { maxImageBytes } from '../utils/image'

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: maxImageBytes, files: 2, fields: 1, fieldNameSize: 100, fieldSize: 8 * 1024, parts: 3 }
}).fields([{ name: 'avatar', maxCount: 1 }, { name: 'banner', maxCount: 1 }]);

export const parseProfileUpload: RequestHandler = (req, res, next) => {
    if (!req.is('multipart/form-data')) {
        return next();
    }
    return upload(req, res, (error) => {
        if (error) {
            return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 422).json({
            code: error.code === 'LIMIT_FILE_SIZE' ? 'WALLPAPER_TOO_LARGE' : 'INVALID_WALLPAPER'
        });
        }
        try {
            if (typeof req.body?.profile !== 'string') {
                throw new Error();
            }
            req.body = JSON.parse(req.body.profile);
            return next();
        } catch { return res.status(422).json({ code: 'INVALID_PROFILE' }); }
    });
};
