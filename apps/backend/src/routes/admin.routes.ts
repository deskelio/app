import { Router } from 'express'

import { authorize } from '../middlewares/authorize.middleware'
import { authMiddleware } from '../middlewares/auth.middleware'
import { validateBody } from '../middlewares/validate.middleware'

import { AdminController } from '../controllers/admin.controller'
import { UserController } from '../controllers/user.controller'

import { adminUpdateUserSchema } from '../validators/admin.schema'
import { AdminPolicy } from '../policies/admin.policy'
import { maintenanceUpdateSchema } from '../validators/maintenance.schema'
import { MaintenanceController } from '../controllers/maintenance.controller'
import { NotificationController } from '../controllers/notification.controller'
import { createNotificationSchema } from '../validators/notification.schema'

const router = Router();

router.use(authMiddleware, authorize(AdminPolicy.manageUsers));
router.get('/monitoring', AdminController.monitoring);
router.patch('/maintenance', validateBody(maintenanceUpdateSchema), MaintenanceController.update);
router.get('/notifications', NotificationController.listAdmin);
router.post('/notifications', validateBody(createNotificationSchema), NotificationController.create);
router.delete('/notifications/:id', NotificationController.remove);
router.get('/users', AdminController.searchUsers);
router.patch('/users/:userId', validateBody(adminUpdateUserSchema), AdminController.updateUser);
router.delete('/users/:userId', UserController.remove);

export default router;
