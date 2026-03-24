import { useState, useEffect } from 'react';
import { Bell, AlertTriangle, Trash2, Wrench, CheckCircle, XCircle, Eye, RefreshCw, Calendar, X } from 'lucide-react';
import api from '../api/axios';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

interface NotificationItem {
  notification_id: number; type: string; title: string; message?: string;
  asset_id?: number; asset_name?: string; asset_code?: string; department?: string;
  created_by_name?: string; is_read: boolean; created_at: string;
}

const TAB_CONFIG = [
  { key: 'all',             label: 'All',             icon: Bell,          types: null },
  { key: 'asset_missing',   label: 'Asset Missing',   icon: AlertTriangle, types: ['asset_missing'] },
  { key: 'asset_destroyed', label: 'Asset Destroyed', icon: Trash2,        types: ['asset_destroyed'] },
  { key: 'maintenance',     label: 'Maintenance',     icon: Wrench,        types: ['maintenance_needed', 'maintenance_overdue', 'maintenance_completed'] },
  { key: 'requests',        label: 'Requests',        icon: CheckCircle,   types: ['request_approved', 'request_rejected'] },
];

const inputStyle: React.CSSProperties = {
  width:'100%', padding:'10px 14px', border:'1.5px solid #D6E8F7', borderRadius:8,
  fontSize:13, fontFamily:'inherit', outline:'none', background:'white',
  color:'#0D2B55', boxSizing:'border-box' as const, transition:'border-color 0.2s',
};

