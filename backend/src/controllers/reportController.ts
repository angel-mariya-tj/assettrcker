import { Response } from 'express';
import pool from '../config/db';
import { AuthRequest } from '../types';

// ─────────────────────────────────────────────────────────────────────────────
// Helper: build department WHERE clause for manager scoping
// Returns { clause: string, params: any[], nextIdx: number }
// clause uses $startIdx as the placeholder for department name
// ─────────────────────────────────────────────────────────────────────────────
const getDeptScope = async (
  req: AuthRequest,
  startIdx: number
): Promise<{ clause: string; params: any[]; nextIdx: number; deptName: string | null }> => {
  const user = req.user!;

  if ((user.role === 'manager' || user.role === 'staff') && user.departmentId) {
    const r = await pool.query(
      'SELECT name FROM hospital_department WHERE department_id = $1',
      [user.departmentId]
    );
    const deptName = r.rows[0]?.name || null;
    if (deptName) {
      return {
        clause: ` AND a.department = $${startIdx}`,
        params: [deptName],
        nextIdx: startIdx + 1,
        deptName,
      };
    }
  }

  return { clause: '', params: [], nextIdx: startIdx, deptName: null };
};

// Same helper but for tables that don't alias asset as "a"
const getDeptScopeRaw = async (
  req: AuthRequest,
  startIdx: number,
  col = 'department'
): Promise<{ clause: string; params: any[]; nextIdx: number; deptName: string | null }> => {
  const user = req.user!;

  if ((user.role === 'manager' || user.role === 'staff') && user.departmentId) {
    const r = await pool.query(
      'SELECT name FROM hospital_department WHERE department_id = $1',
      [user.departmentId]
    );
    const deptName = r.rows[0]?.name || null;
    if (deptName) {
      return {
        clause: ` AND ${col} = $${startIdx}`,
        params: [deptName],
        nextIdx: startIdx + 1,
        deptName,
      };
    }
  }

  return { clause: '', params: [], nextIdx: startIdx, deptName: null };
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /reports/registry
// ─────────────────────────────────────────────────────────────────────────────
export const registryReport = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tenantId = req.user?.tenantId || 'default';
    const { clause: deptClause, params: deptParams } = await getDeptScopeRaw(req, 2);

    // Overall counts
    const counts = await pool.query(`
      SELECT
        COUNT(*)                                             AS total,
        COUNT(*) FILTER (WHERE status = 'active')            AS active,
        COUNT(*) FILTER (WHERE status = 'under_maintenance') AS under_maintenance,
        COUNT(*) FILTER (WHERE status = 'retired')           AS retired
      FROM asset WHERE tenant_id = $1${deptClause}
    `, [tenantId, ...deptParams]);

    // By category
    const byCategory = await pool.query(`
      SELECT
        COALESCE(c.name, 'Uncategorized') AS category,
        COUNT(a.asset_id)                 AS count
      FROM asset a
      LEFT JOIN asset_category c ON a.category_id = c.category_id
      WHERE a.tenant_id = $1${deptClause}
      GROUP BY c.name
      ORDER BY count DESC
    `, [tenantId, ...deptParams]);

    // By department — for manager show only their dept, for admin show all
    const byDepartment = await pool.query(`
      SELECT
        COALESCE(department, 'Unassigned') AS department,
        COUNT(asset_id)                    AS count
      FROM asset
      WHERE tenant_id = $1${deptClause}
      GROUP BY department
      ORDER BY count DESC
    `, [tenantId, ...deptParams]);

    // By status
    const byStatus = await pool.query(`
      SELECT status, COUNT(*) AS count
      FROM asset
      WHERE tenant_id = $1${deptClause}
      GROUP BY status
    `, [tenantId, ...deptParams]);

    // Recently added (last 10)
    const recentAdditions = await pool.query(`
      SELECT
        a.asset_id, a.asset_code, a.name,
        COALESCE(c.name, 'Uncategorized') AS category_name,
        COALESCE(a.department, '—')        AS department,
        a.status, a.created_at
      FROM asset a
      LEFT JOIN asset_category c ON a.category_id = c.category_id
      WHERE a.tenant_id = $1${deptClause}
      ORDER BY a.created_at DESC
      LIMIT 10
    `, [tenantId, ...deptParams]);

    // Warranty expiring within 90 days
    const warrantyExpiring = await pool.query(`
      SELECT
        asset_id, asset_code, name,
        warranty_expiry,
        COALESCE(department, '—') AS department
      FROM asset
      WHERE tenant_id = $1
        AND warranty_expiry IS NOT NULL
        AND warranty_expiry BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '90 days'
        AND status != 'retired'
        ${deptClause.replace('$2', '$2')}
      ORDER BY warranty_expiry ASC
    `, [tenantId, ...deptParams]);

    res.json({
      ...counts.rows[0],
      by_category:       byCategory.rows,
      by_department:     byDepartment.rows,
      by_status:         byStatus.rows,
      recent_additions:  recentAdditions.rows,
      warranty_expiring: warrantyExpiring.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /reports/assignments
// ─────────────────────────────────────────────────────────────────────────────
export const assignmentReport = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tenantId = req.user?.tenantId || 'default';
    const { clause: deptClause, params: deptParams, deptName } = await getDeptScope(req, 2);

    // Totals — scoped by department via asset join
    const totals = await pool.query(`
      SELECT
        COUNT(aa.assignment_id)                                                    AS total_assignments,
        COUNT(aa.assignment_id) FILTER (WHERE aa.released_on IS NULL)              AS active_assignments,
        COUNT(aa.assignment_id) FILTER (WHERE aa.assignment_type = 'reassignment') AS total_reassignments
      FROM asset_assignment aa
      JOIN asset a ON aa.asset_id = a.asset_id
      WHERE aa.tenant_id = $1${deptClause}
    `, [tenantId, ...deptParams]);

    // Most assigned assets (top 10) — scoped
    const mostAssigned = await pool.query(`
      SELECT
        a.asset_id, a.asset_code, a.name,
        COUNT(aa.assignment_id)                                   AS total_assignments,
        MAX(hr.room_name) FILTER (WHERE aa.released_on IS NULL)   AS current_room
      FROM asset a
      LEFT JOIN asset_assignment aa ON a.asset_id = aa.asset_id AND aa.tenant_id = $1
      LEFT JOIN hospital_room hr    ON aa.room_id  = hr.room_id
      WHERE a.tenant_id = $1${deptClause}
      GROUP BY a.asset_id, a.asset_code, a.name
      HAVING COUNT(aa.assignment_id) > 0
      ORDER BY total_assignments DESC
      LIMIT 10
    `, [tenantId, ...deptParams]);

    // Most active rooms — scoped via asset department
    const mostActiveRooms = await pool.query(`
      SELECT
        hr.room_name                                                               AS room_or_ward,
        COUNT(aa.assignment_id)                                                    AS total_assignments,
        COUNT(aa.assignment_id) FILTER (WHERE aa.released_on IS NULL)              AS current_assets
      FROM hospital_room hr
      JOIN asset_assignment aa ON hr.room_id = aa.room_id AND aa.tenant_id = $1
      JOIN asset a ON aa.asset_id = a.asset_id
      WHERE 1=1${deptClause}
      GROUP BY hr.room_id, hr.room_name
      HAVING COUNT(aa.assignment_id) > 0
      ORDER BY total_assignments DESC
      LIMIT 10
    `, [tenantId, ...deptParams]);

    // Assignment timeline — last 6 months, scoped
    const timeline = await pool.query(`
      SELECT
        TO_CHAR(DATE_TRUNC('month', aa.assigned_on), 'Mon YY') AS month,
        COUNT(*) FILTER (WHERE aa.assignment_type = 'fresh')        AS fresh,
        COUNT(*) FILTER (WHERE aa.assignment_type = 'reassignment') AS reassignment
      FROM asset_assignment aa
      JOIN asset a ON aa.asset_id = a.asset_id
      WHERE aa.tenant_id = $1
        AND aa.assigned_on >= CURRENT_DATE - INTERVAL '6 months'
        ${deptClause}
      GROUP BY DATE_TRUNC('month', aa.assigned_on)
      ORDER BY DATE_TRUNC('month', aa.assigned_on) ASC
    `, [tenantId, ...deptParams]);

    // Currently unassigned active assets — scoped
    const unassigned = await pool.query(`
      SELECT
        a.asset_id, a.asset_code, a.name,
        COALESCE(c.name, 'Uncategorized') AS category_name,
        COALESCE(a.department, '—')        AS department,
        a.status
      FROM asset a
      LEFT JOIN asset_category c ON a.category_id = c.category_id
      WHERE a.tenant_id = $1
        AND a.status = 'active'
        AND a.asset_id NOT IN (
          SELECT asset_id FROM asset_assignment
          WHERE released_on IS NULL AND tenant_id = $1
        )
        ${deptClause}
      ORDER BY a.name ASC
    `, [tenantId, ...deptParams]);

    res.json({
      ...totals.rows[0],
      most_assigned_assets:  mostAssigned.rows,
      most_active_rooms:     mostActiveRooms.rows,
      assignment_timeline:   timeline.rows,
      currently_unassigned:  unassigned.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /reports/maintenance
// ─────────────────────────────────────────────────────────────────────────────
export const maintenanceReport = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tenantId = req.user?.tenantId || 'default';
    const { clause: deptClause, params: deptParams } = await getDeptScope(req, 2);

    // Totals — scoped via asset join
    const totals = await pool.query(`
      SELECT
        COUNT(ml.log_id)               AS total_logs,
        COALESCE(SUM(ml.cost), 0)      AS total_cost,
        COALESCE(AVG(ml.cost), 0)      AS avg_cost
      FROM maintenance_log ml
      JOIN asset a ON ml.asset_id = a.asset_id
      WHERE ml.tenant_id = $1${deptClause}
    `, [tenantId, ...deptParams]);

    // Overdue schedule count — scoped
    const overdueCount = await pool.query(`
      SELECT COUNT(*) AS overdue_schedules
      FROM maintenance_schedule ms
      JOIN asset a ON ms.asset_id = a.asset_id
      WHERE ms.tenant_id = $1
        AND ms.next_due_date < CURRENT_DATE
        ${deptClause}
    `, [tenantId, ...deptParams]);

    // Cost by month (last 6 months) — scoped
    const costByMonth = await pool.query(`
      SELECT
        TO_CHAR(DATE_TRUNC('month', ml.performed_on), 'Mon YY') AS month,
        COALESCE(SUM(ml.cost), 0)                               AS cost
      FROM maintenance_log ml
      JOIN asset a ON ml.asset_id = a.asset_id
      WHERE ml.tenant_id = $1
        AND ml.performed_on >= CURRENT_DATE - INTERVAL '6 months'
        ${deptClause}
      GROUP BY DATE_TRUNC('month', ml.performed_on)
      ORDER BY DATE_TRUNC('month', ml.performed_on) ASC
    `, [tenantId, ...deptParams]);

    // Cost by category — scoped
    const costByCategory = await pool.query(`
      SELECT
        COALESCE(c.name, 'Uncategorized') AS category,
        COALESCE(SUM(ml.cost), 0)         AS total_cost,
        COUNT(ml.log_id)                  AS count
      FROM maintenance_log ml
      JOIN  asset a          ON ml.asset_id   = a.asset_id
      LEFT JOIN asset_category c ON a.category_id = c.category_id
      WHERE ml.tenant_id = $1${deptClause}
      GROUP BY c.name
      ORDER BY total_cost DESC
    `, [tenantId, ...deptParams]);

    // Top maintained assets — scoped
    const topMaintained = await pool.query(`
      SELECT
        a.asset_id, a.asset_code, a.name,
        COUNT(ml.log_id)          AS maintenance_count,
        COALESCE(SUM(ml.cost), 0) AS total_cost
      FROM asset a
      JOIN maintenance_log ml ON a.asset_id = ml.asset_id AND ml.tenant_id = $1
      WHERE a.tenant_id = $1${deptClause}
      GROUP BY a.asset_id, a.asset_code, a.name
      ORDER BY maintenance_count DESC
      LIMIT 10
    `, [tenantId, ...deptParams]);

    // Overdue schedule list — scoped
    const overdueList = await pool.query(`
      SELECT
        ms.schedule_id,
        a.name        AS asset_name,
        a.asset_code,
        ms.maintenance_type,
        ms.next_due_date,
        (CURRENT_DATE - ms.next_due_date) AS days_overdue
      FROM maintenance_schedule ms
      JOIN asset a ON ms.asset_id = a.asset_id
      WHERE ms.tenant_id = $1
        AND ms.next_due_date < CURRENT_DATE
        ${deptClause}
      ORDER BY days_overdue DESC
    `, [tenantId, ...deptParams]);

    // Recent logs (last 10) — scoped
    const recentLogs = await pool.query(`
      SELECT
        ml.log_id,
        a.name        AS asset_name,
        a.asset_code,
        ml.performed_on,
        ml.description,
        ml.cost,
        ml.performed_by
      FROM maintenance_log ml
      JOIN asset a ON ml.asset_id = a.asset_id
      WHERE ml.tenant_id = $1${deptClause}
      ORDER BY ml.performed_on DESC
      LIMIT 10
    `, [tenantId, ...deptParams]);

    res.json({
      ...totals.rows[0],
      overdue_schedules:     Number(overdueCount.rows[0].overdue_schedules),
      cost_by_month:         costByMonth.rows,
      cost_by_category:      costByCategory.rows,
      top_maintained_assets: topMaintained.rows,
      overdue_list:          overdueList.rows,
      recent_logs:           recentLogs.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /reports/audit-log
// ─────────────────────────────────────────────────────────────────────────────
export const auditLog = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { asset_id } = req.query;
    let query = `
      SELECT al.*, u.name AS user_name, a.name AS asset_name
      FROM asset_audit_log al
      LEFT JOIN users u ON al.performed_by = u.user_id
      LEFT JOIN asset a ON al.asset_id     = a.asset_id
    `;
    const params: any[] = [];
    if (asset_id) { query += ` WHERE al.asset_id = $1`; params.push(asset_id); }
    query += ' ORDER BY al.performed_at DESC LIMIT 100';
    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /reports/executive  — powers the main Dashboard page
// ─────────────────────────────────────────────────────────────────────────────
export const executiveDashboard = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tenantId = req.user?.tenantId || 'default';
    const user = req.user!;

    // Resolve department name for scoping
    let deptName: string | null = null;
    if ((user.role === 'manager' || user.role === 'staff') && user.departmentId) {
      const r = await pool.query(
        'SELECT name FROM hospital_department WHERE department_id = $1',
        [user.departmentId]
      );
      deptName = r.rows[0]?.name || null;
    }

    // Build scoped param lists
    // Base params: [$1 = tenantId]
    // Dept params: [$2 = deptName] (appended when deptName exists)
    const deptClause = deptName ? ` AND a.department = $2` : '';
    const deptClauseRaw = deptName ? ` AND department = $2` : '';
    const baseParams = deptName ? [tenantId, deptName] : [tenantId];

    const [
      counts,
      byCategory,
      byDept,
      byStatus,
      recentAssets,
      warrantyExp,
      asnCounts,
      overdueCount,
      overdueList,
      mntCounts,
      costMonths,
      costByDept,
    ] = await Promise.all([

      // Asset counts — scoped
      pool.query(`
        SELECT
          COUNT(*)                                             AS total_assets,
          COUNT(*) FILTER (WHERE status = 'active')            AS active_assets,
          COUNT(*) FILTER (WHERE status = 'under_maintenance') AS under_maintenance,
          COUNT(*) FILTER (WHERE status = 'retired')           AS retired_assets
        FROM asset a
        WHERE a.tenant_id = $1${deptClause}
      `, baseParams),

      // By category — scoped
      pool.query(`
        SELECT COALESCE(c.name, 'Uncategorized') AS category, COUNT(a.asset_id) AS count
        FROM asset a
        LEFT JOIN asset_category c ON a.category_id = c.category_id
        WHERE a.tenant_id = $1${deptClause}
        GROUP BY c.name
        ORDER BY count DESC LIMIT 8
      `, baseParams),

      // By department — scoped (manager sees only their dept)
      pool.query(`
        SELECT COALESCE(a.department, 'Unassigned') AS department, COUNT(*) AS count
        FROM asset a
        WHERE a.tenant_id = $1${deptClause}
        GROUP BY a.department
        ORDER BY count DESC LIMIT 8
      `, baseParams),

      // By status — scoped
      pool.query(`
        SELECT a.status, COUNT(*) AS count
        FROM asset a
        WHERE a.tenant_id = $1${deptClause}
        GROUP BY a.status
      `, baseParams),

      // Recent assets — scoped
      pool.query(`
        SELECT
          a.asset_id, a.asset_code, a.name,
          COALESCE(c.name, '') AS category_name,
          COALESCE(a.department, '') AS department,
          a.status, a.created_at,
          COALESCE(a.location, '') AS location
        FROM asset a
        LEFT JOIN asset_category c ON a.category_id = c.category_id
        WHERE a.tenant_id = $1${deptClause}
        ORDER BY a.created_at DESC LIMIT 5
      `, baseParams),

      // Warranty expiring — scoped
      pool.query(`
        SELECT a.asset_code, a.name, a.warranty_expiry
        FROM asset a
        WHERE a.tenant_id = $1
          AND a.warranty_expiry BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '90 days'
          AND a.status != 'retired'
          ${deptClause}
        ORDER BY a.warranty_expiry ASC
      `, baseParams),

      // Assignment counts — scoped via asset join
      pool.query(`
        SELECT
          COUNT(aa.assignment_id)                                       AS total_assignments,
          COUNT(aa.assignment_id) FILTER (WHERE aa.released_on IS NULL) AS active_assignments,
          (
            SELECT COUNT(*)
            FROM asset a2
            WHERE a2.tenant_id = $1
              AND a2.status = 'active'
              ${deptClause.replace('a.department', 'a2.department')}
              AND a2.asset_id NOT IN (
                SELECT asset_id FROM asset_assignment
                WHERE released_on IS NULL AND tenant_id = $1
              )
          ) AS unassigned_assets
        FROM asset_assignment aa
        JOIN asset a ON aa.asset_id = a.asset_id
        WHERE aa.tenant_id = $1${deptClause}
      `, baseParams),

      // Overdue count — scoped
      pool.query(`
        SELECT COUNT(*) AS overdue_schedules
        FROM maintenance_schedule ms
        JOIN asset a ON ms.asset_id = a.asset_id
        WHERE ms.tenant_id = $1
          AND ms.next_due_date < CURRENT_DATE
          ${deptClause}
      `, baseParams),

      // Overdue list — scoped
      pool.query(`
        SELECT
          ms.schedule_id,
          a.name        AS asset_name,
          a.asset_code,
          ms.maintenance_type,
          ms.next_due_date,
          (CURRENT_DATE - ms.next_due_date) AS days_overdue
        FROM maintenance_schedule ms
        JOIN asset a ON ms.asset_id = a.asset_id
        WHERE ms.tenant_id = $1
          AND ms.next_due_date < CURRENT_DATE
          ${deptClause}
        ORDER BY days_overdue DESC LIMIT 5
      `, baseParams),

      // Maintenance totals — scoped
      pool.query(`
        SELECT
          COUNT(ml.log_id)              AS total_maintenance_logs,
          COALESCE(SUM(ml.cost), 0)     AS total_maintenance_cost
        FROM maintenance_log ml
        JOIN asset a ON ml.asset_id = a.asset_id
        WHERE ml.tenant_id = $1${deptClause}
      `, baseParams),

      // Cost by month — scoped
      pool.query(`
        SELECT
          TO_CHAR(DATE_TRUNC('month', ml.performed_on), 'Mon YY') AS month,
          COALESCE(SUM(ml.cost), 0)                               AS cost
        FROM maintenance_log ml
        JOIN asset a ON ml.asset_id = a.asset_id
        WHERE ml.tenant_id = $1
          AND ml.performed_on >= CURRENT_DATE - INTERVAL '6 months'
          ${deptClause}
        GROUP BY DATE_TRUNC('month', ml.performed_on)
        ORDER BY DATE_TRUNC('month', ml.performed_on) ASC
      `, baseParams),

      // Cost by department — always all depts for admin, or single dept for manager
      pool.query(`
        SELECT
          COALESCE(a.department, 'Unassigned') AS department,
          COALESCE(SUM(ml.cost), 0)            AS total_cost,
          COUNT(ml.log_id)                     AS log_count
        FROM maintenance_log ml
        JOIN asset a ON ml.asset_id = a.asset_id
        WHERE ml.tenant_id = $1${deptClause}
        GROUP BY a.department
        ORDER BY total_cost DESC
        LIMIT 10
      `, baseParams),
    ]);

    res.json({
      ...counts.rows[0],
      ...asnCounts.rows[0],
      ...overdueCount.rows[0],
      ...mntCounts.rows[0],
      by_category:        byCategory.rows,
      by_department:      byDept.rows,
      by_status:          byStatus.rows,
      recent_assets:      recentAssets.rows,
      warranty_expiring:  warrantyExp.rows,
      overdue_list:       overdueList.rows,
      cost_by_month:      costMonths.rows,
      cost_by_department: costByDept.rows,
      recent_assignments: [],
      scoped_department:  deptName || null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};