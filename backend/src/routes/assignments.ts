import { Router } from 'express';
import {
  getAssignments,
  assignAsset,
  vacateAsset,
  getAssetHistory,
  getRoomHistory,
  getRooms,
  getRoomsList,
} from '../controllers/assignmentController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ── Read routes ────────────────────────────────────────────────────────────
router.get('/',                         getAssignments);      // ?asset_id=&room=
router.get('/rooms',                    getRooms);            // rooms summary (with assignment counts)
router.get('/rooms/list',               getRoomsList);        // all rooms from HOSPITAL_ROOM table

// IMPORTANT: specific named routes must come BEFORE param routes
router.get('/asset/:assetId/history',   getAssetHistory);     // full chain for one asset
router.get('/room/:roomId/history',     getRoomHistory);      // full history for one room

// ── Write routes ───────────────────────────────────────────────────────────
router.post('/',
  authorize('admin', 'manager', 'staff'),
  assignAsset                           // fresh assign OR reassign (auto-detected)
);

router.put('/:assignmentId/vacate',
  authorize('admin', 'manager', 'staff'),
  vacateAsset                           // asset leaves room without going to another
);

export default router;