export default function Notifications() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [unreadCount, setUnreadCount] = useState(0);

  // Schedule modal state
  const [scheduleNotif, setScheduleNotif] = useState<NotificationItem | null>(null);
  const [schedForm, setSchedForm] = useState({ maintenance_type: '', frequency_days: '30', next_due_date: '' });
  const [scheduledAssetIds, setScheduledAssetIds] = useState<Set<number>>(new Set());

  const fetchSchedules = async () => {
    try {
      const { data } = await api.get<any[]>('/maintenance/schedules');
      setScheduledAssetIds(new Set(data.map((s: any) => s.asset_id)));
    } catch { /* ignore */ }
  };

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ notifications: NotificationItem[]; unread_count: number }>('/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unread_count || 0);
    } catch { toast.error('Failed to load notifications'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchNotifications(); fetchSchedules(); }, []);

  const markRead = async (id: number) => {
    try {
      await api.put(`/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n.notification_id === id ? { ...n, is_read: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch { toast.error('Failed to mark as read'); }
  };

  const markAllRead = async () => {
    try {
      await api.put('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
      setUnreadCount(0);
      toast.success('All marked as read');
    } catch { toast.error('Failed'); }
  };

  const openScheduleModal = (n: NotificationItem) => {
    setScheduleNotif(n);
    setSchedForm({ maintenance_type: '', frequency_days: '30', next_due_date: '' });
  };

  const submitSchedule = async () => {
    if (!scheduleNotif?.asset_id) { toast.error('No asset linked to this notification'); return; }
    if (!schedForm.maintenance_type) { toast.error('Enter maintenance type'); return; }
    if (!schedForm.next_due_date) { toast.error('Set next due date'); return; }
    try {
      await api.post('/maintenance/schedules', {
        asset_id: scheduleNotif.asset_id,
        maintenance_type: schedForm.maintenance_type,
        frequency_days: Number(schedForm.frequency_days),
        next_due_date: schedForm.next_due_date,
      });
      toast.success('Maintenance scheduled — technician notified!');
      if (scheduleNotif.asset_id) {
        setScheduledAssetIds(prev => new Set(prev).add(scheduleNotif.asset_id!));
      }
      setScheduleNotif(null);
    } catch (err: any) { toast.error(err.response?.data?.message || 'Failed to schedule'); }
  };

  const isMaintenanceType = (type: string) =>
    ['maintenance_needed', 'maintenance_overdue', 'maintenance_completed'].includes(type);

  const currentTabConfig = TAB_CONFIG.find(t => t.key === activeTab)!;
  const filtered = currentTabConfig.types
    ? notifications.filter(n => currentTabConfig.types!.includes(n.type))
    : notifications;

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'asset_missing':    return { bg: '#FEF3C7', color: '#92400E', border: '#FDE68A' };
      case 'asset_destroyed':  return { bg: '#FEE2E2', color: '#991B1B', border: '#FECACA' };
      case 'maintenance_needed':
      case 'maintenance_overdue': return { bg: '#EBF5FB', color: '#1A4F8A', border: '#ADD8F0' };
      case 'maintenance_completed': return { bg: '#D1FAE5', color: '#065F46', border: '#A7F3D0' };
      case 'request_approved': return { bg: '#D1FAE5', color: '#065F46', border: '#A7F3D0' };
      case 'request_rejected': return { bg: '#FEE2E2', color: '#991B1B', border: '#FECACA' };
      default:                 return { bg: '#EBF5FB', color: '#1A4F8A', border: '#D6E8F7' };
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'asset_missing':    return <AlertTriangle size={16}/>;
      case 'asset_destroyed':  return <Trash2 size={16}/>;
      case 'maintenance_needed':
      case 'maintenance_overdue': return <Wrench size={16}/>;
      case 'maintenance_completed': return <CheckCircle size={16}/>;
      case 'request_approved': return <CheckCircle size={16}/>;
      case 'request_rejected': return <XCircle size={16}/>;
      default:                 return <Bell size={16}/>;
    }
  };

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr); const now = new Date();
    const diff = now.getTime() - d.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return d.toLocaleDateString();
  };

  return (
    <div style={{ fontFamily: "'IBM Plex Sans', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600;700&family=IBM+Plex+Serif:ital,wght@0,500;0,600;1,500;1,600&display=swap');
        .notif-tab {
          padding: 8px 16px; border-radius: 7px; border: 1px solid #D6E8F7;
          background: #fff; cursor: pointer; font-size: 13px; font-weight: 500;
          color: #5B9BD5; transition: all 0.2s; font-family: inherit;
          display: flex; align-items: center; gap: 6px;
        }
        .notif-tab:hover { border-color: #1A73B5; color: #0D2B55; background: #EBF5FB; }
        .notif-tab.active { background: linear-gradient(135deg, #0D2B55, #1A4F8A); color: #fff; border-color: #0D2B55; }
        .notif-card {
          padding: 16px 20px; background: #fff; border-radius: 10px;
          border: 1px solid #D6E8F7; transition: all 0.2s; cursor: pointer;
        }
        .notif-card:hover { border-color: #1A73B5; box-shadow: 0 4px 12px rgba(26,115,181,0.10); }
        .notif-card.unread { border-left: 3px solid #1A73B5; background: #F4F9FD; }
        .sched-input:focus { border-color: #1A73B5 !important; box-shadow: 0 0 0 3px rgba(26,115,181,0.12); }
      `}</style>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 }}>
        <div>
          <h1 style={{ fontSize: 27, fontWeight: 600, color: '#0D2B55', margin: '0 0 4px', fontFamily: "'IBM Plex Serif', serif", fontStyle: 'italic' }}>Notifications</h1>
          <p style={{ fontSize: 14, color: '#5B9BD5', margin: 0 }}>
            {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount > 1 ? 's' : ''}` : 'All caught up!'}
            {user?.department_name ? ` · ${user.department_name}` : ''}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={fetchNotifications} style={{ padding: '8px 14px', background: '#fff', border: '1px solid #D6E8F7', borderRadius: 8, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#5B9BD5', fontFamily: 'inherit' }}>
            <RefreshCw size={14}/> Refresh
          </button>
          {unreadCount > 0 && (
            <button onClick={markAllRead} style={{ padding: '8px 16px', background: 'linear-gradient(135deg, #0D2B55, #1A73B5)', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 13, fontWeight: 600, fontFamily: 'inherit', boxShadow: '0 2px 8px rgba(13,43,85,0.20)' }}>
              Mark All Read
            </button>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' }}>
        {TAB_CONFIG.map(tab => {
          const TabIcon = tab.icon;
          const count = tab.types ? notifications.filter(n => tab.types!.includes(n.type) && !n.is_read).length : unreadCount;
          return (
            <button key={tab.key} className={`notif-tab${activeTab === tab.key ? ' active' : ''}`} onClick={() => setActiveTab(tab.key)}>
              <TabIcon size={14}/>
              {tab.label}
              {count > 0 && (
                <span style={{ background: activeTab === tab.key ? 'rgba(255,255,255,0.25)' : '#C0392B', color: '#fff', fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 8, marginLeft: 2 }}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60, color: '#7DB9E8' }}>
          <div style={{ width: 32, height: 32, border: '3px solid #EBF5FB', borderTopColor: '#1A73B5', borderRadius: '50%', animation: 'spin .8s linear infinite', margin: '0 auto 12px' }}/>
          Loading...
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>
      ) : filtered.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 60 }}>
          <Bell size={48} color="#D6E8F7" style={{ margin: '0 auto 16px', display: 'block' }}/>
          <p style={{ color: '#7DB9E8', fontSize: 15, margin: 0 }}>No notifications in this category</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {filtered.map(n => {
            const typeStyle = getTypeColor(n.type);
            const showScheduleBtn = user?.role === 'admin' && isMaintenanceType(n.type) && n.asset_id;
            const alreadyScheduled = n.asset_id ? scheduledAssetIds.has(n.asset_id) : false;
            return (
              <div key={n.notification_id} className={`notif-card${!n.is_read ? ' unread' : ''}`} onClick={() => !n.is_read && markRead(n.notification_id)}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 9, flexShrink: 0, background: typeStyle.bg, color: typeStyle.color, border: `1px solid ${typeStyle.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {getTypeIcon(n.type)}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <h3 style={{ fontSize: 14, fontWeight: 600, color: '#0D2B55', margin: 0 }}>{n.title}</h3>
                      <span style={{ fontSize: 11, color: '#9CA3AF', flexShrink: 0, marginLeft: 12 }}>{formatTime(n.created_at)}</span>
                    </div>
                    {n.message && <p style={{ fontSize: 13, color: '#6B7280', margin: '0 0 6px', lineHeight: 1.5 }}>{n.message}</p>}
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      {n.asset_code && <span style={{ fontSize: 11, color: '#5B9BD5', background: '#EBF5FB', padding: '2px 8px', borderRadius: 4, border: '1px solid #D6E8F7', fontFamily: 'monospace' }}>{n.asset_code}</span>}
                      {n.department && <span style={{ fontSize: 11, color: '#6B7280', background: '#F4F9FD', padding: '2px 8px', borderRadius: 4, border: '1px solid #D6E8F7' }}>{n.department}</span>}
                      {n.created_by_name && <span style={{ fontSize: 11, color: '#6B7280', background: '#F4F9FD', padding: '2px 8px', borderRadius: 4, border: '1px solid #D6E8F7' }}>{n.created_by_name}</span>}
                      {showScheduleBtn && (
                        alreadyScheduled ? (
                          <span style={{
                            display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 700,
                            color: '#065F46', background: '#D1FAE5', border: '1px solid #A7F3D0',
                            borderRadius: 6, padding: '5px 12px', marginLeft: 'auto', whiteSpace: 'nowrap',
                          }}>
                            <CheckCircle size={12}/> Scheduled
                          </span>
                        ) : (
                          <button
                            onClick={(e) => { e.stopPropagation(); openScheduleModal(n); }}
                            style={{
                              display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 700,
                              color: '#fff', background: 'linear-gradient(135deg, #0D2B55, #1A73B5)',
                              border: 'none', borderRadius: 6, padding: '5px 12px', cursor: 'pointer',
                              fontFamily: 'inherit', whiteSpace: 'nowrap', marginLeft: 'auto',
                              boxShadow: '0 2px 6px rgba(13,43,85,0.25)', transition: 'opacity 0.2s',
                            }}
                            onMouseEnter={e => e.currentTarget.style.opacity = '0.85'}
                            onMouseLeave={e => e.currentTarget.style.opacity = '1'}
                          >
                            <Calendar size={12}/> Schedule Maintenance
                          </button>
                        )
                      )}
                      {!n.is_read && !showScheduleBtn && (
                        <span style={{ fontSize: 11, color: '#1A73B5', display: 'flex', alignItems: 'center', gap: 4, marginLeft: 'auto' }}>
                          <Eye size={12}/> Click to mark read
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Schedule Maintenance Modal */}
      {scheduleNotif && (
        <div style={{ position:'fixed', inset:0, background:'rgba(13,43,85,0.50)', zIndex:60, display:'flex', alignItems:'center', justifyContent:'center', padding:24, backdropFilter:'blur(4px)' }} onClick={e => { if(e.target === e.currentTarget) setScheduleNotif(null); }}>
          <div style={{ background:'white', borderRadius:16, width:'100%', maxWidth:460, boxShadow:'0 20px 60px rgba(13,43,85,0.25)', overflow:'hidden' }}>
            <div style={{ padding:'24px 28px', background:'linear-gradient(135deg, #0D2B55, #1A4F8A)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div>
                <h2 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:20, color:'#fff', margin:'0 0 2px', fontStyle:'italic' }}>Schedule Maintenance</h2>
                <p style={{ fontSize:12, color:'rgba(173,216,240,0.65)', margin:0 }}>Technician will be notified automatically</p>
              </div>
              <button onClick={() => setScheduleNotif(null)} style={{ border:'none', background:'rgba(255,255,255,0.12)', borderRadius:7, padding:8, cursor:'pointer', display:'flex' }}><X size={15} color="rgba(255,255,255,0.70)"/></button>
            </div>
            <div style={{ padding:'24px 28px', display:'flex', flexDirection:'column', gap:14 }}>
              {/* Asset info */}
              <div style={{ background:'#F4F9FD', border:'1px solid #D6E8F7', borderRadius:8, padding:'12px 14px', display:'flex', alignItems:'center', gap:10 }}>
                <Wrench size={16} color="#1A4F8A"/>
                <div>
                  <div style={{ fontSize:13, fontWeight:600, color:'#0D2B55' }}>{scheduleNotif.asset_name || 'Asset'}</div>
                  <div style={{ fontSize:11, color:'#5B9BD5', fontFamily:'monospace' }}>{scheduleNotif.asset_code}</div>
                </div>
              </div>
              <div>
                <label style={{ display:'block', fontSize:12, fontWeight:700, color:'#0D2B55', marginBottom:6 }}>Maintenance Type <span style={{ color:'#C0392B' }}>*</span></label>
                <input className="sched-input" value={schedForm.maintenance_type} onChange={e => setSchedForm({...schedForm, maintenance_type: e.target.value})} placeholder="e.g. Calibration, Inspection, Cleaning" style={inputStyle}/>
              </div>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                <div>
                  <label style={{ display:'block', fontSize:12, fontWeight:700, color:'#0D2B55', marginBottom:6 }}>Frequency (days)</label>
                  <input className="sched-input" type="number" value={schedForm.frequency_days} onChange={e => setSchedForm({...schedForm, frequency_days: e.target.value})} style={inputStyle}/>
                </div>
                <div>
                  <label style={{ display:'block', fontSize:12, fontWeight:700, color:'#0D2B55', marginBottom:6 }}>Next Due Date <span style={{ color:'#C0392B' }}>*</span></label>
                  <input className="sched-input" type="date" value={schedForm.next_due_date} onChange={e => setSchedForm({...schedForm, next_due_date: e.target.value})} style={inputStyle}/>
                </div>
              </div>
            </div>
            <div style={{ padding:'16px 28px', borderTop:'1px solid #EBF5FB', display:'flex', gap:10 }}>
              <button onClick={() => setScheduleNotif(null)} style={{ flex:1, padding:'11px', border:'1.5px solid #D6E8F7', background:'white', borderRadius:9, fontSize:13, fontWeight:500, cursor:'pointer', fontFamily:'inherit', color:'#374151' }}>Cancel</button>
              <button onClick={submitSchedule} style={{ flex:1, padding:'11px', background:'linear-gradient(135deg, #0D2B55, #1A73B5)', color:'white', border:'none', borderRadius:9, fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:'inherit', boxShadow:'0 4px 14px rgba(13,43,85,0.22)', transition:'opacity 0.2s' }} onMouseEnter={e => e.currentTarget.style.opacity='0.88'} onMouseLeave={e => e.currentTarget.style.opacity='1'}>
                Schedule & Notify Technician
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}