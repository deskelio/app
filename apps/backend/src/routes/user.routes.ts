import { Router } from 'express'

import { preferencesUploadLimiter } from '../middlewares/rate-limit.middleware'
import { limitPreferencesUpload, parsePreferencesUpload } from '../middlewares/preferences-upload.middleware'
import { resolveMe } from '../middlewares/resolve-me.middleware'
import { authorizeUser } from '../middlewares/authorize.middleware'
import { validateBody } from '../middlewares/validate.middleware'
import { authMiddleware } from '../middlewares/auth.middleware'
import { verifiedImagesUpload } from '../middlewares/verified-images.middleware'
import { parseProfileUpload } from '../middlewares/profile-upload.middleware'
import { ProfileController } from '../controllers/profile.controller'
import { updateProfileSchema } from '../validators/profile.schema'

import { UserController } from '../controllers/user.controller'

import { UserPolicy } from '../policies/user.policy'

import { updateMarketplaceSchema, updateUserPreferencesSchema } from '../validators/user-preferences.schema'
import { updateUserSchema } from '../validators/user.schema'

import todoRoutes from './todo.routes'

const router = Router();

router.use(authMiddleware);
router.param('userId', resolveMe);

router.get('/:userId', UserController.show);
router.patch('/:userId', [authorizeUser(UserPolicy.update), validateBody(updateUserSchema)], UserController.update);
router.delete('/:userId', [authorizeUser(UserPolicy.delete)], UserController.remove);

router.patch('/:userId/preferences', [
    authorizeUser(UserPolicy.updatePreferences),
    verifiedImagesUpload,
    preferencesUploadLimiter,
    limitPreferencesUpload,
    parsePreferencesUpload,
    validateBody(updateUserPreferencesSchema)
], UserController.updatePreferences);

router.patch('/:userId/marketplace', [
    authorizeUser(UserPolicy.updatePreferences),
    validateBody(updateMarketplaceSchema)
], UserController.updateMarketplace);

router.patch('/:userId/profile', [
    authorizeUser(UserPolicy.updatePreferences),
    verifiedImagesUpload,
    preferencesUploadLimiter,
    limitPreferencesUpload,
    parseProfileUpload,
    validateBody(updateProfileSchema)
], ProfileController.update);

router.use('/:userId/todos', todoRoutes);

export default router;
