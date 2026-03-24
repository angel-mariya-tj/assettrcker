import { Response } from 'express';
import pool from '../config/db';
import { AuthRequest } from '../types';

// GET /assignments  ?asset_id=&room=
export const getAssignments = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tenantId = req.user?.tenantId || 'default';
    const { asset_id, room } = req.query;

    let query = `
      SELECT
        aa.*,
        a.name              AS asset_name,
        a.asset_code,
        a.status            AS asset_status,
        c.name              AS category_name,
        u.name              AS assigned_by_name,
        hr.room_name        AS room_or_ward,
        hr.room_code,
        hr.department       AS room_department,
        hr.room_type,
        fr.room_name        AS from_room_name,
        fr.room_code        AS from_room_code,
        CASE
          WHEN aa.released_on IS NULL THEN 'current'
          ELSE 'past'
        END AS location_status,
        CASE
          WHEN aa.released_on IS NOT NULL
            THEN (aa.released_on - aa.assigned_on)
          ELSE (CURRENT_DATE - aa.assigned_on)
        END AS days_in_room
      FROM asset_assignment aa
      JOIN  asset a               ON aa.asset_id    = a.asset_id
      JOIN  hospital_room hr      ON aa.room_id      = hr.room_id
      LEFT JOIN asset_category c  ON a.category_id  = c.category_id
      LEFT JOIN users u           ON aa.assigned_by  = u.user_id
      LEFT JOIN hospital_room fr  ON aa.from_room_id = fr.room_id
      WHERE aa.tenant_id = $1
    `;
    const params: any[] = [tenantId];
    let idx = 2;

    if (asset_id) {
      query += ` AND aa.asset_id = $${idx++}`;
      params.push(asset_id);
    }
    if (room) {
      query += ` AND (hr.room_name ILIKE $${idx} OR hr.room_code ILIKE $${idx})`;
      idx++;
      params.push(`%${room}%`);
    }

    query += ' ORDER BY aa.assigned_on DESC, aa.assignment_id DESC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// POST /assignments
