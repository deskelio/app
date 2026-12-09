import { Router } from 'express'
import authRoutes from './auth.routes'
import userRoutes from './user.routes'
import adminRoutes from './admin.routes'
import notificationRoutes from './notification.routes'
import { MaintenanceController } from '../controllers/maintenance.controller'

const router = Router();

router.get('/api/maintenance', MaintenanceController.status);

router.use('/api/auth', authRoutes);
router.use('/api/users', userRoutes);
router.use('/api/admin', adminRoutes);
router.use('/api/notifications', notificationRoutes);

export default router;
