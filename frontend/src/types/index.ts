// ─── Auth ────────────────────────────────────────────────────────────────────

export type UserRole = 'admin' | 'manager' | 'staff' | 'viewer' | 'technical';

export interface User {
  user_id: number;
  name: string;
  email: string;
  role: UserRole;
  department_id?: number | null;
  department_name?: string | null;
  is_active?: boolean;
  created_at?: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
}

// ─── Assets ──────────────────────────────────────────────────────────────────

export interface Asset {
  asset_id: number;
  asset_code: string;
  name: string;
  category_id?: number;
  category_name?: string;
  subcategory_id?: number;
  subcategory_name?: string;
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
  created_at?: string;
  tenant_id?: string;
}

export interface Category {
  category_id: number;
  name: string;
  description?: string;
}

export interface Subcategory {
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
  uploaded_by_name?: string;
  uploaded_at?: string;
  tenant_id?: string;
}

// ─── Assignments ─────────────────────────────────────────────────────────────

export interface Assignment {
  assignment_id:     number;
  asset_id:          number;
  asset_name?:       string;
  asset_code?:       string;
  asset_status?:     string;
  category_name?:    string;
  room_or_ward:      string;
  assignment_type:   'fresh' | 'reassignment';
  assigned_on:       string;
  returned_on?:      string;
  notes?:            string;
  assigned_by?:      number;
  assigned_by_name?: string;
  location_status?:  'current' | 'past';
  days_in_room?:     number;
}

export interface AssetLocationHistory {
  asset:            Asset | null;
  history:          Assignment[];
  total_locations:  number;
  current_location: string | null;
}

export interface RoomHistory {
  room:           string;
  history:        Assignment[];
  current_assets: Assignment[];
  past_assets:    Assignment[];
}

export interface RoomSummary {
  room_id:           number;
  room_code:         string;
  room_or_ward:      string;
  department?:       string;
  floor?:            string;
  wing?:             string;
  room_type?:        string;
  total_assignments: number;
  current_assets:    number;
  last_activity:     string;
}

export interface HospitalRoom {
  room_id:     number;
  room_code:   string;
  room_name:   string;
  floor?:      string;
  wing?:       string;
  department?: string;
  room_type?:  string;
  tenant_id?:  string;
}

// ─── Maintenance ─────────────────────────────────────────────────────────────

export interface MaintenanceLog {
  log_id?: number;
  asset_id: number;
  asset_name?: string;
  asset_code?: string;
  performed_on: string;
  description?: string;
  cost?: number;
  performed_by: string;
}

export interface MaintenanceSchedule {
  schedule_id?: number;
  asset_id: number;
  asset_name?: string;
  asset_code?: string;
  maintenance_type: string;
  frequency_days: number;
  next_due_date: string;
  is_overdue?: boolean;
  department?: string;
}

// ─── Maintenance Requests ────────────────────────────────────────────────────

export type MaintenanceRequestStatus = 'pending' | 'approved' | 'rejected' | 'scheduled';
export type MaintenanceUrgency = 'low' | 'medium' | 'high' | 'critical';

export interface MaintenanceRequest {
  request_id: number;
  asset_id: number;
  asset_name?: string;
  asset_code?: string;
  department?: string;
  requested_by: number;
  requested_by_name?: string;
  description: string;
  urgency: MaintenanceUrgency;
  status: MaintenanceRequestStatus;
  approved_by?: number;
  approved_by_name?: string;
  reject_reason?: string;
  schedule_id?: number;
  created_at: string;
  updated_at: string;
}

// ─── Notifications ───────────────────────────────────────────────────────────

export type NotificationType = 'asset_missing' | 'asset_destroyed' | 'maintenance_needed' | 'maintenance_overdue' | 'request_approved' | 'request_rejected' | 'maintenance_completed';

export interface Notification {
  notification_id: number;
  type: NotificationType;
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
  created_at: string;
}

// ─── Dashboard ───────────────────────────────────────────────────────────────

export interface DashboardStats {
  stats: {
    active: string;
    under_maintenance: string;
    retired: string;
    missing?: string;
    destroyed?: string;
    total: string;
  };
  byDepartment: {
    department: string;
    count: string;
  }[];
  recentAssets: Asset[];
  overdueCount?: number;
}