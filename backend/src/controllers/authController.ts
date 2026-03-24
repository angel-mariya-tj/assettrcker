import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/db';
import { AuthRequest } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// POST /auth/register  — public signup, always creates viewer
// ─────────────────────────────────────────────────────────────────────────────
export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      res.status(400).json({ message: 'Name, email and password are required' });
      return;
    }

    const existing = await pool.query('SELECT user_id FROM users WHERE email=$1', [email]);
    if (existing.rows.length > 0) {
      res.status(409).json({ message: 'Email already registered' });
      return;
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (name, email, password, role, is_active)
       VALUES ($1,$2,$3,'viewer', true)
       RETURNING user_id, name, email, role`,
      [name, email, hashedPassword]
    );

    const user = result.rows[0];
    const token = jwt.sign(
      { userId: user.user_id, email: user.email, role: user.role, tenantId: 'default', departmentId: null },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '8h' }
    );

    res.status(201).json({
      user: { user_id: user.user_id, name: user.name, email: user.email, role: user.role, department_id: null, department_name: null },
      token,
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /auth/login
// ─────────────────────────────────────────────────────────────────────────────
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ message: 'Email and password are required' });
      return;
    }

    const result = await pool.query(
      `SELECT u.*, d.name AS department_name
       FROM users u
       LEFT JOIN hospital_department d ON u.department_id = d.department_id
       WHERE u.email = $1`,
      [email]
    );
    if (result.rows.length === 0) {
      res.status(401).json({ message: 'No account found with this email.' });
      return;
    }

    const user = result.rows[0];

    if (user.is_active === false) {
      res.status(403).json({ message: 'Account is deactivated. Contact your administrator.' });
      return;
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      res.status(401).json({ message: 'Incorrect password. Please try again.' });
      return;
    }

    const token = jwt.sign(
      {
        userId: user.user_id,
        email: user.email,
        role: user.role,
        tenantId: user.tenant_id || 'default',
        departmentId: user.department_id || null,
      },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '8h' }
    );

    res.json({
      user: {
        user_id: user.user_id,
        name: user.name,
        email: user.email,
        role: user.role,
        department_id: user.department_id || null,
        department_name: user.department_name || null,
      },
      token,
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /auth/profile
// ─────────────────────────────────────────────────────────────────────────────
export const getProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as AuthRequest).user?.userId;
    const result = await pool.query(
      `SELECT u.user_id, u.name, u.email, u.role, u.department_id, u.is_active, u.created_at,
              d.name AS department_name
       FROM users u
       LEFT JOIN hospital_department d ON u.department_id = d.department_id
       WHERE u.user_id = $1`,
      [userId]
    );
    if (result.rows.length === 0) {
      res.status(404).json({ message: 'User not found' });
      return;
    }
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ message: 'Internal server error' });
  }
};