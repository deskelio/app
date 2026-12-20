import { Router } from 'express'
import { authMiddleware } from '../middlewares/auth.middleware'
import { NotificationController } from '../controllers/notification.controller'

const router = Router();
router.use(authMiddleware);
router.get('/', NotificationController.list);
router.get('/summary', NotificationController.summary);
router.patch('/read-all', NotificationController.markAllRead);
router.patch('/:id/read', NotificationController.markRead);
export default router;