export const assignAsset = async (req: AuthRequest, res: Response): Promise<void> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { asset_id, room_id, assigned_on, notes } = req.body;
    const tenantId = req.user?.tenantId || 'default';

    if (!asset_id || !room_id || !assigned_on) {
      res.status(400).json({ message: 'asset_id, room_id and assigned_on are required' });
      return;
    }

    const existing = await client.query(
      `SELECT * FROM asset_assignment
       WHERE asset_id = $1 AND released_on IS NULL
       ORDER BY assigned_on DESC LIMIT 1`,
      [asset_id]
    );

    let assignmentType = 'fresh';
    let fromRoomId: number | null = null;

    if (existing.rows.length > 0) {
      const prev = existing.rows[0];

      if (prev.room_id === Number(room_id)) {
        await client.query('ROLLBACK');
        res.status(409).json({ message: 'Asset is already assigned to this room.' });
        return;
      }

      await client.query(
        `UPDATE asset_assignment SET released_on = $1 WHERE assignment_id = $2`,
        [assigned_on, prev.assignment_id]
      );

      assignmentType = 'reassignment';
      fromRoomId = prev.room_id;
    }

    const roomResult = await client.query(
      `SELECT room_name, room_code FROM hospital_room WHERE room_id = $1`,
      [room_id]
    );
    if (roomResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ message: 'Room not found' });
      return;
    }
    const roomName = roomResult.rows[0].room_name;

    const result = await client.query(
      `INSERT INTO asset_assignment
         (asset_id, room_id, from_room_id, assignment_type, assigned_on, notes, assigned_by, tenant_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [asset_id, room_id, fromRoomId, assignmentType, assigned_on, notes || null, req.user?.userId || null, tenantId]
    );

    await client.query(
      `UPDATE asset SET location = $1 WHERE asset_id = $2`,
      [roomName, asset_id]
    );

    await client.query(
      `INSERT INTO asset_audit_log (asset_id, action, performed_by, tenant_id) VALUES ($1, $2, $3, $4)`,
      [asset_id, assignmentType === 'fresh' ? 'ASSIGNED' : 'REASSIGNED', req.user?.userId || null, tenantId]
    );

    await client.query('COMMIT');
    res.status(201).json({ ...result.rows[0], room_or_ward: roomName, assignment_type: assignmentType });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    client.release();
  }
};

// PUT /assignments/:assignmentId/vacate
export const vacateAsset = async (req: AuthRequest, res: Response): Promise<void> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { assignmentId } = req.params;
    const { released_on, notes } = req.body;

    const result = await client.query(
      `UPDATE asset_assignment
       SET
         released_on = $1,
         notes = CASE
           WHEN notes IS NULL THEN $2
           WHEN $2 IS NULL    THEN notes
           ELSE notes || ' | ' || $2
         END
       WHERE assignment_id = $3 AND released_on IS NULL
       RETURNING *`,
      [released_on || new Date().toISOString().split('T')[0], notes || null, assignmentId]
    );

    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ message: 'Active assignment not found' });
      return;
    }

    const assetId = result.rows[0].asset_id;

    await client.query(`UPDATE asset SET location = NULL WHERE asset_id = $1`, [assetId]);
    await client.query(
      `INSERT INTO asset_audit_log (asset_id, action, performed_by, tenant_id) VALUES ($1, 'VACATED', $2, $3)`,
      [assetId, req.user?.userId || null, req.user?.tenantId || 'default']
    );

    await client.query('COMMIT');
    res.json({ message: 'Asset vacated from room successfully', assignment: result.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  } finally {
    client.release();
  }
};

// GET /assignments/asset/:assetId/history
export const getAssetHistory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { assetId } = req.params;

    const historyResult = await pool.query(
      `SELECT
        aa.*,
        a.name              AS asset_name,
        a.asset_code,
        u.name              AS assigned_by_name,
        hr.room_name        AS room_or_ward,
        hr.room_code,
        hr.department       AS room_department,
        hr.floor,
        hr.wing,
        fr.room_name        AS from_room_name,
        CASE
          WHEN aa.released_on IS NULL THEN 'current'
          ELSE 'past'
        END AS location_status,
        CASE
          WHEN aa.released_on IS NOT NULL
            THEN (aa.released_on - aa.assigned_on)
          ELSE (CURRENT_DATE - aa.assigned_on)
        END AS days_in_room
      FROM asset_assignment aa
      JOIN  asset a               ON aa.asset_id    = a.asset_id
      JOIN  hospital_room hr      ON aa.room_id      = hr.room_id
      LEFT JOIN users u           ON aa.assigned_by  = u.user_id
      LEFT JOIN hospital_room fr  ON aa.from_room_id = fr.room_id
      WHERE aa.asset_id = $1
      ORDER BY aa.assigned_on ASC, aa.assignment_id ASC`,
      [assetId]
    );

    const assetResult = await pool.query(
      `SELECT a.*, c.name AS category_name, s.name AS subcategory_name
       FROM asset a
       LEFT JOIN asset_category    c ON a.category_id    = c.category_id
       LEFT JOIN asset_subcategory s ON a.subcategory_id = s.subcategory_id
       WHERE a.asset_id = $1`,
      [assetId]
    );

    const currentRow = historyResult.rows.find((r: any) => r.location_status === 'current');

    res.json({
      asset:            assetResult.rows[0] || null,
      history:          historyResult.rows,
      total_locations:  historyResult.rows.length,
      current_location: currentRow?.room_or_ward || null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /assignments/room/:roomId/history
export const getRoomHistory = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { roomId } = req.params;
    const tenantId = req.user?.tenantId || 'default';

    const roomInfo = await pool.query(
      `SELECT * FROM hospital_room WHERE room_id = $1`, [roomId]
    );
    if (roomInfo.rows.length === 0) {
      res.status(404).json({ message: 'Room not found' });
      return;
    }

    const result = await pool.query(
      `SELECT
        aa.*,
        a.name              AS asset_name,
        a.asset_code,
        a.status            AS asset_status,
        c.name              AS category_name,
        u.name              AS assigned_by_name,
        hr.room_name        AS room_or_ward,
        hr.room_code,
        CASE
          WHEN aa.released_on IS NULL THEN 'current'
          ELSE 'past'
        END AS assignment_status,
        CASE
          WHEN aa.released_on IS NOT NULL
            THEN (aa.released_on - aa.assigned_on)
          ELSE (CURRENT_DATE - aa.assigned_on)
        END AS days_in_room
      FROM asset_assignment aa
      JOIN  asset a               ON aa.asset_id   = a.asset_id
      JOIN  hospital_room hr      ON aa.room_id     = hr.room_id
      LEFT JOIN asset_category c  ON a.category_id = c.category_id
      LEFT JOIN users u           ON aa.assigned_by = u.user_id
      WHERE aa.room_id = $1 AND aa.tenant_id = $2
      ORDER BY aa.assigned_on DESC`,
      [roomId, tenantId]
    );

    res.json({
      room:           roomInfo.rows[0],
      history:        result.rows,
      current_assets: result.rows.filter((r: any) => r.assignment_status === 'current'),
      past_assets:    result.rows.filter((r: any) => r.assignment_status === 'past'),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /assignments/rooms  — summary with counts
export const getRooms = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tenantId = req.user?.tenantId || 'default';

    const result = await pool.query(
      `SELECT
        hr.room_id,
        hr.room_code,
        hr.room_name        AS room_or_ward,
        hr.department,
        hr.floor,
        hr.wing,
        hr.room_type,
        COUNT(aa.assignment_id)                                        AS total_assignments,
        COUNT(aa.assignment_id) FILTER (WHERE aa.released_on IS NULL)  AS current_assets,
        MAX(aa.assigned_on)                                            AS last_activity
       FROM hospital_room hr
       LEFT JOIN asset_assignment aa
         ON hr.room_id = aa.room_id AND aa.tenant_id = $1
       WHERE hr.tenant_id = $1 OR hr.tenant_id = 'default'
       GROUP BY hr.room_id, hr.room_code, hr.room_name, hr.department, hr.floor, hr.wing, hr.room_type
       ORDER BY hr.room_name ASC`,
      [tenantId]
    );

    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /assignments/rooms/list  — for dropdowns (asset form room selector)
export const getRoomsList = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const tenantId = req.user?.tenantId || 'default';
    const result = await pool.query(
      `SELECT
         room_id,
         room_code,
         room_name,
         room_type,
         floor,
         wing,
         department
       FROM hospital_room
       WHERE tenant_id = $1 OR tenant_id = 'default'
       ORDER BY
         department ASC,
         CASE room_type
           WHEN 'Emergency'         THEN 1
           WHEN 'ICU'               THEN 2
           WHEN 'Operation Theatre' THEN 3
           WHEN 'Imaging Room'      THEN 4
           WHEN 'Laboratory'        THEN 5
           WHEN 'Cath Lab'          THEN 6
           WHEN 'Diagnostic'        THEN 7
           WHEN 'Procedure'         THEN 8
           WHEN 'General Ward'      THEN 9
           WHEN 'Pediatric Ward'    THEN 10
           WHEN 'Therapy'           THEN 11
           WHEN 'Pharmacy'          THEN 12
           WHEN 'Nursing Station'   THEN 13
           WHEN 'Store'             THEN 14
           WHEN 'Admin'             THEN 15
           ELSE 16
         END,
         room_name ASC`,
      [tenantId]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch rooms' });
  }
};