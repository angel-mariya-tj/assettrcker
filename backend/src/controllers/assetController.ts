import { Response } from 'express';
import pool from '../config/db';
import { AuthRequest } from '../types';
import { autoNotify } from './notificationController';

// Helper: get department name from user's departmentId
const getUserDeptName = async (departmentId: number | null | undefined): Promise<string | null> => {
  if (!departmentId) return null;
  const r = await pool.query('SELECT name FROM hospital_department WHERE department_id=$1', [departmentId]);
  return r.rows[0]?.name || null;
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /assets
// ─────────────────────────────────────────────────────────────────────────────
export const getAssets = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { status, category_id, search } = req.query;
    const tenantId = req.user?.tenantId || 'default';
    const user = req.user!;

    let query = `
      SELECT
        a.*,
        c.name AS category_name,
        s.name AS subcategory_name
      FROM asset a
      LEFT JOIN asset_category    c ON a.category_id    = c.category_id
      LEFT JOIN asset_subcategory s ON a.subcategory_id = s.subcategory_id
      WHERE a.tenant_id = $1
    `;
    const params: any[] = [tenantId];
    let idx = 2;

    // Department scoping for manager/staff
    if ((user.role === 'manager' || user.role === 'staff') && user.departmentId) {
      const deptName = await getUserDeptName(user.departmentId);
      if (deptName) {
        query += ` AND a.department = $${idx++}`;
        params.push(deptName);
      }
    }

    if (status)      { query += ` AND a.status = $${idx++}`;                                       params.push(status); }
    if (category_id) { query += ` AND a.category_id = $${idx++}`;                                  params.push(category_id); }
    if (search)      { query += ` AND (a.name ILIKE $${idx} OR a.asset_code ILIKE $${idx++})`;     params.push(`%${search}%`); }

    query += ' ORDER BY a.created_at DESC';
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /assets/:id
// ─────────────────────────────────────────────────────────────────────────────
export const getAssetById = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT a.*, c.name AS category_name, s.name AS subcategory_name
       FROM asset a
       LEFT JOIN asset_category    c ON a.category_id    = c.category_id
       LEFT JOIN asset_subcategory s ON a.subcategory_id = s.subcategory_id
       WHERE a.asset_id = $1`,
      [id]
    );
    if (result.rows.length === 0) { res.status(404).json({ message: 'Asset not found' }); return; }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /assets
// ─────────────────────────────────────────────────────────────────────────────
export const createAsset = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const {
      asset_code, name, category_id, subcategory_id, department,
      purchase_date, purchase_cost, purchase_price,
      vendor, vendor_contact, warranty_expiry,
      status, location, image_url, notes,
    } = req.body;
    const tenantId = user.tenantId || 'default';

    // Department enforcement for manager/staff
    if ((user.role === 'manager' || user.role === 'staff') && user.departmentId) {
      const deptName = await getUserDeptName(user.departmentId);
      if (department && department !== deptName) {
        res.status(403).json({ message: 'You can only create assets in your own department' });
        return;
      }
    }

    const result = await pool.query(
      `INSERT INTO asset (
        asset_code, name, category_id, subcategory_id, department,
        purchase_date, purchase_cost, purchase_price,
        vendor, vendor_contact, warranty_expiry,
        status, location, image_url, notes, tenant_id
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
      RETURNING *`,
      [
        asset_code, name,
        category_id || null, subcategory_id || null, department || null,
        purchase_date || null, purchase_cost || null, purchase_price || null,
        vendor || null, vendor_contact || null, warranty_expiry || null,
        status || 'active', location || null, image_url || null, notes || null,
        tenantId,
      ]
    );

    await pool.query(
      'INSERT INTO asset_audit_log (asset_id, action, performed_by, tenant_id) VALUES ($1,$2,$3,$4)',
      [result.rows[0].asset_id, 'CREATED', user.userId, tenantId]
    );

    res.status(201).json(result.rows[0]);
  } catch (err: any) {
    if (err.code === '23505') { res.status(409).json({ message: 'Asset code already exists' }); return; }
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /assets/:id
// ─────────────────────────────────────────────────────────────────────────────
export const updateAsset = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const { id } = req.params;
    const {
      name, category_id, subcategory_id, department,
      purchase_date, purchase_cost, purchase_price,
      vendor, vendor_contact, warranty_expiry,
      status, location, image_url, notes,
    } = req.body;

    // Get old asset for comparison
    const oldAsset = await pool.query('SELECT status, department, name AS asset_name, asset_code FROM asset WHERE asset_id=$1', [id]);
    if (oldAsset.rows.length === 0) { res.status(404).json({ message: 'Asset not found' }); return; }
    const old = oldAsset.rows[0];

    const result = await pool.query(
      `UPDATE asset SET
        name=$1, category_id=$2, subcategory_id=$3, department=$4,
        purchase_date=$5, purchase_cost=$6, purchase_price=$7,
        vendor=$8, vendor_contact=$9, warranty_expiry=$10,
        status=$11, location=$12, image_url=$13, notes=$14
       WHERE asset_id=$15
       RETURNING *`,
      [
        name,
        category_id || null, subcategory_id || null, department || null,
        purchase_date || null, purchase_cost || null, purchase_price || null,
        vendor || null, vendor_contact || null, warranty_expiry || null,
        status, location || null, image_url || null, notes || null,
        id,
      ]
    );

    if (result.rows.length === 0) { res.status(404).json({ message: 'Asset not found' }); return; }

    await pool.query(
      'INSERT INTO asset_audit_log (asset_id, action, performed_by, tenant_id) VALUES ($1,$2,$3,$4)',
      [id, 'UPDATED', user.userId, user.tenantId || 'default']
    );

    // Auto-notify on status change to missing or destroyed
    if (status && status !== old.status) {
      if (status === 'missing') {
        await autoNotify(
          'asset_missing',
          `Asset Missing: ${old.asset_name}`,
          `Asset ${old.asset_code} (${old.asset_name}) has been reported as missing.`,
          Number(id), old.department, user.userId, null, user.tenantId || 'default'
        );
      } else if (status === 'destroyed') {
        await autoNotify(
          'asset_destroyed',
          `Asset Destroyed: ${old.asset_name}`,
          `Asset ${old.asset_code} (${old.asset_name}) has been marked as destroyed.`,
          Number(id), old.department, user.userId, null, user.tenantId || 'default'
        );
      } else if (status === 'under_maintenance') {
        await autoNotify(
          'maintenance_needed',
          `Maintenance Needed: ${old.asset_name}`,
          `Asset ${old.asset_code} (${old.asset_name}) status changed to under maintenance.`,
          Number(id), old.department, user.userId, null, user.tenantId || 'default'
        );
      }
    }

    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /assets/:id  → soft delete (retire)
// ─────────────────────────────────────────────────────────────────────────────
export const deleteAsset = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    await pool.query(`UPDATE asset SET status='retired' WHERE asset_id=$1`, [id]);
    await pool.query(
      'INSERT INTO asset_audit_log (asset_id, action, performed_by, tenant_id) VALUES ($1,$2,$3,$4)',
      [id, 'RETIRED', req.user?.userId, req.user?.tenantId || 'default']
    );
    res.json({ message: 'Asset retired successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /assets/:id/permanent  → hard delete
// ─────────────────────────────────────────────────────────────────────────────
export const hardDeleteAsset = async (req: AuthRequest, res: Response): Promise<void> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { id } = req.params;

    const check = await client.query('SELECT asset_id, name, asset_code FROM asset WHERE asset_id = $1', [id]);
    if (check.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ message: 'Asset not found' });
      return;
    }

    const assetName = check.rows[0].name;
    const assetCode = check.rows[0].asset_code;

    await client.query('DELETE FROM asset_assignment    WHERE asset_id = $1', [id]);
    await client.query('DELETE FROM maintenance_log     WHERE asset_id = $1', [id]);
    await client.query('DELETE FROM maintenance_schedule WHERE asset_id = $1', [id]);
    await client.query('DELETE FROM maintenance_requests WHERE asset_id = $1', [id]);
    await client.query('DELETE FROM asset_document      WHERE asset_id = $1', [id]);
    await client.query('DELETE FROM notifications       WHERE asset_id = $1', [id]);
    await client.query('DELETE FROM asset_audit_log     WHERE asset_id = $1', [id]);
    await client.query('DELETE FROM asset               WHERE asset_id = $1', [id]);

    await client.query('COMMIT');

    console.log(`Asset permanently deleted: ${assetCode} - ${assetName} by user ${req.user?.userId}`);
    res.json({ message: `Asset "${assetName}" (${assetCode}) permanently deleted` });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    client.release();
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /assets/categories
// ─────────────────────────────────────────────────────────────────────────────
export const getCategories = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query('SELECT * FROM asset_category ORDER BY category_id');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /assets/subcategories
// ─────────────────────────────────────────────────────────────────────────────
export const getSubcategories = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { category_id } = req.query;
    let query = 'SELECT * FROM asset_subcategory';
    const params: any[] = [];
    if (category_id) { query += ' WHERE category_id = $1'; params.push(category_id); }
    query += ' ORDER BY name';
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /assets/departments
// ─────────────────────────────────────────────────────────────────────────────
export const getDepartments = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await pool.query('SELECT * FROM hospital_department ORDER BY name');
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /assets/documents
// ─────────────────────────────────────────────────────────────────────────────
export const uploadDocument = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { asset_id, document_name, document_type, file_url } = req.body;
    const tenantId = req.user?.tenantId || 'default';

    if (!asset_id || !document_name || !file_url) {
      res.status(400).json({ message: 'asset_id, document_name and file_url are required' });
      return;
    }

    const result = await pool.query(
      `INSERT INTO asset_document (asset_id, document_name, document_type, file_url, uploaded_by, tenant_id)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [asset_id, document_name, document_type || null, file_url, req.user?.userId, tenantId]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /assets/:asset_id/documents
// ─────────────────────────────────────────────────────────────────────────────
export const getDocuments = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { asset_id } = req.params;
    const result = await pool.query(
      `SELECT d.*, u.name AS uploaded_by_name
       FROM asset_document d
       LEFT JOIN users u ON d.uploaded_by = u.user_id
       WHERE d.asset_id = $1
       ORDER BY d.uploaded_at DESC`,
      [asset_id]
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /assets/documents/:document_id
// ─────────────────────────────────────────────────────────────────────────────
export const deleteDocument = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { document_id } = req.params;
    const result = await pool.query(
      'DELETE FROM asset_document WHERE document_id=$1 RETURNING *',
      [document_id]
    );
    if (result.rows.length === 0) { res.status(404).json({ message: 'Document not found' }); return; }
    res.json({ message: 'Document deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /assets/dashboard
// ─────────────────────────────────────────────────────────────────────────────
export const getDashboardStats = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tenantId = req.user?.tenantId || 'default';
    const user = req.user!;

    let deptClause = '';
    const deptParams: any[] = [];

    if ((user.role === 'manager' || user.role === 'staff') && user.departmentId) {
      const deptName = await getUserDeptName(user.departmentId);
      if (deptName) {
        deptClause = ` AND department = $2`;
        deptParams.push(deptName);
      }
    }

    const stats = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE status='active')            AS active,
        COUNT(*) FILTER (WHERE status='under_maintenance') AS under_maintenance,
        COUNT(*) FILTER (WHERE status='retired')           AS retired,
        COUNT(*) FILTER (WHERE status='missing')           AS missing,
        COUNT(*) FILTER (WHERE status='destroyed')         AS destroyed,
        COUNT(*)                                           AS total
      FROM asset WHERE tenant_id = $1${deptClause}
    `, [tenantId, ...deptParams]);

    const byDepartment = await pool.query(`
      SELECT COALESCE(department, 'Unassigned') AS department, COUNT(asset_id) AS count
      FROM asset WHERE tenant_id = $1${deptClause}
      GROUP BY department ORDER BY count DESC
    `, [tenantId, ...deptParams]);

    const recentAssets = await pool.query(`
      SELECT a.*, c.name AS category_name, s.name AS subcategory_name
      FROM asset a
      LEFT JOIN asset_category    c ON a.category_id    = c.category_id
      LEFT JOIN asset_subcategory s ON a.subcategory_id = s.subcategory_id
      WHERE a.tenant_id = $1${deptClause}
      ORDER BY a.created_at DESC LIMIT 5
    `, [tenantId, ...deptParams]);

    // Overdue maintenance count
    const overdueResult = await pool.query(`
      SELECT COUNT(*) AS overdue_count
      FROM maintenance_schedule ms
      JOIN asset a ON ms.asset_id = a.asset_id
      WHERE ms.tenant_id = $1 AND ms.next_due_date < CURRENT_DATE
      ${deptClause ? deptClause.replace('$2', '$2') : ''}
    `, [tenantId, ...deptParams]);

    res.json({
      stats:           stats.rows[0],
      byDepartment:    byDepartment.rows,
      recentAssets:    recentAssets.rows,
      overdueCount:    parseInt(overdueResult.rows[0]?.overdue_count || '0', 10),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};