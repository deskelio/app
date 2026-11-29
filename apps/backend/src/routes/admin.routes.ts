import { Router } from 'express'

import { authorize } from '../middlewares/authorize.middleware'
import { authMiddleware } from '../middlewares/auth.middleware'
import { validateBody } from '../middlewares/validate.middleware'

import { AdminController } from '../controllers/admin.controller'
import { UserController } from '../controllers/user.controller'

import { adminUpdateUserSchema } from '../validators/admin.schema'
import { AdminPolicy } from '../policies/admin.policy'

const router = Router();

router.use(authMiddleware, authorize(AdminPolicy.manageUsers));
router.get('/users', AdminController.searchUsers);
router.patch('/users/:userId', validateBody(adminUpdateUserSchema), AdminController.updateUser);
router.delete('/users/:userId', UserController.remove);

export default router;
