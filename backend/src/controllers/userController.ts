import { Response } from 'express';
import bcrypt from 'bcryptjs';
import pool from '../config/db';
import { AuthRequest } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// GET /users — list users (admin=all, manager=own dept)
// ─────────────────────────────────────────────────────────────────────────────
export const getUsers = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user!;
    let query = `
      SELECT u.user_id, u.name, u.email, u.role, u.department_id, u.is_active, u.created_at,
             d.name AS department_name, c.name AS created_by_name
      FROM users u
      LEFT JOIN hospital_department d ON u.department_id = d.department_id
      LEFT JOIN users c ON u.created_by = c.user_id
      WHERE 1=1
    `;
    const params: any[] = [];
    let idx = 1;

    if (user.role === 'manager' && user.departmentId) {
      query += ` AND u.department_id = $${idx++}`;
      params.push(user.departmentId);
      query += ` AND u.role IN ('staff', 'viewer')`;
    }

    query += ' ORDER BY u.created_at DESC';
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('getUsers error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /users — create user (admin→manager/staff/viewer, manager→staff)
// ─────────────────────────────────────────────────────────────────────────────
export const createUser = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const creator = req.user!;
    const { name, email, password, role, department_id } = req.body;

    if (!name || !email || !password || !role) {
      res.status(400).json({ message: 'name, email, password and role are required' });
      return;
    }

    // Permission checks
    if (creator.role === 'manager') {
      if (role !== 'staff') {
        res.status(403).json({ message: 'Managers can only create staff accounts' });
        return;
      }
      // Staff must be in manager's department
      if (department_id && department_id !== creator.departmentId) {
        res.status(403).json({ message: 'You can only create staff in your own department' });
        return;
      }
    }

    if (creator.role === 'admin') {
      if (!['manager', 'staff', 'viewer', 'technical'].includes(role)) {
        res.status(400).json({ message: 'Invalid role. Use manager, staff, viewer, or technical' });
        return;
      }
      if (role === 'manager' && !department_id) {
        res.status(400).json({ message: 'Department is required for manager accounts' });
        return;
      }
    }

    // Check existing
    const existing = await pool.query('SELECT user_id FROM users WHERE email=$1', [email]);
    if (existing.rows.length > 0) {
      res.status(409).json({ message: 'Email already registered' });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const deptId = role === 'manager' || role === 'staff'
      ? (department_id || creator.departmentId)
      : null;

    const result = await pool.query(
      `INSERT INTO users (name, email, password, role, department_id, created_by, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, true)
       RETURNING user_id, name, email, role, department_id, is_active, created_at`,
      [name, email, hashedPassword, role, deptId, creator.userId]
    );

    // Get department name
    let department_name = null;
    if (deptId) {
      const dept = await pool.query('SELECT name FROM hospital_department WHERE department_id=$1', [deptId]);
      if (dept.rows.length > 0) department_name = dept.rows[0].name;
    }

    res.status(201).json({ ...result.rows[0], department_name });
  } catch (err) {
    console.error('createUser error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /users/:id — update user
// ─────────────────────────────────────────────────────────────────────────────
export const updateUser = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const updater = req.user!;
    const { id } = req.params;
    const { name, email, role, department_id, is_active } = req.body;

    // Manager can only update staff in their department
    if (updater.role === 'manager') {
      const target = await pool.query('SELECT role, department_id FROM users WHERE user_id=$1', [id]);
      if (target.rows.length === 0) { res.status(404).json({ message: 'User not found' }); return; }
      if (target.rows[0].role !== 'staff' || target.rows[0].department_id !== updater.departmentId) {
        res.status(403).json({ message: 'You can only update staff in your department' });
        return;
      }
    }

    const result = await pool.query(
      `UPDATE users SET
        name = COALESCE($1, name),
        email = COALESCE($2, email),
        role = COALESCE($3, role),
        department_id = COALESCE($4, department_id),
        is_active = COALESCE($5, is_active)
       WHERE user_id = $6
       RETURNING user_id, name, email, role, department_id, is_active, created_at`,
      [name, email, role, department_id, is_active, id]
    );

    if (result.rows.length === 0) { res.status(404).json({ message: 'User not found' }); return; }

    // Get department name
    const u = result.rows[0];
    let department_name = null;
    if (u.department_id) {
      const dept = await pool.query('SELECT name FROM hospital_department WHERE department_id=$1', [u.department_id]);
      if (dept.rows.length > 0) department_name = dept.rows[0].name;
    }

    res.json({ ...u, department_name });
  } catch (err) {
    console.error('updateUser error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /users/:id/deactivate — soft-disable
// ─────────────────────────────────────────────────────────────────────────────
export const deactivateUser = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `UPDATE users SET is_active = false WHERE user_id = $1 RETURNING user_id, name, email, role, is_active`,
      [id]
    );
    if (result.rows.length === 0) { res.status(404).json({ message: 'User not found' }); return; }
    res.json({ message: 'User deactivated', user: result.rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};
