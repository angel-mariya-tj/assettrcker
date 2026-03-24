import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

interface DashData {
  total_assets:string; active_assets:string; under_maintenance:string; retired_assets:string;
  total_assignments:string; active_assignments:string; unassigned_assets:string;
  total_maintenance_cost:string; overdue_schedules:string; total_maintenance_logs:string;
  by_category:{category:string;count:string}[];
  by_department:{department:string;count:string}[];
  by_status:{status:string;count:string}[];
  recent_assets:{asset_id:number;asset_code:string;name:string;category_name:string;department:string;status:string;created_at:string;location:string}[];
  recent_assignments:{assignment_id:number;asset_name:string;asset_code:string;room_or_ward:string;assignment_type:string;assigned_on:string}[];
  overdue_list:{asset_name:string;asset_code:string;maintenance_type:string;next_due_date:string;days_overdue:string}[];
  warranty_expiring:{asset_code:string;name:string;warranty_expiry:string}[];
  cost_by_month:{month:string;cost:string}[];
  cost_by_department:{department:string;total_cost:string;log_count:string}[];
  scoped_department?: string | null;
}

const n = (v:any) => Number(v)||0;
const money = (v:any) => `₹${n(v).toLocaleString('en-IN',{maximumFractionDigits:0})}`;
const pct   = (a:any,t:any) => Math.round((n(a)/(n(t)||1))*100);

function DonutChart({ segments,size=80 }:{ segments:{value:number;color:string;label:string}[];size?:number }) {
  const total=segments.reduce((s,d)=>s+d.value,0)||1;
  const r=(size/2)-8; const cx=size/2,cy=size/2; let cum=0;
  const arcs=segments.map(seg=>{
    const sa=(cum/total)*2*Math.PI-Math.PI/2; cum+=seg.value;
    const ea=(cum/total)*2*Math.PI-Math.PI/2;
    const x1=cx+r*Math.cos(sa),y1=cy+r*Math.sin(sa);
    const x2=cx+r*Math.cos(ea),y2=cy+r*Math.sin(ea);
    return{...seg,path:`M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${seg.value/total>0.5?1:0} 1 ${x2} ${y2} Z`};
  });
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cy} r={r} fill="white"/>
      {arcs.map((arc,i)=><path key={i} d={arc.path} fill={arc.color} opacity={0.9}/>)}
      <circle cx={cx} cy={cy} r={r*0.6} fill="white"/>
    </svg>
  );
}

