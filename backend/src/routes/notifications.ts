import { Router } from 'express';
import { getNotifications, markRead, markAllRead, createNotification } from '../controllers/notificationController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/',               getNotifications);
router.put('/read-all',       markAllRead);
router.put('/:id/read',      markRead);
router.post('/',              authorize('admin', 'manager'), createNotification);

export default router;
