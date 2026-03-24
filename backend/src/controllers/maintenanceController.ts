import { Response } from 'express';
import pool from '../config/db';
import { AuthRequest } from '../types';
import { autoNotify } from './notificationController';

// ─────────────────────────────────────────────────────────────────────────────
// GET /maintenance/schedules
// ─────────────────────────────────────────────────────────────────────────────
export const getSchedules = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tenantId = req.user?.tenantId || 'default';
    const user = req.user!;

    let query = `
      SELECT ms.*, a.name AS asset_name, a.asset_code, a.status AS asset_status, a.department,
             CASE WHEN ms.next_due_date < CURRENT_DATE THEN true ELSE false END AS is_overdue
      FROM maintenance_schedule ms
      JOIN asset a ON ms.asset_id = a.asset_id
      WHERE ms.tenant_id = $1
    `;
    const params: any[] = [tenantId];
    let idx = 2;

    // Department scoping for manager/staff
    if ((user.role === 'manager' || user.role === 'staff') && user.departmentId) {
      query += ` AND a.department = (SELECT name FROM hospital_department WHERE department_id = $${idx++})`;
      params.push(user.departmentId);
    }

    query += ' ORDER BY ms.next_due_date ASC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /maintenance/schedules  (admin/manager only)
// ─────────────────────────────────────────────────────────────────────────────
export const scheduleMainenance = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { asset_id, maintenance_type, frequency_days, next_due_date } = req.body;
    const tenantId = req.user?.tenantId || 'default';

    const result = await pool.query(
      `INSERT INTO maintenance_schedule
         (asset_id, maintenance_type, frequency_days, next_due_date, tenant_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [asset_id, maintenance_type, frequency_days, next_due_date, tenantId]
    );

    // Mark asset as under maintenance
    await pool.query(
      `UPDATE asset SET status = 'under_maintenance' WHERE asset_id = $1`,
      [asset_id]
    );

    // Get asset info for notification
    const assetInfo = await pool.query('SELECT name, asset_code, department FROM asset WHERE asset_id = $1', [asset_id]);
    const asset = assetInfo.rows[0] || {};

    await autoNotify(
      'maintenance_needed',
      `Maintenance Scheduled: ${asset.name || 'Unknown'}`,
      `${maintenance_type} scheduled for asset ${asset.asset_code}. Next due: ${next_due_date}`,
      asset_id,
      asset.department || null,
      req.user?.userId || null,
      'technical',
      tenantId
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /maintenance/schedules/:scheduleId/complete
// ─────────────────────────────────────────────────────────────────────────────
export const completeSchedule = async (req: AuthRequest, res: Response): Promise<void> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { scheduleId } = req.params;
    const { performed_on, cost, description, performed_by } = req.body;
    const tenantId = req.user?.tenantId || 'default';

    if (!performed_by) {
      res.status(400).json({ message: 'performed_by is required' });
      return;
    }

    const sched = await client.query(
      `SELECT ms.*, a.name AS asset_name
       FROM maintenance_schedule ms
       JOIN asset a ON ms.asset_id = a.asset_id
       WHERE ms.schedule_id = $1`,
      [scheduleId]
    );

    if (sched.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ message: 'Schedule not found' });
      return;
    }

    const s = sched.rows[0];
    const doneOn = performed_on || new Date().toISOString().split('T')[0];

    await client.query(
      `INSERT INTO maintenance_log
         (asset_id, performed_on, description, cost, performed_by, tenant_id)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [s.asset_id, doneOn, description || `${s.maintenance_type} (scheduled)`, cost || null, performed_by, tenantId]
    );

    const nextDueResult = await client.query(
      `SELECT ($1::date + $2::integer * INTERVAL '1 day')::date AS next_due`,
      [doneOn, s.frequency_days]
    );
    const nextDue = nextDueResult.rows[0].next_due;

    await client.query(
      `UPDATE maintenance_schedule SET next_due_date = $1 WHERE schedule_id = $2`,
      [nextDue, scheduleId]
    );

    await client.query(
      `UPDATE asset SET status = 'active' WHERE asset_id = $1`,
      [s.asset_id]
    );

    await client.query(
      `INSERT INTO asset_audit_log (asset_id, action, performed_by, tenant_id) VALUES ($1, 'MAINTENANCE_DONE', $2, $3)`,
      [s.asset_id, req.user?.userId || null, tenantId]
    );

    await client.query('COMMIT');

    res.json({
      message: 'Schedule marked as complete',
      next_due: nextDue,
      asset_id: s.asset_id,
      asset_name: s.asset_name,
      maintenance_type: s.maintenance_type,
    });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    client.release();
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /maintenance/logs
// ─────────────────────────────────────────────────────────────────────────────
export const getMaintenanceLogs = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tenantId = req.user?.tenantId || 'default';
    const user = req.user!;
    const { asset_id } = req.query;

    let query = `
      SELECT ml.*, a.name AS asset_name, a.asset_code, a.department
      FROM maintenance_log ml
      JOIN asset a ON ml.asset_id = a.asset_id
      WHERE ml.tenant_id = $1
    `;
    const params: any[] = [tenantId];
    let idx = 2;

    if (asset_id) { query += ` AND ml.asset_id = $${idx++}`; params.push(asset_id); }

    // Department scoping
    if ((user.role === 'manager' || user.role === 'staff') && user.departmentId) {
      query += ` AND a.department = (SELECT name FROM hospital_department WHERE department_id = $${idx++})`;
      params.push(user.departmentId);
    }

    query += ' ORDER BY ml.performed_on DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /maintenance/logs  (admin/manager)
