import { NavLink, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import {
  LayoutDashboard, Package, UserCheck, Wrench,
  BarChart3, LogOut, Activity, Bell, Users, ClipboardList, AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';

export default function Sidebar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);

  const role = user?.role || 'viewer';

  useEffect(() => {
    if (role !== 'admin' && role !== 'manager' && role !== 'technical') return;
    const fetchCount = async () => {
      try {
        const { data } = await api.get<{ unread_count: number }>('/notifications?unread_only=true');
        setUnreadCount(data.unread_count || 0);
      } catch { /* ignore */ }
    };
    fetchCount();
    const interval = setInterval(fetchCount, 30000);
    return () => clearInterval(interval);
  }, [role]);

  const handleLogout = () => { logout(); navigate('/'); };

  const links: { to: string; icon: any; label: string; roles: string[] }[] = [
    { to: '/dashboard',            icon: LayoutDashboard, label: 'Dashboard',        roles: ['admin', 'manager', 'staff', 'viewer', 'technical'] },
    { to: '/assets',               icon: Package,         label: 'Asset Registry',   roles: ['admin', 'manager', 'staff', 'viewer'] },
    { to: '/assignments',          icon: UserCheck,       label: 'Assignments',      roles: ['admin', 'manager', 'staff'] },
    { to: '/maintenance',          icon: Wrench,          label: 'Maintenance',      roles: ['admin', 'manager', 'staff', 'technical'] },
    { to: '/maintenance/requests', icon: ClipboardList,   label: 'Maint. Requests',  roles: ['admin', 'manager', 'staff'] },
    { to: '/report-issue',         icon: AlertTriangle,   label: 'Report Issue',     roles: ['manager', 'staff'] },
    { to: '/reports',              icon: BarChart3,       label: 'Reports',          roles: ['admin', 'manager', 'staff', 'viewer'] },
    { to: '/notifications',        icon: Bell,            label: 'Notifications',    roles: ['admin', 'manager', 'technical'] },
    { to: '/admin/users',          icon: Users,           label: 'User Management',  roles: ['admin'] },
  ];

  const visibleLinks = links.filter(l => l.roles.includes(role));

  return (
    <aside style={{
      width: 256,
      background: 'linear-gradient(180deg, #0D2B55 0%, #0f3060 40%, #0a2545 70%, #0D2B55 100%)',
      height: '100vh', position: 'fixed', left: 0, top: 0,
      display: 'flex', flexDirection: 'column', zIndex: 10,
      boxShadow: '4px 0 28px rgba(13,43,85,0.55)',
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Serif:ital,wght@0,500;0,600;0,700;1,500;1,600&family=IBM+Plex+Sans:wght@300;400;600;700&display=swap');

        .sidebar-link {
          display: flex; align-items: center; gap: 11px;
          padding: 10px 14px; border-radius: 10px;
          text-decoration: none; font-size: 14px; font-weight: 500;
          color: rgba(255,255,255,0.42);
          transition: all 0.18s; font-family: 'IBM Plex Sans', sans-serif;
          border-left: 3px solid transparent; position: relative;
        }
        .sidebar-link:hover {
          color: rgba(255,255,255,0.90);
          background: rgba(26,115,181,0.18);
        }
        .sidebar-link.active {
          color: #fff;
          background: rgba(26,115,181,0.28);
          border-left: 3px solid #7DB9E8;
          padding-left: 11px;
        }
        .sidebar-link.active svg { color: #ADD8F0; }

        .logout-btn:hover {
          color: #fff !important;
          background: rgba(26,115,181,0.18) !important;
        }

        nav::-webkit-scrollbar { width: 4px; }
        nav::-webkit-scrollbar-track { background: transparent; }
        nav::-webkit-scrollbar-thumb { background: rgba(26,115,181,0.28); border-radius: 4px; }

        .sidebar-bg-deco { position: absolute; inset: 0; pointer-events: none; overflow: hidden; z-index: 0; }
        .sidebar-bg-deco::before {
          content: ''; position: absolute; top: 0; left: 0; right: 0; bottom: 0;
          background-image: radial-gradient(circle, rgba(26,115,181,0.08) 1px, transparent 1px);
          background-size: 20px 20px;
        }
        .sidebar-content { position: relative; z-index: 1; display: flex; flex-direction: column; height: 100%; }

        .notif-badge {
          position: absolute; right: 12px; top: 50%; transform: translateY(-50%);
          background: linear-gradient(135deg, #e74c3c, #c0392b);
          color: #fff; font-size: 10px; font-weight: 700;
          min-width: 18px; height: 18px; border-radius: 9px;
          display: flex; align-items: center; justify-content: center;
          padding: 0 5px; box-shadow: 0 2px 6px rgba(231,76,60,0.45);
          animation: pulse-badge 2s ease-in-out infinite;
        }
        @keyframes pulse-badge {
          0%, 100% { transform: translateY(-50%) scale(1); }
          50%       { transform: translateY(-50%) scale(1.1); }
        }
      `}</style>

      <div className="sidebar-bg-deco" />
      {/* Decorative orbs — navy/blue palette */}
      <div style={{ position:'absolute', top:-60, left:-60, width:220, height:220, borderRadius:'50%', background:'radial-gradient(circle, rgba(26,115,181,0.22) 0%, transparent 68%)', pointerEvents:'none', zIndex:0 }}/>
      <div style={{ position:'absolute', bottom:-40, right:-40, width:180, height:180, borderRadius:'50%', background:'radial-gradient(circle, rgba(13,43,85,0.40) 0%, transparent 68%)', pointerEvents:'none', zIndex:0 }}/>

      <div className="sidebar-content">

        {/* Brand */}
        <div style={{ padding: '22px 20px', borderBottom: '1px solid rgba(26,115,181,0.22)', display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width:38, height:38, background:'linear-gradient(135deg, #1A4F8A 0%, #1A73B5 100%)', borderRadius:11, display:'flex', alignItems:'center', justifyContent:'center', boxShadow:'0 4px 14px rgba(13,43,85,0.55)', flexShrink:0 }}>
            <Activity size={19} color="#ADD8F0" />
          </div>
          <div>
            <p style={{ color:'#fff', fontWeight:700, fontSize:17, margin:0, letterSpacing:'-0.3px', fontFamily:"'IBM Plex Serif', serif", fontStyle:'italic' }}>HAMS</p>
            <p style={{ color:'rgba(125,185,232,0.55)', fontSize:11, margin:0, fontFamily:"'IBM Plex Sans', sans-serif" }}>Asset Management</p>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex:1, padding:'16px 12px', display:'flex', flexDirection:'column', gap:2, overflowY:'auto' }}>
          <p style={{ color:'rgba(91,155,213,0.50)', fontSize:10, fontWeight:700, letterSpacing:'1.4px', textTransform:'uppercase', padding:'0 10px', marginBottom:10, fontFamily:"'IBM Plex Sans', sans-serif" }}>
            Main Menu
          </p>

          {visibleLinks.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/maintenance'}
              className={({ isActive }) => `sidebar-link${isActive ? ' active' : ''}`}
            >
              <Icon size={17} />
              {label}
              {label === 'Notifications' && unreadCount > 0 && (
                <span className="notif-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* User + logout */}
        <div style={{ padding:'14px 12px', borderTop:'1px solid rgba(26,115,181,0.18)' }}>
          <div style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', marginBottom:4, borderRadius:10, background:'rgba(26,115,181,0.14)', border:'1px solid rgba(26,115,181,0.22)' }}>
            <div style={{ width:34, height:34, borderRadius:'50%', background:'linear-gradient(135deg, #1A4F8A, #1A73B5)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:14, fontWeight:700, color:'#ADD8F0', flexShrink:0, boxShadow:'0 3px 10px rgba(13,43,85,0.45)', fontFamily:"'IBM Plex Sans', sans-serif" }}>
              {user?.name?.[0]?.toUpperCase() || 'U'}
            </div>
            <div style={{ overflow:'hidden' }}>
              <p style={{ color:'#fff', fontSize:13, fontWeight:700, margin:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', fontFamily:"'IBM Plex Sans', sans-serif" }}>{user?.name}</p>
              <p style={{ color:'rgba(125,185,232,0.65)', fontSize:11, margin:0, textTransform:'capitalize', fontFamily:"'IBM Plex Sans', sans-serif" }}>
                {user?.role}{user?.department_name ? ` · ${user.department_name}` : ''}
              </p>
            </div>
          </div>

          <button onClick={handleLogout} className="logout-btn"
            style={{ display:'flex', alignItems:'center', gap:9, width:'100%', padding:'9px 12px', borderRadius:9, background:'transparent', border:'none', cursor:'pointer', color:'rgba(255,255,255,0.35)', fontSize:13, fontWeight:500, fontFamily:"'IBM Plex Sans', sans-serif", transition:'all 0.18s' }}>
            <LogOut size={15} /> Sign out
          </button>
        </div>
      </div>
    </aside>
  );
}