import { Router } from 'express';
import {
  getAssets,
  getAssetById,
  createAsset,
  updateAsset,
  deleteAsset,
  hardDeleteAsset,
  getCategories,
  getSubcategories,
  getDepartments,
  uploadDocument,
  getDocuments,
  deleteDocument,
  getDashboardStats,
} from '../controllers/assetController';
import { authenticate, authorize } from '../middleware/auth';

const router = Router();

router.use(authenticate);

// ── Dashboard ──────────────────────────────────────────────────────────────
router.get('/dashboard',    getDashboardStats);

// ── Lookups ────────────────────────────────────────────────────────────────
router.get('/categories',    getCategories);
router.get('/subcategories', getSubcategories);
router.get('/departments',   getDepartments);

// ── Documents ─────────────────────────────────────────────────────────────
// NOTE: specific routes before /:id wildcard
router.post('/documents',              authorize('admin', 'manager', 'staff'), uploadDocument);
router.delete('/documents/:document_id', authorize('admin', 'manager'), deleteDocument);
router.get('/:asset_id/documents',     getDocuments);

// ── Assets CRUD ────────────────────────────────────────────────────────────
router.get('/',     getAssets);
router.get('/:id',  getAssetById);
router.post('/',    authorize('admin', 'manager', 'staff'), createAsset);
router.put('/:id',  authorize('admin', 'manager', 'staff'), updateAsset);
router.delete('/:id/permanent', authorize('admin'), hardDeleteAsset);   // hard delete
router.delete('/:id',           authorize('admin'), deleteAsset);       // soft delete (retire)

export default router;