function BarTrack({ value,max,color }:{ value:number;max:number;color:string }) {
  const p=max>0?(value/max)*100:0;
  return (
    <div style={{ flex:1, height:5, background:'#EBF5FB', borderRadius:99, overflow:'hidden' }}>
      <div style={{ width:`${p}%`, height:'100%', background:color, borderRadius:99, transition:'width 0.8s cubic-bezier(0.4,0,0.2,1)' }}/>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const navigate  = useNavigate();
  const [data, setData]       = useState<DashData|null>(null);
  const [loading, setLoading] = useState(true);
  const [time, setTime]       = useState(new Date());

  const isManager = user?.role === 'manager' || user?.role === 'staff';

  useEffect(() => { const t=setInterval(()=>setTime(new Date()),60000); return ()=>clearInterval(t); }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data:r } = await api.get<DashData>('/reports/executive');
      setData(r);
    } catch {
      try {
        const [reg,asgn,mnt]=await Promise.all([api.get('/reports/registry'),api.get('/reports/assignments'),api.get('/reports/maintenance')]);
        const r=reg.data as any,a=asgn.data as any,m=mnt.data as any;
        setData({ total_assets:r.total, active_assets:r.active, under_maintenance:r.under_maintenance, retired_assets:r.retired,
          total_assignments:a.total_assignments, active_assignments:a.active_assignments, unassigned_assets:(a.currently_unassigned||[]).length,
          total_maintenance_cost:m.total_cost, overdue_schedules:m.overdue_schedules, total_maintenance_logs:m.total_logs,
          by_category:r.by_category||[], by_department:r.by_department||[], by_status:r.by_status||[],
          recent_assets:r.recent_additions||[],
          recent_assignments:(a.most_assigned_assets||[]).slice(0,5).map((x:any)=>({ assignment_id:x.asset_id, asset_name:x.name, asset_code:x.asset_code, room_or_ward:x.current_room||'—', assignment_type:'fresh', assigned_on:'' })),
          overdue_list:m.overdue_list||[], warranty_expiring:r.warranty_expiring||[], cost_by_month:m.cost_by_month||[],
          cost_by_department: [],
          scoped_department: null,
        });
      } catch(e) { console.error('Dashboard load failed',e); }
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:'60vh', flexDirection:'column', gap:16, fontFamily:"'IBM Plex Sans', sans-serif" }}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <div style={{ width:40, height:40, border:'3px solid #E8F4FD', borderTopColor:'#1A73B5', borderRadius:'50%', animation:'spin .8s linear infinite' }}/>
      <p style={{ color:'#5B9BD5', fontSize:14 }}>Loading dashboard…</p>
    </div>
  );

  const totalAssets  =n(data?.total_assets);
  const activeAssets =n(data?.active_assets);
  const maintAssets  =n(data?.under_maintenance);
  const retiredAssets=n(data?.retired_assets);
  const activeRate   =pct(activeAssets,totalAssets);
  const maxCat       =Math.max(...(data?.by_category||[]).map(c=>n(c.count)))||1;
  const maxDept      =Math.max(...(data?.by_department||[]).map(d=>n(d.count)))||1;
  const maxCostDept  =Math.max(...(data?.cost_by_department||[]).map(d=>n(d.total_cost)))||1;
  const scopedDept   = data?.scoped_department || user?.department_name || null;

  const donutData=[
    { value:activeAssets,  color:'#1A73B5', label:'Active'      },
    { value:maintAssets,   color:'#5B9BD5', label:'Maintenance' },
    { value:retiredAssets, color:'#ADD8F0', label:'Retired'     },
  ].filter(d=>d.value>0);

  // Corporate navy/sky blue palette
  const corpColors=['#0D2B55','#1A4F8A','#1A73B5','#3A8FC7','#5B9BD5','#7DB9E8'];

  return (
    <div style={{ fontFamily:"'IBM Plex Sans', sans-serif", minHeight:'100vh', background:'#F0F5FB' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600;700&family=IBM+Plex+Serif:ital,wght@0,500;0,600;1,500;1,600&display=swap');
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
        @keyframes countUp{from{opacity:0;transform:scale(0.85)}to{opacity:1;transform:scale(1)}}
        .du-card{animation:fadeUp .45s ease both}
        .du-card:nth-child(1){animation-delay:.04s}.du-card:nth-child(2){animation-delay:.08s}
        .du-card:nth-child(3){animation-delay:.12s}.du-card:nth-child(4){animation-delay:.16s}
        .du-card:nth-child(5){animation-delay:.20s}.du-card:nth-child(6){animation-delay:.24s}
        .du-nav:hover{background:rgba(26,115,181,0.10)!important;transform:translateY(-1px)}
        .du-row:hover{background:#EBF5FB!important}
        .du-alert:hover{background:rgba(26,115,181,0.05)!important}
        .du-metric-card:hover{transform:translateY(-2px);box-shadow:0 6px 20px rgba(13,43,85,0.14)!important}
        * { box-sizing: border-box; }
      `}</style>

      {/* TOP HEADER */}
      <div style={{
        background:'linear-gradient(135deg, #0D2B55 0%, #1A4F8A 55%, #1A73B5 100%)',
        borderRadius:16, padding:'24px 28px', marginBottom:20,
        position:'relative', overflow:'hidden',
        boxShadow:'0 4px 24px rgba(13,43,85,0.22)',
      }}>
        {/* decorative circles */}
        <div style={{ position:'absolute', top:-60, right:-60, width:280, height:280, borderRadius:'50%', background:'rgba(255,255,255,0.04)', pointerEvents:'none' }}/>
        <div style={{ position:'absolute', bottom:-80, left:60, width:320, height:320, borderRadius:'50%', background:'rgba(255,255,255,0.03)', pointerEvents:'none' }}/>
        {/* subtle grid */}
        <div style={{ position:'absolute', inset:0, backgroundImage:'radial-gradient(circle, rgba(255,255,255,0.06) 1px, transparent 1px)', backgroundSize:'22px 22px', pointerEvents:'none' }}/>

        <div style={{ position:'relative', zIndex:1 }}>
          <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:24, flexWrap:'wrap', gap:12 }}>
            <div>
              {/* Live pill */}
              <div style={{ display:'inline-flex', alignItems:'center', gap:7, marginBottom:10, background:'rgba(255,255,255,0.12)', border:'1px solid rgba(255,255,255,0.20)', borderRadius:100, padding:'4px 12px' }}>
                <div style={{ width:7, height:7, borderRadius:'50%', background:'#7DB9E8', boxShadow:'0 0 6px rgba(125,185,232,0.80)' }}/>
                <span style={{ fontSize:10, color:'rgba(255,255,255,0.85)', fontWeight:600, letterSpacing:'1px', textTransform:'uppercase' }}>Live Overview</span>
              </div>

              <h1 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:30, color:'#fff', margin:'0 0 5px', fontStyle:'italic', letterSpacing:'-0.3px' }}>
                Asset Dashboard
              </h1>

              <p style={{ fontSize:13, color:'rgba(173,216,240,0.85)', margin:0, fontWeight:400 }}>
                {time.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'})} · {time.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}
              </p>

              {isManager && scopedDept && (
                <div style={{ display:'inline-flex', alignItems:'center', gap:6, marginTop:10, background:'rgba(255,255,255,0.12)', border:'1px solid rgba(255,255,255,0.22)', borderRadius:100, padding:'5px 14px' }}>
                  <span style={{ fontSize:12 }}>🏢</span>
                  <span style={{ fontSize:11, color:'rgba(255,255,255,0.90)', fontWeight:600 }}>
                    Scope: <strong>{scopedDept}</strong> department
                  </span>
                </div>
              )}
            </div>

            <button onClick={load} className="du-nav"
              style={{ padding:'8px 14px', background:'rgba(255,255,255,0.12)', border:'1px solid rgba(255,255,255,0.22)', borderRadius:8, color:'rgba(255,255,255,0.90)', fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:'inherit', transition:'all .2s', backdropFilter:'blur(4px)' }}>
              ↻ Refresh
            </button>
          </div>

          {/* Metric cards */}
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(140px, 1fr))', gap:10 }}>
            {[
              { label: isManager && scopedDept ? `${scopedDept} Assets` : 'Total Assets', value:totalAssets, sub:'in registry' },
              { label:'Active',         value:activeAssets,                sub:`${activeRate}% fleet` },
              { label:'In Maintenance', value:maintAssets,                 sub:'being serviced' },
              { label:'Assigned Now',   value:n(data?.active_assignments), sub:'in rooms' },
              { label:'Overdue',        value:n(data?.overdue_schedules),  sub:'need attention', warn: n(data?.overdue_schedules)>0 },
            ].map((m,i)=>(
              <div key={i} className="du-metric-card" style={{
                background: m.warn ? 'rgba(255,193,7,0.15)' : 'rgba(255,255,255,0.12)',
                backdropFilter:'blur(8px)',
                borderRadius:12,
                padding:'14px 16px',
                border:`1px solid ${m.warn ? 'rgba(255,193,7,0.35)' : 'rgba(255,255,255,0.18)'}`,
                transition:'all 0.2s',
                boxShadow:'0 2px 8px rgba(13,43,85,0.10)',
              }}>
                <p style={{ fontSize:10, color: m.warn ? '#FFD54F' : 'rgba(173,216,240,0.75)', fontWeight:700, margin:'0 0 6px', textTransform:'uppercase', letterSpacing:'0.5px' }}>{m.label}</p>
                <p style={{ fontSize:26, fontWeight:700, color: m.warn ? '#FFD54F' : '#fff', margin:'0 0 3px', fontFamily:"'IBM Plex Serif', serif", lineHeight:1, animation:'countUp .6s ease both' }}>{m.value}</p>
                <p style={{ fontSize:10, color: m.warn ? 'rgba(255,213,79,0.75)' : 'rgba(173,216,240,0.60)', margin:0 }}>{m.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ALERTS */}
      {(n(data?.overdue_schedules)>0||(data?.warranty_expiring||[]).length>0) && (
        <div style={{ display:'flex', gap:10, marginBottom:20, flexWrap:'wrap' }}>
          {n(data?.overdue_schedules)>0 && (
            <div style={{ flex:1, minWidth:240, background:'#FFFBF0', border:'1px solid #FFD54F', borderLeft:'4px solid #F59E0B', borderRadius:8, padding:'12px 16px', display:'flex', alignItems:'center', gap:10 }}>
              <span style={{ fontSize:18 }}>⚠️</span>
              <div><p style={{ fontSize:13, fontWeight:600, color:'#7C5A00', margin:0 }}>{n(data?.overdue_schedules)} Overdue Schedule{n(data?.overdue_schedules)>1?'s':''}</p><p style={{ fontSize:11, color:'#A0700A', margin:0 }}>Immediate attention required</p></div>
              <button onClick={()=>navigate('/maintenance')} style={{ marginLeft:'auto', padding:'6px 12px', background:'#F59E0B', color:'white', border:'none', borderRadius:6, fontSize:11, fontWeight:700, cursor:'pointer', fontFamily:'inherit', whiteSpace:'nowrap' }}>View →</button>
            </div>
          )}
          {(data?.warranty_expiring||[]).length>0 && (
            <div style={{ flex:1, minWidth:240, background:'#EBF5FB', border:'1px solid #ADD8F0', borderLeft:'4px solid #1A73B5', borderRadius:8, padding:'12px 16px', display:'flex', alignItems:'center', gap:10 }}>
              <span style={{ fontSize:18 }}>🛡️</span>
              <div><p style={{ fontSize:13, fontWeight:600, color:'#0D2B55', margin:0 }}>{(data?.warranty_expiring||[]).length} Warranty Expiring</p><p style={{ fontSize:11, color:'#1A73B5', margin:0 }}>Within the next 90 days</p></div>
              <button onClick={()=>navigate('/assets')} style={{ marginLeft:'auto', padding:'6px 12px', background:'#1A73B5', color:'white', border:'none', borderRadius:6, fontSize:11, fontWeight:700, cursor:'pointer', fontFamily:'inherit', whiteSpace:'nowrap' }}>View →</button>
            </div>
          )}
        </div>
      )}

      {/* MAIN GRID */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:16, marginBottom:16 }}>

        {/* Fleet Health */}
        <div className="du-card" style={{ background:'white', borderRadius:12, border:'1px solid #D6E8F7', padding:'20px 22px', boxShadow:'0 1px 8px rgba(13,43,85,0.07)' }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:18 }}>
            <div>
              <p style={{ fontSize:10, fontWeight:700, color:'#5B9BD5', textTransform:'uppercase', letterSpacing:'0.8px', margin:'0 0 3px' }}>Fleet Health</p>
              <p style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:19, color:'#0D2B55', margin:0, fontWeight:600 }}>Asset Status</p>
            </div>
            <DonutChart segments={donutData} size={72}/>
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            {[
              { label:'Active',            value:activeAssets,  pct:pct(activeAssets,totalAssets),  color:'#1A73B5' },
              { label:'Under Maintenance', value:maintAssets,   pct:pct(maintAssets,totalAssets),   color:'#5B9BD5' },
              { label:'Retired',           value:retiredAssets, pct:pct(retiredAssets,totalAssets), color:'#ADD8F0' },
            ].map(s=>(
              <div key={s.label} style={{ display:'flex', alignItems:'center', gap:10 }}>
                <div style={{ width:8, height:8, borderRadius:2, background:s.color, flexShrink:0 }}/>
                <span style={{ fontSize:12, color:'#374151', flex:1 }}>{s.label}</span>
                <BarTrack value={s.value} max={totalAssets} color={s.color}/>
                <span style={{ fontSize:12, fontWeight:700, color:'#0D2B55', width:28, textAlign:'right' }}>{s.value}</span>
                <span style={{ fontSize:10, color:'#5B9BD5', width:30, textAlign:'right' }}>{s.pct}%</span>
              </div>
            ))}
          </div>
          <div style={{ marginTop:16, paddingTop:14, borderTop:'1px solid #EBF5FB', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
            <span style={{ fontSize:12, color:'#5B9BD5' }}>Operational rate</span>
            <span style={{ fontSize:20, fontWeight:700, color:activeRate>=80?'#1A73B5':activeRate>=60?'#5B9BD5':'#ADD8F0', fontFamily:"'IBM Plex Serif', serif" }}>{activeRate}%</span>
          </div>
        </div>

        {/* Assignments */}
        <div className="du-card" style={{ background:'white', borderRadius:12, border:'1px solid #D6E8F7', padding:'20px 22px', boxShadow:'0 1px 8px rgba(13,43,85,0.07)' }}>
          <p style={{ fontSize:10, fontWeight:700, color:'#5B9BD5', textTransform:'uppercase', letterSpacing:'0.8px', margin:'0 0 3px' }}>Deployment</p>
          <p style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:19, color:'#0D2B55', margin:'0 0 18px', fontWeight:600 }}>Asset Assignments</p>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:16 }}>
            {[
              { label:'Total Assignments', value:n(data?.total_assignments),     bg:'#EBF5FB', textColor:'#0D2B55' },
              { label:'Active Now',        value:n(data?.active_assignments),     bg:'#E3F1FA', textColor:'#1A4F8A' },
              { label:'Unassigned',        value:n(data?.unassigned_assets),      bg:'#FFF8E7', textColor:'#7C5A00' },
              { label:'Maint. Logs',       value:n(data?.total_maintenance_logs), bg:'#EBF5FB', textColor:'#0D2B55' },
            ].map(m=>(
              <div key={m.label} style={{ background:m.bg, borderRadius:8, padding:'12px 14px', border:`1px solid rgba(26,115,181,0.10)` }}>
                <p style={{ fontSize:10, color:'#5B9BD5', margin:'0 0 5px', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.4px' }}>{m.label}</p>
                <p style={{ fontSize:24, fontWeight:700, color:m.textColor, margin:0, fontFamily:"'IBM Plex Serif', serif" }}>{m.value}</p>
              </div>
            ))}
          </div>
          <div style={{ background:'#EBF5FB', borderRadius:8, padding:'12px 14px', border:'1px solid #D6E8F7' }}>
            <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
              <span style={{ fontSize:12, color:'#5B9BD5' }}>Deployment rate</span>
              <span style={{ fontSize:12, fontWeight:700, color:'#0D2B55' }}>{pct(data?.active_assignments,data?.active_assets)}%</span>
            </div>
            <div style={{ height:6, background:'#D6E8F7', borderRadius:99, overflow:'hidden' }}>
              <div style={{ width:`${pct(data?.active_assignments,data?.active_assets)}%`, height:'100%', background:'linear-gradient(90deg, #0D2B55, #1A73B5)', borderRadius:99, transition:'width .8s' }}/>
            </div>
            <p style={{ fontSize:10, color:'#7DB9E8', margin:'6px 0 0' }}>Active assigned vs total active assets</p>
          </div>
        </div>

        {/* Maintenance */}
        <div className="du-card" style={{ background:'white', borderRadius:12, border:'1px solid #D6E8F7', padding:'20px 22px', boxShadow:'0 1px 8px rgba(13,43,85,0.07)' }}>
          <p style={{ fontSize:10, fontWeight:700, color:'#5B9BD5', textTransform:'uppercase', letterSpacing:'0.8px', margin:'0 0 3px' }}>Maintenance</p>
          <div style={{ display:'flex', alignItems:'baseline', justifyContent:'space-between', marginBottom:16 }}>
            <p style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:19, color:'#0D2B55', margin:0, fontWeight:600 }}>Cost by Department</p>
            <span style={{ fontSize:12, fontWeight:600, color:'#1A73B5' }}>{money(data?.total_maintenance_cost)}</span>
          </div>

          <div style={{ display:'flex', flexDirection:'column', gap:9 }}>
            {(data?.cost_by_department||[]).length === 0 ? (
              <p style={{ fontSize:13, color:'#7DB9E8', textAlign:'center', padding:'20px 0' }}>No maintenance costs recorded</p>
            ) : (data?.cost_by_department||[]).slice(0,6).map((d,i)=>(
              <div key={i} style={{ display:'flex', alignItems:'center', gap:10 }}>
                <div style={{ width:6, height:6, borderRadius:1, background:corpColors[i%corpColors.length], flexShrink:0 }}/>
                <span style={{ fontSize:11, color:'#374151', width:110, flexShrink:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{d.department}</span>
                <div style={{ flex:1, height:5, background:'#EBF5FB', borderRadius:99, overflow:'hidden' }}>
                  <div style={{ width:`${(n(d.total_cost)/maxCostDept)*100}%`, height:'100%', background:corpColors[i%corpColors.length], borderRadius:99, transition:'width 0.8s cubic-bezier(0.4,0,0.2,1)', minWidth: n(d.total_cost)>0?4:0 }}/>
                </div>
                <span style={{ fontSize:11, fontWeight:600, color:'#0D2B55', width:60, textAlign:'right', flexShrink:0 }}>{money(d.total_cost)}</span>
              </div>
            ))}
          </div>

          <div style={{ marginTop:14, paddingTop:12, borderTop:'1px solid #EBF5FB' }}>
            {n(data?.overdue_schedules)>0 ? (
              <div style={{ background:'#FFFBF0', borderRadius:8, padding:'8px 12px', display:'flex', alignItems:'center', gap:8, border:'1px solid #FFD54F' }}>
                <span style={{ fontSize:16 }}>⚠️</span>
                <div><p style={{ fontSize:12, fontWeight:600, color:'#7C5A00', margin:0 }}>{n(data?.overdue_schedules)} overdue</p><p style={{ fontSize:10, color:'#A0700A', margin:0 }}>Action required</p></div>
              </div>
            ) : (
              <div style={{ background:'#EBF5FB', borderRadius:8, padding:'8px 12px', display:'flex', alignItems:'center', gap:8, border:'1px solid #D6E8F7' }}>
                <span style={{ fontSize:16 }}>✅</span>
                <p style={{ fontSize:12, fontWeight:600, color:'#0D2B55', margin:0 }}>All schedules on track</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SECOND ROW */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginBottom:16 }}>
        <div className="du-card" style={{ background:'white', borderRadius:12, border:'1px solid #D6E8F7', padding:'20px 22px', boxShadow:'0 1px 8px rgba(13,43,85,0.07)' }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
            <div>
              <p style={{ fontSize:10, fontWeight:700, color:'#5B9BD5', textTransform:'uppercase', letterSpacing:'0.8px', margin:'0 0 3px' }}>Inventory</p>
              <p style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:19, color:'#0D2B55', margin:0, fontWeight:600 }}>By Category</p>
            </div>
            <button onClick={()=>navigate('/assets')} style={{ fontSize:12, color:'#1A73B5', background:'#EBF5FB', border:'1px solid #D6E8F7', borderRadius:6, padding:'5px 12px', cursor:'pointer', fontFamily:'inherit', fontWeight:600 }}>View all →</button>
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            {(data?.by_category||[]).slice(0,6).map((c,i)=>(
              <div key={i} style={{ display:'flex', alignItems:'center', gap:10 }}>
                <div style={{ width:26, height:26, borderRadius:6, background:`${corpColors[i%corpColors.length]}18`, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>
                  <div style={{ width:7, height:7, borderRadius:1, background:corpColors[i%corpColors.length] }}/>
                </div>
                <span style={{ fontSize:12, color:'#374151', flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{c.category}</span>
                <BarTrack value={n(c.count)} max={maxCat} color={corpColors[i%corpColors.length]}/>
                <span style={{ fontSize:13, fontWeight:700, color:'#0D2B55', width:24, textAlign:'right', flexShrink:0 }}>{c.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="du-card" style={{ background:'white', borderRadius:12, border:'1px solid #D6E8F7', padding:'20px 22px', boxShadow:'0 1px 8px rgba(13,43,85,0.07)' }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:16 }}>
            <div>
              <p style={{ fontSize:10, fontWeight:700, color:'#5B9BD5', textTransform:'uppercase', letterSpacing:'0.8px', margin:'0 0 3px' }}>Allocation</p>
              <p style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:19, color:'#0D2B55', margin:0, fontWeight:600 }}>
                {isManager && scopedDept ? `${scopedDept} Dept.` : 'By Department'}
              </p>
            </div>
            <button onClick={()=>navigate('/reports')} style={{ fontSize:12, color:'#1A73B5', background:'#EBF5FB', border:'1px solid #D6E8F7', borderRadius:6, padding:'5px 12px', cursor:'pointer', fontFamily:'inherit', fontWeight:600 }}>Full report →</button>
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:10 }}>
            {(data?.by_department||[]).slice(0,6).map((d,i)=>(
              <div key={i} style={{ display:'flex', alignItems:'center', gap:10 }}>
                <span style={{ fontSize:11, color:'#5B9BD5', width:120, flexShrink:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{d.department}</span>
                <BarTrack value={n(d.count)} max={maxDept} color={corpColors[i%corpColors.length]}/>
                <span style={{ fontSize:13, fontWeight:700, color:'#0D2B55', width:24, textAlign:'right', flexShrink:0 }}>{d.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* BOTTOM ROW */}
      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:16 }}>
        <div className="du-card" style={{ background:'white', borderRadius:12, border:'1px solid #D6E8F7', padding:'20px 22px', boxShadow:'0 1px 8px rgba(13,43,85,0.07)' }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:14 }}>
            <p style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:17, color:'#0D2B55', margin:0, fontWeight:600 }}>Recent Additions</p>
            <button onClick={()=>navigate('/assets')} style={{ fontSize:11, color:'#1A73B5', background:'none', border:'none', cursor:'pointer', fontFamily:'inherit', fontWeight:700 }}>See all →</button>
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:0 }}>
            {(data?.recent_assets||[]).slice(0,5).map((a,i)=>(
              <div key={i} className="du-row" style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 8px', borderRadius:7, transition:'background .12s', cursor:'default' }}>
                <div style={{ width:32, height:32, borderRadius:7, background:'#EBF5FB', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, border:'1px solid #D6E8F7' }}>
                  <span style={{ fontSize:14 }}>🔬</span>
                </div>
                <div style={{ flex:1, overflow:'hidden' }}>
                  <p style={{ fontSize:12, fontWeight:600, color:'#0D2B55', margin:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{a.name}</p>
                  <p style={{ fontSize:10, color:'#7DB9E8', margin:0 }}>{a.category_name||'—'}</p>
                </div>
                <div style={{ width:6, height:6, borderRadius:1, background:'#1A73B5', flexShrink:0 }}/>
              </div>
            ))}
            {(data?.recent_assets||[]).length===0 && <p style={{ fontSize:13, color:'#7DB9E8', textAlign:'center', padding:'20px 0' }}>No assets yet</p>}
          </div>
        </div>

        <div className="du-card" style={{ background:'white', borderRadius:12, border:'1px solid #D6E8F7', padding:'20px 22px', boxShadow:'0 1px 8px rgba(13,43,85,0.07)' }}>
          <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:14 }}>
            <p style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:17, color:'#0D2B55', margin:0, fontWeight:600 }}>Overdue Maintenance</p>
            <button onClick={()=>navigate('/maintenance')} style={{ fontSize:11, color:'#C0392B', background:'none', border:'none', cursor:'pointer', fontFamily:'inherit', fontWeight:700 }}>Act now →</button>
          </div>
          {(data?.overdue_list||[]).length===0 ? (
            <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', height:120, gap:8 }}>
              <span style={{ fontSize:28 }}>✅</span>
              <p style={{ fontSize:13, color:'#1A73B5', fontWeight:600, margin:0 }}>All schedules on track</p>
            </div>
          ) : (
            <div style={{ display:'flex', flexDirection:'column', gap:0 }}>
              {(data?.overdue_list||[]).slice(0,5).map((o,i)=>(
                <div key={i} className="du-alert" style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 8px', borderRadius:7, transition:'background .12s' }}>
                  <div style={{ width:32, height:32, borderRadius:7, background:'#FEF2F2', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}><span style={{ fontSize:14 }}>🔧</span></div>
                  <div style={{ flex:1, overflow:'hidden' }}>
                    <p style={{ fontSize:12, fontWeight:600, color:'#0D2B55', margin:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{o.asset_name}</p>
                    <p style={{ fontSize:10, color:'#5B9BD5', margin:0 }}>{o.maintenance_type}</p>
                  </div>
                  <span style={{ fontSize:10, fontWeight:700, background:'#FEF2F2', color:'#C0392B', padding:'2px 7px', borderRadius:4, flexShrink:0, border:'1px solid #FECACA' }}>{o.days_overdue}d</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick Actions — dark navy card */}
        <div className="du-card" style={{ background:'linear-gradient(160deg, #0D2B55 0%, #1A4F8A 100%)', borderRadius:12, padding:'20px 22px', border:'none', boxShadow:'0 4px 20px rgba(13,43,85,0.28)' }}>
          <p style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:17, color:'#fff', margin:'0 0 4px', fontStyle:'italic' }}>Quick Actions</p>
          <p style={{ fontSize:11, color:'rgba(125,185,232,0.55)', margin:'0 0 16px' }}>Jump to key workflows</p>
          <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
            {[
              { label:'Register New Asset', path:'/assets',      bg:'rgba(255,255,255,0.10)', border:'rgba(255,255,255,0.16)' },
              { label:'Assign to Room',     path:'/assignments',  bg:'rgba(91,155,213,0.15)', border:'rgba(91,155,213,0.24)' },
              { label:'Log Maintenance',    path:'/maintenance',  bg:'rgba(91,155,213,0.12)', border:'rgba(91,155,213,0.20)' },
              { label:'View Full Reports',  path:'/reports',      bg:'rgba(173,216,240,0.10)', border:'rgba(173,216,240,0.18)' },
            ].map(a=>(
              <button key={a.path} onClick={()=>navigate(a.path)}
                style={{ display:'flex', alignItems:'center', padding:'10px 14px', background:a.bg, border:`1px solid ${a.border}`, borderRadius:8, color:'#fff', fontSize:13, fontWeight:600, cursor:'pointer', fontFamily:'inherit', textAlign:'left', transition:'all .2s' }}
                onMouseEnter={e=>{ e.currentTarget.style.transform='translateX(4px)'; e.currentTarget.style.background='rgba(255,255,255,0.16)'; }}
                onMouseLeave={e=>{ e.currentTarget.style.transform='none'; e.currentTarget.style.background=a.bg; }}>
                {a.label}<span style={{ marginLeft:'auto', opacity:0.45, fontSize:16 }}>→</span>
              </button>
            ))}
          </div>
          <div style={{ marginTop:16, paddingTop:14, borderTop:'1px solid rgba(255,255,255,0.10)' }}>
            <p style={{ fontSize:12, color:'rgba(255,255,255,0.35)', margin:0 }}>
              Logged in as <span style={{ color:'rgba(255,255,255,0.80)', fontWeight:600 }}>{user?.name}</span>
              <span style={{ background:'rgba(91,155,213,0.22)', color:'rgba(173,216,240,0.80)', fontSize:10, padding:'2px 7px', borderRadius:4, marginLeft:6, textTransform:'capitalize' }}>{user?.role}</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}