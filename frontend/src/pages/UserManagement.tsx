import { useState, useEffect } from 'react';
import { Users, Plus, Eye, EyeOff, UserCheck, UserX, Edit2, X } from 'lucide-react';
import api from '../api/axios';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

interface UserItem {
  user_id: number; name: string; email: string; role: string;
  department_id: number | null; department_name: string | null;
  is_active: boolean; created_at: string; created_by_name?: string;
}
interface Department { department_id: number; name: string; }

// Corporate role colors — navy/blue tones
const ROLE_COLORS: Record<string, { bg: string; color: string; border: string }> = {
  admin:   { bg: '#EBF5FB', color: '#0D2B55', border: '#D6E8F7' },
  manager: { bg: '#E8F4FD', color: '#1A4F8A', border: '#ADD8F0' },
  staff:   { bg: '#F0F9FF', color: '#1A73B5', border: '#BAE0F7' },
  viewer:  { bg: '#F8FAFC', color: '#475569', border: '#E2E8F0' },
  technical: { bg: '#F5F3FF', color: '#5B21B6', border: '#DDD6FE' },
};

const COLS = '2fr 2.5fr 100px 1.5fr 100px 90px';

export default function UserManagement() {
  const { user } = useAuth();
  const [users, setUsers] = useState<UserItem[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editUser, setEditUser] = useState<UserItem | null>(null);
  const [showPass, setShowPass] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'staff', department_id: '' });

  const isAdmin = user?.role === 'admin';

  const fetchData = async () => {
    setLoading(true);
    try {
      const [usersRes, deptsRes] = await Promise.all([api.get<UserItem[]>('/users'), api.get<Department[]>('/assets/departments')]);
      setUsers(usersRes.data); setDepartments(deptsRes.data);
    } catch { toast.error('Failed to load data'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  const openCreate = () => {
    setEditUser(null);
    setForm({ name: '', email: '', password: '', role: isAdmin ? 'manager' : 'staff', department_id: isAdmin ? '' : String(user?.department_id || '') });
    setShowPass(false); setShowModal(true);
  };

  const openEdit = (u: UserItem) => {
    setEditUser(u);
    setForm({ name: u.name, email: u.email, password: '', role: u.role, department_id: String(u.department_id || '') });
    setShowPass(false); setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editUser) {
        const payload: any = { name: form.name, email: form.email };
        if (isAdmin) { payload.role = form.role; payload.department_id = form.department_id ? Number(form.department_id) : null; }
        await api.put(`/users/${editUser.user_id}`, payload);
        toast.success('User updated');
      } else {
        await api.post('/users', { ...form, department_id: form.department_id ? Number(form.department_id) : null });
        toast.success('User created');
      }
      setShowModal(false); fetchData();
    } catch (err: any) { toast.error(err.response?.data?.message || 'Operation failed'); }
  };

  const toggleActive = async (u: UserItem) => {
    try {
      if (u.is_active) { await api.put(`/users/${u.user_id}/deactivate`); toast.success('User deactivated'); }
      else { await api.put(`/users/${u.user_id}`, { is_active: true }); toast.success('User reactivated'); }
      fetchData();
    } catch (err: any) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const availableRoles = isAdmin ? ['manager', 'staff', 'viewer', 'technical'] : ['staff'];

  return (
    <div style={{ fontFamily: "'IBM Plex Sans', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600;700&family=IBM+Plex+Serif:ital,wght@0,500;0,600;1,500;1,600&display=swap');
        .um-input {
          width: 100%; padding: 10px 14px; border: 1.5px solid #D6E8F7;
          border-radius: 8px; font-size: 13px; font-family: inherit;
          transition: all 0.2s; background: #fff; box-sizing: border-box; color: #0D2B55;
        }
        .um-input:focus { border-color: #1A73B5; box-shadow: 0 0 0 3px rgba(26,115,181,0.12); outline: none; }
        .um-select {
          width: 100%; padding: 10px 14px; border: 1.5px solid #D6E8F7;
          border-radius: 8px; font-size: 13px; font-family: inherit;
          background: #fff; cursor: pointer; box-sizing: border-box; color: #0D2B55;
        }
        .um-select:focus { border-color: #1A73B5; outline: none; }
        .um-row:hover { background: #F4F9FD; }
        .um-btn-primary {
          padding: 10px 20px; background: linear-gradient(135deg, #0D2B55, #1A73B5);
          color: #fff; border: none; border-radius: 50px; font-size: 13px;
          font-weight: 600; cursor: pointer; transition: all 0.2s; font-family: inherit;
        }
        .um-btn-primary:hover { opacity: 0.9; transform: translateY(-1px); }
        .um-action-btn {
          width: 30px; height: 30px; border-radius: 6px; border: 1px solid #D6E8F7;
          background: #fff; cursor: pointer; display: flex; align-items: center;
          justify-content: center; transition: all 0.2s; color: #6b7280; flex-shrink: 0;
        }
        .um-action-btn:hover { background: #EBF5FB; border-color: #ADD8F0; }
      `}</style>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 27, fontWeight: 600, color: '#0D2B55', margin: '0 0 4px', fontFamily: "'IBM Plex Serif', serif", fontStyle: 'italic' }}>User Management</h1>
          <p style={{ fontSize: 14, color: '#5B9BD5', margin: 0 }}>
            {isAdmin ? 'Manage all users across departments' : `Manage staff in ${user?.department_name || 'your department'}`}
          </p>
        </div>
        <button onClick={openCreate} className="um-btn-primary" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Plus size={16}/> Create {isAdmin ? 'User' : 'Staff'}
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 28 }}>
        {(['admin', 'manager', 'staff', 'viewer', 'technical'] as const).map(role => {
          const count = users.filter(u => u.role === role).length;
          const rc = ROLE_COLORS[role];
          return (
            <div key={role} style={{ background: '#fff', borderRadius: 12, padding: '16px 20px', border: `1px solid ${rc.border}` }}>
              <p style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: rc.color, margin: '0 0 6px', letterSpacing: '0.6px' }}>{role}s</p>
              <p style={{ fontSize: 28, fontWeight: 700, color: '#0D2B55', margin: 0, fontFamily: "'IBM Plex Serif', serif" }}>{count}</p>
            </div>
          );
        })}
      </div>

      {/* Table */}
      <div style={{ background: '#fff', borderRadius: 12, border: '1px solid #D6E8F7', overflow: 'hidden', boxShadow: '0 1px 8px rgba(13,43,85,0.07)' }}>
        <div style={{ display: 'grid', gridTemplateColumns: COLS, gap: 8, padding: '11px 20px', background: '#F4F9FD', borderBottom: '2px solid #D6E8F7' }}>
          {['Name', 'Email', 'Role', 'Department', 'Status', 'Actions'].map(h => (
            <span key={h} style={{ fontSize: 11, fontWeight: 700, color: '#1A4F8A', textTransform: 'uppercase', letterSpacing: '0.6px' }}>{h}</span>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#9CA3AF' }}>Loading...</div>
        ) : users.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Users size={40} color="#D1D5DB" style={{ margin: '0 auto 12px', display: 'block' }}/>
            <p style={{ color: '#9CA3AF', margin: 0 }}>No users found</p>
          </div>
        ) : users.map(u => {
          const rc = ROLE_COLORS[u.role] || ROLE_COLORS.viewer;
          const isSelf = u.user_id === user?.user_id;
          const isAdminRow = u.role === 'admin';
          return (
            <div key={u.user_id} className="um-row" style={{ display: 'grid', gridTemplateColumns: COLS, gap: 8, alignItems: 'center', padding: '13px 20px', borderBottom: '1px solid #EBF5FB', transition: 'background 0.15s' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <div style={{ width: 32, height: 32, borderRadius: '50%', flexShrink: 0, background: 'linear-gradient(135deg, #0D2B55, #1A73B5)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: '#ADD8F0' }}>
                  {u.name?.[0]?.toUpperCase() || '?'}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#0D2B55', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.name}</div>
                  {isSelf && <span style={{ fontSize: 10, fontWeight: 700, background: '#EBF5FB', color: '#1A4F8A', padding: '1px 6px', borderRadius: 4, border: '1px solid #D6E8F7' }}>you</span>}
                </div>
              </div>
              <span style={{ fontSize: 13, color: '#6b7280', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.email}</span>
              <div>
                <span style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', background: rc.bg, color: rc.color, border: `1px solid ${rc.border}`, padding: '3px 8px', borderRadius: 5, display: 'inline-block', whiteSpace: 'nowrap' }}>{u.role}</span>
              </div>
              <span style={{ fontSize: 13, color: '#6b7280', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.department_name || '—'}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <div style={{ width: 6, height: 6, borderRadius: '50%', flexShrink: 0, background: u.is_active ? '#1A73B5' : '#C0392B' }}/>
                <span style={{ fontSize: 12, fontWeight: 600, color: u.is_active ? '#1A73B5' : '#C0392B', whiteSpace: 'nowrap' }}>{u.is_active ? 'Active' : 'Inactive'}</span>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {!isAdminRow && (
                  <>
                    <button className="um-action-btn" onClick={() => openEdit(u)} title="Edit user"><Edit2 size={13}/></button>
                    <button className="um-action-btn" onClick={() => toggleActive(u)} title={u.is_active ? 'Deactivate' : 'Reactivate'} style={{ color: u.is_active ? '#C0392B' : '#1A73B5' }}>
                      {u.is_active ? <UserX size={13}/> : <UserCheck size={13}/>}
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(13,43,85,0.50)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, backdropFilter: 'blur(3px)' }} onClick={() => setShowModal(false)}>
          <div onClick={e => e.stopPropagation()} style={{ background: '#fff', borderRadius: 16, padding: '32px 28px', width: '100%', maxWidth: 440, boxShadow: '0 24px 60px rgba(13,43,85,0.22)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <h2 style={{ fontSize: 20, fontWeight: 600, color: '#0D2B55', margin: 0, fontFamily: "'IBM Plex Serif', serif", fontStyle: 'italic' }}>{editUser ? 'Edit User' : 'Create User'}</h2>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', display: 'flex' }}><X size={20}/></button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div><label style={{ fontSize: 12, fontWeight: 700, color: '#1A4F8A', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.4px' }}>Full Name</label><input className="um-input" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required placeholder="John Smith"/></div>
              <div><label style={{ fontSize: 12, fontWeight: 700, color: '#1A4F8A', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.4px' }}>Email</label><input className="um-input" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required placeholder="john@hospital.com"/></div>
              {!editUser && (
                <div>
                  <label style={{ fontSize: 12, fontWeight: 700, color: '#1A4F8A', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.4px' }}>Password</label>
                  <div style={{ position: 'relative' }}>
                    <input className="um-input" type={showPass ? 'text' : 'password'} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required placeholder="Min. 6 characters" style={{ paddingRight: 42 }}/>
                    <button type="button" onClick={() => setShowPass(!showPass)} style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#9CA3AF', display: 'flex' }}>
                      {showPass ? <EyeOff size={16}/> : <Eye size={16}/>}
                    </button>
                  </div>
                </div>
              )}
              {isAdmin && (
                <div><label style={{ fontSize: 12, fontWeight: 700, color: '#1A4F8A', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.4px' }}>Role</label>
                <select className="um-select" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                  {availableRoles.map(r => <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>)}
                </select></div>
              )}
              {(form.role === 'manager' || form.role === 'staff') && (
                <div><label style={{ fontSize: 12, fontWeight: 700, color: '#1A4F8A', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.4px' }}>Department</label>
                <select className="um-select" value={form.department_id} onChange={e => setForm({ ...form, department_id: e.target.value })} required disabled={!isAdmin}>
                  <option value="">Select department...</option>
                  {departments.map(d => <option key={d.department_id} value={d.department_id}>{d.name}</option>)}
                </select></div>
              )}
              <div style={{ display: 'flex', gap: 10, marginTop: 8 }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ flex: 1, padding: '11px', background: '#fff', border: '1.5px solid #D6E8F7', borderRadius: 8, cursor: 'pointer', fontSize: 13, color: '#374151', fontFamily: 'inherit', fontWeight: 500 }}>Cancel</button>
                <button type="submit" className="um-btn-primary" style={{ flex: 2 }}>{editUser ? 'Save Changes' : 'Create User'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}