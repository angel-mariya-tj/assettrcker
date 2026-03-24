import { Request } from 'express';

export type UserRole = 'admin' | 'manager' | 'staff' | 'viewer' | 'technical';

export interface JwtPayload {
  userId: number;
  email: string;
  role: UserRole;
  tenantId: string;
  departmentId: number | null;
}

export interface AuthRequest extends Request {
  user?: JwtPayload;
}

export interface Asset {
  asset_id?: number;
  asset_code: string;
  name: string;
  category_id?: number;
  subcategory_id?: number;
  department?: string;
  purchase_date?: string;
  purchase_cost?: number;
  purchase_price?: number;
  vendor?: string;
  vendor_contact?: string;
  warranty_expiry?: string;
  status: 'active' | 'under_maintenance' | 'retired' | 'missing' | 'destroyed';
  location?: string;
  image_url?: string;
  notes?: string;
  health_score?: number;
  current_value?: number;
  depreciation_model?: string;
  qr_code_url?: string;
  tenant_id?: string;
}

export interface AssetSubcategory {
  subcategory_id: number;
  category_id: number;
  name: string;
}

export interface Department {
  department_id: number;
  name: string;
  tenant_id?: string;
}

export interface AssetDocument {
  document_id?: number;
  asset_id: number;
  document_name: string;
  document_type?: string;
  file_url: string;
  uploaded_by?: number;
  uploaded_at?: string;
  tenant_id?: string;
}

export interface Assignment {
  assignment_id?: number;
  asset_id: number;
  assigned_to: string;
  assigned_on: string;
  returned_on?: string;
}

export interface MaintenanceLog {
  log_id?: number;
  asset_id: number;
  performed_on: string;
  description?: string;
  cost?: number;
  performed_by: string;
}

export interface MaintenanceSchedule {
  schedule_id?: number;
  asset_id: number;
  maintenance_type: string;
  frequency_days: number;
  next_due_date: string;
}

// ─── Notifications ───────────────────────────────────────────────────────────

export interface Notification {
  notification_id: number;
  type: 'asset_missing' | 'asset_destroyed' | 'maintenance_needed' | 'maintenance_overdue' | 'request_approved' | 'request_rejected' | 'maintenance_completed';
  title: string;
  message?: string;
  asset_id?: number;
  asset_name?: string;
  asset_code?: string;
  department?: string;
  created_by?: number;
  created_by_name?: string;
  target_role?: string;
  is_read: boolean;
  read_by?: number[];
  tenant_id?: string;
  created_at: string;
}

// ─── Maintenance Requests ────────────────────────────────────────────────────

export type MaintenanceRequestStatus = 'pending' | 'approved' | 'rejected' | 'scheduled';
export type MaintenanceUrgency = 'low' | 'medium' | 'high' | 'critical';

export interface MaintenanceRequest {
  request_id: number;
  asset_id: number;
  asset_name?: string;
  asset_code?: string;
  requested_by: number;
  requested_by_name?: string;
  description: string;
  urgency: MaintenanceUrgency;
  status: MaintenanceRequestStatus;
  approved_by?: number;
  approved_by_name?: string;
  reject_reason?: string;
  schedule_id?: number;
  tenant_id?: string;
  created_at: string;
  updated_at: string;
}