import { Router } from 'express';
import {
  getSchedules,
  scheduleMainenance,
  completeSchedule,
  getMaintenanceLogs,
  logMaintenance,
  getMaintenanceRequests,
  createMaintenanceRequest,
  approveMaintenanceRequest,
  rejectMaintenanceRequest,
  notifyAdminDone,
} from '../controllers/maintenanceController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

router.use(authenticate);

// ── Schedules ──────────────────────────────────────────────────────────────
router.get('/schedules',                          getSchedules);
router.post('/schedules',  authorize('admin', 'manager'), scheduleMainenance);
router.put('/schedules/:scheduleId/complete',
           authorize('admin', 'manager'), completeSchedule);
router.post('/schedules/:scheduleId/notify-admin',
            authorize('technical', 'admin', 'manager'), notifyAdminDone);

// ── Logs ───────────────────────────────────────────────────────────────────
router.get('/logs',                               getMaintenanceLogs);
router.post('/logs',       authorize('admin', 'manager'), logMaintenance);

// ── Maintenance Requests (staff → manager/admin) ───────────────────────────
router.get('/requests',                                                getMaintenanceRequests);
router.post('/requests',   authorize('admin', 'manager', 'staff'),     createMaintenanceRequest);
router.put('/requests/:requestId/approve', authorize('admin', 'manager'), approveMaintenanceRequest);
router.put('/requests/:requestId/reject',  authorize('admin', 'manager'), rejectMaintenanceRequest);

export default router;