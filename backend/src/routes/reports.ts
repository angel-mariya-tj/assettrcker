import { Router } from 'express';
import {
  registryReport,
  assignmentReport,
  maintenanceReport,
  executiveDashboard,
  auditLog,
} from '../controllers/reportController';
import { authenticate } from '../middleware/auth';

const router = Router();
router.use(authenticate);

router.get('/executive',   executiveDashboard);
router.get('/registry',    registryReport);
router.get('/assignments', assignmentReport);
router.get('/maintenance', maintenanceReport);
router.get('/audit-log',   auditLog);

export default router;