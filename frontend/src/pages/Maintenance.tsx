import { useEffect, useState } from 'react';
import { Plus, X, Calendar, ClipboardList, RefreshCw,  ChevronRight, } from 'lucide-react';
import api from '../api/axios';
import { MaintenanceLog, MaintenanceSchedule, Asset } from '../types/index';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

const inputStyle: React.CSSProperties = {
  width:'100%', padding:'10px 14px', border:'1.5px solid #D6E8F7', borderRadius:8,
  fontSize:13, fontFamily:'inherit', outline:'none', background:'white',
  color:'#0D2B55', boxSizing:'border-box' as const, transition:'border-color 0.2s',
};
const fmt = (d?: string) => { if (!d) return '—'; try { return new Date(d).toLocaleDateString('en-IN', { day:'2-digit', month:'short', year:'numeric' }); } catch { return d; } };

export default function Maintenance() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<MaintenanceLog[]>([]);
  const [schedules, setSchedules] = useState<MaintenanceSchedule[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [tab, setTab] = useState<'logs'|'schedules'>('logs');
  const [modal, setModal] = useState<'log'|'schedule'|null>(null);
  const [logForm, setLogForm] = useState({ asset_id:'', performed_on:new Date().toISOString().split('T')[0], description:'', cost:'', performed_by:'' });
  const [schedForm, setSchedForm] = useState({ asset_id:'', maintenance_type:'', frequency_days:'30', next_due_date:'' });
  const [notifyModal, setNotifyModal] = useState<number | null>(null);
  const [notifyNote, setNotifyNote] = useState('');

  const fetchData = async () => {
    try {
      const [l,s,a] = await Promise.all([api.get<MaintenanceLog[]>('/maintenance/logs'), api.get<MaintenanceSchedule[]>('/maintenance/schedules'), api.get<Asset[]>('/assets')]);
      setLogs(l.data); setSchedules(s.data); setAssets(a.data);
    } catch { toast.error('Failed to load data'); }
  };
  useEffect(() => { fetchData(); }, []);

  const saveLog = async () => {
    if (!logForm.asset_id) { toast.error('Select an asset'); return; }
    if (!logForm.performed_by) { toast.error('Enter who performed this'); return; }
    try {
      await api.post('/maintenance/logs', { ...logForm, asset_id:Number(logForm.asset_id), cost:logForm.cost?Number(logForm.cost):undefined });
      toast.success('Maintenance logged'); setModal(null); fetchData();
      setLogForm({ asset_id:'', performed_on:new Date().toISOString().split('T')[0], description:'', cost:'', performed_by:'' });
    } catch(err:any) { toast.error(err.response?.data?.message||'Error'); }
  };

  const saveSched = async () => {
    if (!schedForm.asset_id) { toast.error('Select an asset'); return; }
    if (!schedForm.maintenance_type) { toast.error('Enter maintenance type'); return; }
    if (!schedForm.next_due_date) { toast.error('Set next due date'); return; }
    try {
      await api.post('/maintenance/schedules', { ...schedForm, asset_id:Number(schedForm.asset_id), frequency_days:Number(schedForm.frequency_days) });
      toast.success('Maintenance scheduled'); setModal(null); fetchData();
    } catch(err:any) { toast.error(err.response?.data?.message||'Error'); }
  };

  const submitNotifyAdmin = async () => {
    if (!notifyModal) return;
    try {
      await api.post(`/maintenance/schedules/${notifyModal}/notify-admin`, { note: notifyNote });
      toast.success('Admin notified');
      setNotifyModal(null); setNotifyNote('');
    } catch (err: any) { toast.error(err.response?.data?.message || 'Error'); }
  };

  const canEdit = user?.role !== 'viewer';
  const overdue = schedules.filter(s => new Date(s.next_due_date) < new Date()).length;

  const thS: React.CSSProperties = { textAlign:'left', padding:'11px 18px', fontSize:11, fontWeight:700, color:'#1A4F8A', textTransform:'uppercase', letterSpacing:'0.6px', borderBottom:'2px solid #D6E8F7', background:'#F4F9FD' };
  const tdS: React.CSSProperties = { padding:'13px 18px', fontSize:13, borderBottom:'1px solid #EBF5FB', color:'#374151' };

  return (
    <div style={{ fontFamily:"'IBM Plex Sans', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600;700&family=IBM+Plex+Serif:ital,wght@0,500;0,600;1,500;1,600&display=swap');
        @keyframes spin{to{transform:rotate(360deg)}}
        .maint-row:hover{background:#F4F9FD!important}
        .modal-input:focus{border-color:#1A73B5!important;box-shadow:0 0 0 3px rgba(26,115,181,0.12)}
      `}</style>

      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:24 }}>
        <div>
          <h1 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:27, color:'#0D2B55', margin:'0 0 4px', fontStyle:'italic' }}>Maintenance</h1>
          <p style={{ color:'#5B9BD5', fontSize:14, margin:0 }}>Track and schedule asset maintenance activities</p>
        </div>
        {canEdit && (
          <div style={{ display:'flex', gap:8 }}>
            <button onClick={()=>setModal('log')} style={{ display:'flex', alignItems:'center', gap:7, background:'#1A73B5', color:'white', border:'none', borderRadius:50, padding:'10px 16px', fontSize:13, fontWeight:600, cursor:'pointer', fontFamily:'inherit', boxShadow:'0 2px 10px rgba(26,115,181,0.30)', transition:'opacity 0.2s' }} onMouseEnter={e=>e.currentTarget.style.opacity='0.88'} onMouseLeave={e=>e.currentTarget.style.opacity='1'}>
              <Plus size={15}/> Log Maintenance
            </button>
            <button onClick={()=>setModal('schedule')} style={{ display:'flex', alignItems:'center', gap:7, background:'white', color:'#1A4F8A', border:'1.5px solid #D6E8F7', borderRadius:50, padding:'10px 16px', fontSize:13, fontWeight:600, cursor:'pointer', fontFamily:'inherit', transition:'all 0.2s' }} onMouseEnter={e=>{ (e.currentTarget as HTMLButtonElement).style.borderColor='#1A73B5'; (e.currentTarget as HTMLButtonElement).style.background='#EBF5FB'; }} onMouseLeave={e=>{ (e.currentTarget as HTMLButtonElement).style.borderColor='#D6E8F7'; (e.currentTarget as HTMLButtonElement).style.background='white'; }}>
              <Calendar size={15}/> Schedule
            </button>
          </div>
        )}
      </div>

      {overdue > 0 && (
        <div style={{ background:'#FFFBF0', border:'1px solid #FFD54F', borderLeft:'4px solid #F59E0B', borderRadius:8, padding:'12px 16px', marginBottom:20, display:'flex', alignItems:'center', gap:10 }}>
          <span style={{ fontSize:16 }}>⚠️</span>
          <span style={{ fontSize:13, color:'#7C5A00', fontWeight:700 }}>{overdue} maintenance schedule{overdue>1?'s are':' is'} overdue</span>
          <button onClick={()=>setTab('schedules')} style={{ marginLeft:'auto', padding:'5px 12px', background:'#F59E0B', color:'white', border:'none', borderRadius:6, fontSize:11, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>View Schedules →</button>
        </div>
      )}

      <div style={{ display:'flex', gap:2, marginBottom:20, background:'#EBF5FB', borderRadius:10, padding:4, width:'fit-content', border:'1px solid #D6E8F7' }}>
        {[{ key:'logs', label:'History', icon:ClipboardList, count:logs.length }, { key:'schedules', label:'Schedules', icon:Calendar, count:schedules.length }].map(t=>(
          <button key={t.key} onClick={()=>setTab(t.key as any)}
            style={{ display:'flex', alignItems:'center', gap:7, padding:'8px 16px', borderRadius:8, border:'none', fontSize:13, fontWeight:600, cursor:'pointer', fontFamily:'inherit', transition:'all 0.2s', background:tab===t.key?'white':'transparent', color:tab===t.key?'#0D2B55':'#5B9BD5', boxShadow:tab===t.key?'0 1px 4px rgba(13,43,85,0.12)':'none' }}>
            <t.icon size={14}/>{t.label}
            <span style={{ background:tab===t.key?'#EBF5FB':'rgba(91,155,213,0.12)', color:tab===t.key?'#1A4F8A':'#7DB9E8', borderRadius:4, padding:'1px 7px', fontSize:11, fontWeight:700 }}>{t.count}</span>
          </button>
        ))}
      </div>

      <div style={{ background:'white', borderRadius:12, border:'1px solid #D6E8F7', overflow:'hidden', boxShadow:'0 1px 8px rgba(13,43,85,0.07)' }}>
        {tab === 'logs' && (
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
            <thead><tr>{['Asset','Date','Description','Cost','Performed By','Actions'].map(h=><th key={h} style={thS}>{h}</th>)}</tr></thead>
            <tbody>
              {logs.length===0 ? <tr><td colSpan={6} style={{ textAlign:'center', padding:'60px 20px', color:'#7DB9E8' }}><div style={{ fontSize:32, marginBottom:8 }}>🔧</div><div style={{ fontSize:14, fontWeight:500, color:'#1A4F8A' }}>No maintenance logs yet</div></td></tr>
              : logs.map((l)=>(
                <tr key={l.log_id} className="maint-row" style={{ transition:'background 0.15s' }}>
                  <td style={tdS}><div style={{ fontWeight:700, color:'#0D2B55', marginBottom:2 }}>{l.asset_name}</div><span style={{ fontFamily:'monospace', fontSize:11, color:'#6b7280' }}>{l.asset_code}</span></td>
                  <td style={{ ...tdS, whiteSpace:'nowrap' }}>{fmt(l.performed_on)}</td>
                  <td style={{ ...tdS, maxWidth:200 }}><div style={{ overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{l.description||<span style={{ color:'#CBD5E1' }}>—</span>}</div></td>
                  <td style={tdS}>{l.cost?<span style={{ color:'#374151', fontWeight:500 }}>₹{Number(l.cost).toLocaleString()}</span>:<span style={{ color:'#CBD5E1' }}>—</span>}</td>
                  <td style={tdS}>
                    <div style={{ display:'flex', alignItems:'center', gap:7 }}>
                      <div style={{ width:26, height:26, borderRadius:'50%', background:'#EBF5FB', display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:700, color:'#1A4F8A', border:'1px solid #D6E8F7' }}>{l.performed_by?.[0]?.toUpperCase()}</div>
                      <span>{l.performed_by}</span>
                    </div>
                  </td>
                  <td style={tdS}>{canEdit && <button style={{ display:'flex', alignItems:'center', gap:5, fontSize:11, fontWeight:600, color:'#1A73B5', background:'#EBF5FB', border:'1px solid #D6E8F7', borderRadius:6, padding:'5px 10px', cursor:'pointer', fontFamily:'inherit', whiteSpace:'nowrap' }}><ChevronRight size={11}/> Actions</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === 'schedules' && (
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
            <thead><tr>{['Asset','Type','Frequency','Next Due Date','Status','Actions'].map(h=><th key={h} style={thS}>{h}</th>)}</tr></thead>
            <tbody>
              {schedules.length===0 ? <tr><td colSpan={6} style={{ textAlign:'center', padding:'60px 20px', color:'#7DB9E8' }}><div style={{ fontSize:32, marginBottom:8 }}>📅</div><div style={{ fontSize:14, fontWeight:500, color:'#1A4F8A' }}>No schedules set up</div></td></tr>
              : schedules.map((s)=>{
                const isOverdue = new Date(s.next_due_date) < new Date();
                return (
                  <tr key={s.schedule_id} className="maint-row" style={{ transition:'background 0.15s' }}>
                    <td style={tdS}><div style={{ fontWeight:700, color:'#0D2B55', marginBottom:2 }}>{s.asset_name}</div><span style={{ fontFamily:'monospace', fontSize:11, color:'#6b7280' }}>{s.asset_code}</span></td>
                    <td style={tdS}>{s.maintenance_type}</td>
                    <td style={tdS}>Every {s.frequency_days} days</td>
                    <td style={{ ...tdS, color:isOverdue?'#C0392B':'#374151', fontWeight:isOverdue?600:400 }}>{fmt(s.next_due_date)}</td>
                    <td style={{ ...tdS, color:isOverdue?'#C0392B':'#1A73B5', fontWeight:500 }}>{isOverdue?'Overdue':'On Track'}</td>
                    <td style={tdS}>
                      {user?.role === 'technical' ? (
                        <button onClick={() => setNotifyModal(s.schedule_id!)} style={{ display:'flex', alignItems:'center', gap:5, fontSize:11, fontWeight:600, color:'#1A73B5', background:'#EBF5FB', border:'1px solid #D6E8F7', borderRadius:6, padding:'5px 10px', cursor:'pointer', fontFamily:'inherit', whiteSpace:'nowrap' }}>
                          <ChevronRight size={11}/> Notify Admin
                        </button>
                      ) : (
                        canEdit && <button style={{ display:'flex', alignItems:'center', gap:5, fontSize:11, fontWeight:600, color:isOverdue?'#fff':'#1A73B5', background:isOverdue?'#C0392B':'#EBF5FB', border:`1px solid ${isOverdue?'#C0392B':'#D6E8F7'}`, borderRadius:6, padding:'5px 10px', cursor:'pointer', fontFamily:'inherit', whiteSpace:'nowrap' }}><RefreshCw size={11}/> Mark Done</button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {modal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(13,43,85,0.50)', zIndex:50, display:'flex', alignItems:'center', justifyContent:'center', padding:24, backdropFilter:'blur(4px)' }} onClick={e=>{ if(e.target===e.currentTarget) setModal(null); }}>
          <div style={{ background:'white', borderRadius:16, width:'100%', maxWidth:460, boxShadow:'0 20px 60px rgba(13,43,85,0.25)', overflow:'hidden' }}>
            <div style={{ padding:'24px 28px', background:'linear-gradient(135deg, #0D2B55, #1A4F8A)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div>
                <h2 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:20, color:'#fff', margin:'0 0 2px', fontStyle:'italic' }}>{modal==='log'?'Log Maintenance':'Schedule Maintenance'}</h2>
                <p style={{ fontSize:12, color:'rgba(173,216,240,0.65)', margin:0 }}>{modal==='log'?'Record a completed maintenance activity':'Set up a recurring maintenance schedule'}</p>
              </div>
              <button onClick={()=>setModal(null)} style={{ border:'none', background:'rgba(255,255,255,0.12)', borderRadius:7, padding:8, cursor:'pointer', display:'flex' }}><X size={15} color="rgba(255,255,255,0.70)"/></button>
            </div>
            <div style={{ padding:'24px 28px', display:'flex', flexDirection:'column', gap:14 }}>
              {modal==='log' ? (
                <>
                  <div><label style={{ display:'block', fontSize:12, fontWeight:700, color:'#0D2B55', marginBottom:6 }}>Asset</label><select className="modal-input" value={logForm.asset_id} onChange={e=>setLogForm({...logForm,asset_id:e.target.value})} style={{ ...inputStyle, cursor:'pointer' }}><option value="">Select asset...</option>{assets.map(a=><option key={a.asset_id} value={a.asset_id}>{a.asset_code} — {a.name}</option>)}</select></div>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                    <div><label style={{ display:'block', fontSize:12, fontWeight:700, color:'#0D2B55', marginBottom:6 }}>Date Performed</label><input className="modal-input" type="date" value={logForm.performed_on} onChange={e=>setLogForm({...logForm,performed_on:e.target.value})} style={inputStyle}/></div>
                    <div><label style={{ display:'block', fontSize:12, fontWeight:700, color:'#0D2B55', marginBottom:6 }}>Cost (₹)</label><input className="modal-input" type="number" value={logForm.cost} onChange={e=>setLogForm({...logForm,cost:e.target.value})} placeholder="0.00" style={inputStyle}/></div>
                  </div>
                  <div><label style={{ display:'block', fontSize:12, fontWeight:700, color:'#0D2B55', marginBottom:6 }}>Description</label><textarea className="modal-input" value={logForm.description} onChange={e=>setLogForm({...logForm,description:e.target.value})} placeholder="Describe the maintenance performed..." rows={3} style={{ ...inputStyle, resize:'vertical' as const }}/></div>
                  <div><label style={{ display:'block', fontSize:12, fontWeight:700, color:'#0D2B55', marginBottom:6 }}>Performed By <span style={{ color:'#C0392B' }}>*</span></label><input className="modal-input" value={logForm.performed_by} onChange={e=>setLogForm({...logForm,performed_by:e.target.value})} placeholder="Technician name" style={inputStyle}/></div>
                </>
              ) : (
                <>
                  <div><label style={{ display:'block', fontSize:12, fontWeight:700, color:'#0D2B55', marginBottom:6 }}>Asset</label><select className="modal-input" value={schedForm.asset_id} onChange={e=>setSchedForm({...schedForm,asset_id:e.target.value})} style={{ ...inputStyle, cursor:'pointer' }}><option value="">Select asset...</option>{assets.map(a=><option key={a.asset_id} value={a.asset_id}>{a.asset_code} — {a.name}</option>)}</select></div>
                  <div><label style={{ display:'block', fontSize:12, fontWeight:700, color:'#0D2B55', marginBottom:6 }}>Maintenance Type</label><input className="modal-input" value={schedForm.maintenance_type} onChange={e=>setSchedForm({...schedForm,maintenance_type:e.target.value})} placeholder="e.g. Calibration, Cleaning, Inspection" style={inputStyle}/></div>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12 }}>
                    <div><label style={{ display:'block', fontSize:12, fontWeight:700, color:'#0D2B55', marginBottom:6 }}>Frequency (days)</label><input className="modal-input" type="number" value={schedForm.frequency_days} onChange={e=>setSchedForm({...schedForm,frequency_days:e.target.value})} style={inputStyle}/></div>
                    <div><label style={{ display:'block', fontSize:12, fontWeight:700, color:'#0D2B55', marginBottom:6 }}>Next Due Date</label><input className="modal-input" type="date" value={schedForm.next_due_date} onChange={e=>setSchedForm({...schedForm,next_due_date:e.target.value})} style={inputStyle}/></div>
                  </div>
                </>
              )}
            </div>
            <div style={{ padding:'16px 28px', borderTop:'1px solid #EBF5FB', display:'flex', gap:10 }}>
              <button onClick={()=>setModal(null)} style={{ flex:1, padding:'11px', border:'1.5px solid #D6E8F7', background:'white', borderRadius:9, fontSize:13, fontWeight:500, cursor:'pointer', fontFamily:'inherit', color:'#374151' }}>Cancel</button>
              <button onClick={modal==='log'?saveLog:saveSched} style={{ flex:1, padding:'11px', background:'linear-gradient(135deg, #0D2B55, #1A73B5)', color:'white', border:'none', borderRadius:9, fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:'inherit', boxShadow:'0 4px 14px rgba(13,43,85,0.22)', transition:'opacity 0.2s' }} onMouseEnter={e=>e.currentTarget.style.opacity='0.88'} onMouseLeave={e=>e.currentTarget.style.opacity='1'}>
                {modal==='log'?'Save Log':'Set Schedule'}
              </button>
            </div>
          </div>
        </div>
      )}

      {notifyModal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(13,43,85,0.50)', zIndex:60, display:'flex', alignItems:'center', justifyContent:'center', padding:24, backdropFilter:'blur(4px)' }} onClick={e=>{ if(e.target===e.currentTarget) setNotifyModal(null); }}>
          <div style={{ background:'white', borderRadius:16, width:'100%', maxWidth:400, boxShadow:'0 20px 60px rgba(13,43,85,0.25)', overflow:'hidden' }}>
            <div style={{ padding:'24px 28px', background:'linear-gradient(135deg, #4F46E5, #3730A3)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div>
                <h2 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:20, color:'#fff', margin:'0 0 2px', fontStyle:'italic' }}>Notify Admin</h2>
                <p style={{ fontSize:12, color:'rgba(255,255,255,0.7)', margin:0 }}>Report task as completed.</p>
              </div>
              <button onClick={()=>setNotifyModal(null)} style={{ border:'none', background:'rgba(255,255,255,0.12)', borderRadius:7, padding:8, cursor:'pointer', display:'flex' }}><X size={15} color="rgba(255,255,255,0.70)"/></button>
            </div>
            <div style={{ padding:'24px 28px' }}>
              <label style={{ display:'block', fontSize:12, fontWeight:700, color:'#0D2B55', marginBottom:6 }}>Completion Note (Optional)</label>
              <textarea className="modal-input" value={notifyNote} onChange={e=>setNotifyNote(e.target.value)} placeholder="Provide any details about the work done..." rows={3} style={{ ...inputStyle, resize:'vertical' as const }}/>
            </div>
            <div style={{ padding:'16px 28px', borderTop:'1px solid #EBF5FB', display:'flex', gap:10 }}>
              <button onClick={()=>setNotifyModal(null)} style={{ flex:1, padding:'11px', border:'1.5px solid #D6E8F7', background:'white', borderRadius:9, fontSize:13, fontWeight:500, cursor:'pointer', fontFamily:'inherit', color:'#374151' }}>Cancel</button>
              <button onClick={submitNotifyAdmin} style={{ flex:1, padding:'11px', background:'linear-gradient(135deg, #4F46E5, #3730A3)', color:'white', border:'none', borderRadius:9, fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:'inherit' }}>
                Notify
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}