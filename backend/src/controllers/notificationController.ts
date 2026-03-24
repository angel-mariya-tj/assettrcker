import { Response } from 'express';
import pool from '../config/db';
import { AuthRequest } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// GET /notifications
// ─────────────────────────────────────────────────────────────────────────────
export const getNotifications = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    const { type, unread_only } = req.query;

    let query = `
      SELECT n.*, a.name AS asset_name, a.asset_code, u.name AS created_by_name
      FROM notifications n
      LEFT JOIN asset a ON n.asset_id = a.asset_id
      LEFT JOIN users u ON n.created_by = u.user_id
      WHERE n.tenant_id = $1
    `;
    const params: any[] = [user.tenantId || 'default'];
    let idx = 2;

    // Role-based filtering: admin sees all, manager/staff see their department
    if (user.role === 'manager' || user.role === 'staff') {
      if (user.departmentId) {
        query += ` AND (n.department = (SELECT name FROM hospital_department WHERE department_id = $${idx++}) OR n.department IS NULL)`;
        params.push(user.departmentId);
      }
    }

    // Filter by target role
    query += ` AND (n.target_role IS NULL OR n.target_role = $${idx++})`;
    params.push(user.role);

    if (type) {
      query += ` AND n.type = $${idx++}`;
      params.push(type);
    }

    if (unread_only === 'true') {
      query += ` AND NOT ($${idx++} = ANY(COALESCE(n.read_by, '{}')))`;
      params.push(user.userId);
    }

    query += ' ORDER BY n.created_at DESC LIMIT 100';

    const result = await pool.query(query, params);

    // Mark is_read per user
    const notifications = result.rows.map((n: any) => ({
      ...n,
      is_read: (n.read_by || []).includes(user.userId),
    }));

    // Unread count
    const unreadCount = notifications.filter((n: any) => !n.is_read).length;

    res.json({ notifications, unread_count: unreadCount });
  } catch (err) {
    console.error('getNotifications error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /notifications/:id/read
// ─────────────────────────────────────────────────────────────────────────────
export const markRead = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    await pool.query(
      `UPDATE notifications
       SET read_by = array_append(COALESCE(read_by, '{}'), $1)
       WHERE notification_id = $2 AND NOT ($1 = ANY(COALESCE(read_by, '{}')))`,
      [userId, id]
    );

    res.json({ message: 'Marked as read' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /notifications/read-all
// ─────────────────────────────────────────────────────────────────────────────
export const markAllRead = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.userId;

    await pool.query(
      `UPDATE notifications
       SET read_by = array_append(COALESCE(read_by, '{}'), $1)
       WHERE NOT ($1 = ANY(COALESCE(read_by, '{}')))`,
      [userId]
    );

    res.json({ message: 'All marked as read' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /notifications — create notification (admin/manager)
// ─────────────────────────────────────────────────────────────────────────────
export const createNotification = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { type, title, message, asset_id, department, target_role } = req.body;
    const user = req.user!;

    if (!type || !title) {
      res.status(400).json({ message: 'type and title are required' });
      return;
    }

    const result = await pool.query(
      `INSERT INTO notifications (type, title, message, asset_id, department, created_by, target_role, tenant_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [type, title, message || null, asset_id || null, department || null, user.userId, target_role || null, user.tenantId || 'default']
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('createNotification error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// Helper: auto-create notification (called from controllers)
// ─────────────────────────────────────────────────────────────────────────────
export const autoNotify = async (
  type: string,
  title: string,
  message: string,
  assetId: number | null,
  department: string | null,
  createdBy: number | null,
  targetRole: string | null = null,
  tenantId: string = 'default'
): Promise<void> => {
  try {
    await pool.query(
      `INSERT INTO notifications (type, title, message, asset_id, department, created_by, target_role, tenant_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [type, title, message, assetId, department, createdBy, targetRole, tenantId]
    );
  } catch (err) {
    console.error('autoNotify error:', err);
  }
};
