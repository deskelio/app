import type { RequestHandler } from 'express'
import { UserService } from '../services/user.service'

export const verifiedImagesUpload: RequestHandler = async (req, _res, next) => {
    if (req.is('multipart/form-data')) {
        await UserService.assertCanUseImages(req.userId);
    }
    next();
};
