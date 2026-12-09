import { Router } from 'express'
import authRoutes from './auth.routes'
import userRoutes from './user.routes'
import adminRoutes from './admin.routes'
import notificationRoutes from './notification.routes'
import { SiteController } from '../controllers/site.controller'
import { HealthController } from '../controllers/health.controller'

const router = Router();

router.get('/health', HealthController.show);
router.get('/api/site/status', SiteController.status);

router.use('/api/auth', authRoutes);
router.use('/api/users', userRoutes);
router.use('/api/admin', adminRoutes);
router.use('/api/notifications', notificationRoutes);

export default router;