// ─────────────────────────────────────────────────────────────────────────────
export const logMaintenance = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { asset_id, performed_on, description, cost, performed_by } = req.body;
    const tenantId = req.user?.tenantId || 'default';

    const result = await pool.query(
      `INSERT INTO maintenance_log
         (asset_id, performed_on, description, cost, performed_by, tenant_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [asset_id, performed_on, description, cost, performed_by, tenantId]
    );

    await pool.query(`UPDATE asset SET status = 'active' WHERE asset_id = $1`, [asset_id]);

    const assetInfo = await pool.query(
      `SELECT name AS asset_name, asset_code FROM asset WHERE asset_id = $1`,
      [asset_id]
    );

    res.status(201).json({ ...result.rows[0], ...(assetInfo.rows[0] || {}) });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ═════════════════════════════════════════════════════════════════════════════
// MAINTENANCE REQUESTS (staff → manager/admin)
// ═════════════════════════════════════════════════════════════════════════════

// ─────────────────────────────────────────────────────────────────────────────
// GET /maintenance/requests
// ─────────────────────────────────────────────────────────────────────────────
export const getMaintenanceRequests = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const tenantId = user.tenantId || 'default';
    const { status: reqStatus } = req.query;

    let query = `
      SELECT mr.*, a.name AS asset_name, a.asset_code, a.department,
             req.name AS requested_by_name, apr.name AS approved_by_name
      FROM maintenance_requests mr
      JOIN asset a ON mr.asset_id = a.asset_id
      LEFT JOIN users req ON mr.requested_by = req.user_id
      LEFT JOIN users apr ON mr.approved_by = apr.user_id
      WHERE mr.tenant_id = $1
    `;
    const params: any[] = [tenantId];
    let idx = 2;

    // Staff sees only their own requests
    if (user.role === 'staff') {
      query += ` AND mr.requested_by = $${idx++}`;
      params.push(user.userId);
    }

    // Manager sees requests for their department
    if (user.role === 'manager' && user.departmentId) {
      query += ` AND a.department = (SELECT name FROM hospital_department WHERE department_id = $${idx++})`;
      params.push(user.departmentId);
    }

    if (reqStatus) {
      query += ` AND mr.status = $${idx++}`;
      params.push(reqStatus);
    }

    query += ' ORDER BY mr.created_at DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('getMaintenanceRequests error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /maintenance/requests  (staff creates request)
// ─────────────────────────────────────────────────────────────────────────────
export const createMaintenanceRequest = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const { asset_id, description, urgency } = req.body;

    if (!asset_id || !description) {
      res.status(400).json({ message: 'asset_id and description are required' });
      return;
    }

    const result = await pool.query(
      `INSERT INTO maintenance_requests (asset_id, requested_by, description, urgency, tenant_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [asset_id, user.userId, description, urgency || 'medium', user.tenantId || 'default']
    );

    // Get asset info for notification
    const assetInfo = await pool.query('SELECT name, asset_code, department FROM asset WHERE asset_id = $1', [asset_id]);
    const asset = assetInfo.rows[0] || {};

    // Notify manager and admin
    await autoNotify(
      'maintenance_needed',
      `Maintenance Request: ${asset.name || 'Unknown'}`,
      `Staff requested ${urgency || 'medium'} priority maintenance for ${asset.asset_code}. Reason: ${description}`,
      asset_id,
      asset.department || null,
      user.userId,
      'manager',
      user.tenantId || 'default'
    );
    await autoNotify(
      'maintenance_needed',
      `Maintenance Request: ${asset.name || 'Unknown'}`,
      `Staff requested ${urgency || 'medium'} priority maintenance for ${asset.asset_code}. Reason: ${description}`,
      asset_id,
      asset.department || null,
      user.userId,
      'admin',
      user.tenantId || 'default'
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('createMaintenanceRequest error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /maintenance/requests/:requestId/approve  (admin/manager approves)
// ─────────────────────────────────────────────────────────────────────────────
export const approveMaintenanceRequest = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const { requestId } = req.params;
    const { maintenance_type, frequency_days, next_due_date } = req.body;

    // Get request
    const reqResult = await pool.query('SELECT * FROM maintenance_requests WHERE request_id = $1', [requestId]);
    if (reqResult.rows.length === 0) { res.status(404).json({ message: 'Request not found' }); return; }

    const mr = reqResult.rows[0];
    if (mr.status !== 'pending') { res.status(400).json({ message: 'Request already processed' }); return; }

    // Create schedule if maintenance details provided
    let scheduleId: number | null = null;
    if (maintenance_type && frequency_days && next_due_date) {
      const sched = await pool.query(
        `INSERT INTO maintenance_schedule (asset_id, maintenance_type, frequency_days, next_due_date, tenant_id)
         VALUES ($1, $2, $3, $4, $5) RETURNING schedule_id`,
        [mr.asset_id, maintenance_type, frequency_days, next_due_date, mr.tenant_id]
      );
      scheduleId = sched.rows[0].schedule_id;

      await pool.query(`UPDATE asset SET status = 'under_maintenance' WHERE asset_id = $1`, [mr.asset_id]);
    }

    // Update request status
    await pool.query(
      `UPDATE maintenance_requests SET status = $1, approved_by = $2, schedule_id = $3, updated_at = NOW()
       WHERE request_id = $4`,
      [scheduleId ? 'scheduled' : 'approved', user.userId, scheduleId, requestId]
    );

    // Notify the requester
    const assetInfo = await pool.query('SELECT name, asset_code FROM asset WHERE asset_id = $1', [mr.asset_id]);
    const asset = assetInfo.rows[0] || {};

    await autoNotify(
      'request_approved',
      `Request Approved: ${asset.name || 'Unknown'}`,
      `Your maintenance request for ${asset.asset_code} has been approved.`,
      mr.asset_id,
      null,
      user.userId,
      'staff',
      mr.tenant_id
    );

    res.json({ message: 'Request approved', schedule_id: scheduleId });
  } catch (err) {
    console.error('approveMaintenanceRequest error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /maintenance/requests/:requestId/reject  (admin/manager rejects)
// ─────────────────────────────────────────────────────────────────────────────
export const rejectMaintenanceRequest = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const { requestId } = req.params;
    const { reason } = req.body;

    const reqResult = await pool.query('SELECT * FROM maintenance_requests WHERE request_id = $1', [requestId]);
    if (reqResult.rows.length === 0) { res.status(404).json({ message: 'Request not found' }); return; }

    const mr = reqResult.rows[0];
    if (mr.status !== 'pending') { res.status(400).json({ message: 'Request already processed' }); return; }

    await pool.query(
      `UPDATE maintenance_requests SET status = 'rejected', approved_by = $1, reject_reason = $2, updated_at = NOW()
       WHERE request_id = $3`,
      [user.userId, reason || 'No reason provided', requestId]
    );

    // Notify the requester
    const assetInfo = await pool.query('SELECT name, asset_code FROM asset WHERE asset_id = $1', [mr.asset_id]);
    const asset = assetInfo.rows[0] || {};

    await autoNotify(
      'request_rejected',
      `Request Rejected: ${asset.name || 'Unknown'}`,
      `Your maintenance request for ${asset.asset_code} was rejected. Reason: ${reason || 'No reason provided'}`,
      mr.asset_id,
      null,
      user.userId,
      'staff',
      mr.tenant_id
    );

    res.json({ message: 'Request rejected' });
  } catch (err) {
    console.error('rejectMaintenanceRequest error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /maintenance/schedules/:scheduleId/notify-admin  (technical team alerts admin)
// ─────────────────────────────────────────────────────────────────────────────
export const notifyAdminDone = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const { scheduleId } = req.params;
    const { note } = req.body;

    const schedResult = await pool.query(
      `SELECT ms.*, a.name AS asset_name, a.asset_code 
       FROM maintenance_schedule ms 
       JOIN asset a ON ms.asset_id = a.asset_id 
       WHERE ms.schedule_id = $1`, 
      [scheduleId]
    );

    if (schedResult.rows.length === 0) { 
      res.status(404).json({ message: 'Schedule not found' }); 
      return; 
    }

    const s = schedResult.rows[0];

    await autoNotify(
      'maintenance_completed',
      `Maintenance Completed: ${s.asset_name || 'Unknown'}`,
      `Technical team marked maintenance as done for ${s.asset_code}. Note: ${note || 'None'}`,
      s.asset_id,
      null,
      user.userId,
      'admin',
      s.tenant_id
    );

    res.json({ message: 'Admin notified successfully' });
  } catch (err) {
    console.error('notifyAdminDone error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};