import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { AuthRequest, JwtPayload } from '../types';

export const authenticate = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ message: 'No token provided' });
    return;
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret') as JwtPayload;
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ message: 'Invalid or expired token' });
  }
};

export const authorize = (...roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ message: 'Insufficient permissions' });
      return;
    }
    next();
  };
};

/**
 * Helper to build a department-scoping SQL clause.
 * Admin sees everything; manager/staff see only their department's assets.
 */
export const getDepartmentFilter = (user: JwtPayload | undefined): { clause: string; params: any[] } => {
  if (!user) return { clause: '', params: [] };
  if (user.role === 'admin' || user.role === 'viewer') {
    return { clause: '', params: [] };
  }
  if (user.departmentId) {
    return {
      clause: ` AND a.department = (SELECT name FROM hospital_department WHERE department_id = $DEPT_IDX)`,
      params: [user.departmentId],
    };
  }
  return { clause: '', params: [] };
};