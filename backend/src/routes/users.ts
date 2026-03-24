import { Router } from 'express';
import { getUsers, createUser, updateUser, deactivateUser } from '../controllers/userController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

router.use(authenticate);

router.get('/',                authorize('admin', 'manager'), getUsers);
router.post('/',               authorize('admin', 'manager'), createUser);
router.put('/:id',             authorize('admin', 'manager'), updateUser);
router.put('/:id/deactivate',  authorize('admin', 'manager'), deactivateUser);

export default router;
