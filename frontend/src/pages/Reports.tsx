import { useEffect, useState, useCallback } from 'react';
import api from '../api/axios';

interface RegistryStats {
  total:string; active:string; under_maintenance:string; retired:string;
  by_category:{category:string;count:string}[]; by_department:{department:string;count:string}[];
  by_status:{status:string;count:string}[];
  recent_additions:{asset_id:number;asset_code:string;name:string;category_name:string;department:string;status:string;created_at:string}[];
  warranty_expiring:{asset_id:number;asset_code:string;name:string;warranty_expiry:string;department:string}[];
}
interface AssignmentStats {
  total_assignments:string; active_assignments:string; total_reassignments:string;
  most_assigned_assets:{asset_id:number;asset_code:string;name:string;total_assignments:string;current_room:string}[];
  most_active_rooms:{room_or_ward:string;total_assignments:string;current_assets:string}[];
  assignment_timeline:{month:string;fresh:string;reassignment:string}[];
  currently_unassigned:{asset_id:number;asset_code:string;name:string;category_name:string;department:string;status:string}[];
}
interface MaintenanceStats {
  total_logs:string; total_cost:string; avg_cost:string; overdue_schedules:string;
  cost_by_month:{month:string;cost:string}[];
  cost_by_category:{category:string;total_cost:string;count:string}[];
  top_maintained_assets:{asset_id:number;asset_code:string;name:string;maintenance_count:string;total_cost:string}[];
  overdue_list:{schedule_id:number;asset_name:string;asset_code:string;maintenance_type:string;next_due_date:string;days_overdue:string}[];
  recent_logs:{log_id:number;asset_name:string;asset_code:string;performed_on:string;description:string;cost:string;performed_by:string}[];
}
type Tab='registry'|'assignments'|'maintenance';

const n=(v:any)=>Number(v)||0;
const pct=(a:any,t:any)=>`${Math.round((n(a)/(n(t)||1))*100)}%`;
const money=(v:any)=>`₹${n(v).toLocaleString('en-IN',{maximumFractionDigits:0})}`;
const date=(d?:string)=>{ if(!d) return '—'; try{return new Date(d).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})}catch{return d}};

const statusStyle=(s:string):React.CSSProperties => {
  const map:Record<string,React.CSSProperties>={
    active:{background:'#EBF5FB',color:'#1A4F8A',border:'1px solid #D6E8F7'},
    under_maintenance:{background:'#FFFBF0',color:'#7C5A00',border:'1px solid #FFD54F'},
    retired:{background:'#FEF2F2',color:'#C0392B',border:'1px solid #FECACA'},
  };
  return{padding:'3px 10px',borderRadius:5,fontSize:11,fontWeight:700,...(map[s]||{background:'#EBF5FB',color:'#1A73B5',border:'1px solid #D6E8F7'})};
};

const corpCols=['#0D2B55','#1A4F8A','#1A73B5','#3A8FC7','#5B9BD5','#7DB9E8','#ADD8F0'];

function BarViz({ data,labelKey,valueKey,color='#1A73B5' }:{ data:any[];labelKey:string;valueKey:string;color?:string }) {
  if(!data||data.length===0) return <p style={{ color:'#7DB9E8', fontSize:13, padding:'20px 0' }}>No data yet</p>;
  const max=Math.max(...data.map(d=>n(d[valueKey])))||1;
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
      {data.slice(0,8).map((d,i)=>(
        <div key={i} style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ width:120, fontSize:11, color:'#5B9BD5', textAlign:'right', flexShrink:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{d[labelKey]}</div>
          <div style={{ flex:1, background:'#EBF5FB', borderRadius:3, height:20, position:'relative', overflow:'hidden' }}>
            <div style={{ width:`${(n(d[valueKey])/max)*100}%`, background:color, height:'100%', borderRadius:3, transition:'width 0.6s ease', minWidth:n(d[valueKey])>0?4:0 }}/>
          </div>
          <div style={{ width:30, fontSize:11, fontWeight:700, color:'#0D2B55', flexShrink:0 }}>{d[valueKey]}</div>
        </div>
      ))}
    </div>
  );
}

function PieViz({ data,labelKey,valueKey }:{ data:any[];labelKey:string;valueKey:string }) {
  if(!data||data.length===0) return <p style={{ color:'#7DB9E8', fontSize:13 }}>No data yet</p>;
  const total=data.reduce((s,d)=>s+n(d[valueKey]),0)||1;
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
      {data.map((d,i)=>(
        <div key={i} style={{ display:'flex', alignItems:'center', gap:10 }}>
          <div style={{ width:8, height:8, borderRadius:2, background:corpCols[i%corpCols.length], flexShrink:0 }}/>
          <div style={{ flex:1, fontSize:12, color:'#374151', textTransform:'capitalize' }}>{String(d[labelKey]).replace('_',' ')}</div>
          <div style={{ fontSize:12, fontWeight:700, color:'#0D2B55' }}>{d[valueKey]}</div>
          <div style={{ fontSize:11, color:'#5B9BD5', width:36, textAlign:'right' }}>{Math.round((n(d[valueKey])/total)*100)}%</div>
        </div>
      ))}
    </div>
  );
}

const Card=({ children,style }:{ children:React.ReactNode;style?:React.CSSProperties })=>(
  <div style={{ background:'white', borderRadius:12, border:'1px solid #D6E8F7', padding:'20px 22px', boxShadow:'0 1px 8px rgba(13,43,85,0.06)', ...style }}>{children}</div>
);

const KpiCard=({ label,value,sub,color }:{ label:string;value:string|number;sub?:string;color:string })=>(
  <Card style={{ position:'relative', overflow:'hidden' }}>
    <div style={{ position:'absolute', top:0, right:0, width:60, height:60, background:`${color}10`, borderRadius:'0 12px 0 60px' }}/>
    <p style={{ fontSize:10, fontWeight:700, color:'#5B9BD5', textTransform:'uppercase', letterSpacing:'0.8px', margin:'0 0 10px' }}>{label}</p>
    <p style={{ fontSize:30, fontWeight:700, color:'#0D2B55', margin:'0 0 4px', fontFamily:"'IBM Plex Serif', serif" }}>{value}</p>
    {sub && <p style={{ fontSize:11, color:'#7DB9E8', margin:0 }}>{sub}</p>}
  </Card>
);

const Th=({ children }:{ children:React.ReactNode })=>(
  <th style={{ textAlign:'left', padding:'10px 14px', fontSize:11, fontWeight:700, color:'#1A4F8A', textTransform:'uppercase', letterSpacing:'0.6px', borderBottom:'2px solid #D6E8F7', background:'#F4F9FD', whiteSpace:'nowrap' }}>{children}</th>
);
const Td=({ children,style }:{ children:React.ReactNode;style?:React.CSSProperties })=>(
  <td style={{ padding:'11px 14px', fontSize:13, borderBottom:'1px solid #EBF5FB', color:'#374151', ...style }}>{children}</td>
);
const Code=({ v }:{ v:string })=>(
  <span style={{ fontFamily:'monospace', fontSize:11, background:'#EBF5FB', color:'#1A4F8A', padding:'2px 7px', borderRadius:4, fontWeight:700, border:'1px solid #D6E8F7' }}>{v}</span>
);
const Table=({ heads,children }:{ heads:string[];children:React.ReactNode })=>(
  <div style={{ background:'white', borderRadius:12, border:'1px solid #D6E8F7', overflow:'hidden', boxShadow:'0 1px 8px rgba(13,43,85,0.05)' }}>
    <div style={{ overflowX:'auto' }}><table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}><thead><tr>{heads.map(h=><Th key={h}>{h}</Th>)}</tr></thead><tbody>{children}</tbody></table></div>
  </div>
);
const SecHead=({ title,sub }:{ title:string;sub?:string })=>(
  <div style={{ marginBottom:12 }}>
    <h3 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:18, color:'#0D2B55', margin:'0 0 2px', fontStyle:'italic' }}>{title}</h3>
    {sub && <p style={{ fontSize:12, color:'#7DB9E8', margin:0 }}>{sub}</p>}
  </div>
);
const exportCSV=(rows:any[],filename:string)=>{
  if(!rows?.length) return;
  const keys=Object.keys(rows[0]);
  const csv=[keys.join(','),...rows.map(r=>keys.map(k=>`"${r[k]??''}"`).join(','))].join('\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download=`${filename}.csv`; a.click();
};

export default function Reports() {
  const [tab, setTab]                 = useState<Tab>('registry');
  const [loading, setLoading]         = useState(true);
  const [error, setError]             = useState('');
  const [registry, setRegistry]       = useState<RegistryStats|null>(null);
  const [assignments, setAssignments] = useState<AssignmentStats|null>(null);
  const [maintenance, setMaintenance] = useState<MaintenanceStats|null>(null);

  const load=useCallback(async()=>{
    setLoading(true); setError('');
    try {
      const [r,a,m]=await Promise.all([api.get<RegistryStats>('/reports/registry'),api.get<AssignmentStats>('/reports/assignments'),api.get<MaintenanceStats>('/reports/maintenance')]);
      setRegistry(r.data); setAssignments(a.data); setMaintenance(m.data);
    } catch(e:any) { setError(e?.response?.data?.message||e?.message||'Failed to load'); }
    finally { setLoading(false); }
  },[]);
  useEffect(()=>{ load(); },[load]);

  if(loading) return (
    <div style={{ fontFamily:"'IBM Plex Sans', sans-serif", padding:40, textAlign:'center' }}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <div style={{ width:36, height:36, border:'3px solid #EBF5FB', borderTopColor:'#1A73B5', borderRadius:'50%', animation:'spin .8s linear infinite', margin:'0 auto 16px' }}/>
      <p style={{ color:'#5B9BD5' }}>Loading reports…</p>
    </div>
  );

  if(error) return (
    <div style={{ fontFamily:"'IBM Plex Sans', sans-serif", padding:40, textAlign:'center' }}>
      <p style={{ color:'#C0392B', fontWeight:700, marginBottom:8 }}>Error loading reports</p>
      <p style={{ color:'#5B9BD5', fontSize:13, marginBottom:16, fontFamily:'monospace', background:'#EBF5FB', padding:'8px 14px', borderRadius:8, display:'inline-block', border:'1px solid #D6E8F7' }}>{error}</p><br/>
      <button onClick={load} style={{ padding:'10px 22px', background:'linear-gradient(135deg,#0D2B55,#1A73B5)', color:'white', border:'none', borderRadius:9, fontSize:13, fontWeight:700, cursor:'pointer', boxShadow:'0 4px 14px rgba(13,43,85,0.22)' }}>Retry</button>
    </div>
  );

  return (
    <div style={{ fontFamily:"'IBM Plex Sans', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600;700&family=IBM+Plex+Serif:ital,wght@0,500;0,600;1,500;1,600&display=swap');
        .rr:hover{background:#F4F9FD!important}
        .rtab{border:none;cursor:pointer;font-family:inherit;transition:all .18s}
        .rtab:hover{background:rgba(26,115,181,0.08)!important}
      `}</style>

      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:24 }}>
        <div>
          <h1 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:27, color:'#0D2B55', margin:'0 0 4px', fontStyle:'italic' }}>Reports & Analytics</h1>
          <p style={{ color:'#5B9BD5', fontSize:14, margin:0 }}>Asset registry, assignments, and maintenance insights</p>
        </div>
        <button onClick={load}
          style={{ display:'flex', alignItems:'center', gap:7, background:'white', color:'#1A4F8A', border:'1.5px solid #D6E8F7', borderRadius:9, padding:'9px 16px', fontSize:13, fontWeight:600, cursor:'pointer', fontFamily:'inherit', transition:'all 0.2s' }}
          onMouseEnter={e=>{ e.currentTarget.style.borderColor='#1A73B5'; e.currentTarget.style.background='#EBF5FB'; }}
          onMouseLeave={e=>{ e.currentTarget.style.borderColor='#D6E8F7'; e.currentTarget.style.background='white'; }}>
          ↻ Refresh
        </button>
      </div>

      <div style={{ display:'flex', gap:2, marginBottom:24, background:'#EBF5FB', borderRadius:10, padding:4, width:'fit-content', border:'1px solid #D6E8F7' }}>
        {([{key:'registry',label:'Asset Registry'},{key:'assignments',label:'Assignments'},{key:'maintenance',label:'Maintenance'}] as const).map(t=>(
          <button key={t.key} className="rtab" onClick={()=>setTab(t.key)}
            style={{ padding:'9px 18px', borderRadius:8, fontSize:13, fontWeight:600, background:tab===t.key?'white':'transparent', color:tab===t.key?'#0D2B55':'#5B9BD5', boxShadow:tab===t.key?'0 1px 4px rgba(13,43,85,0.12)':'none' }}>
            {t.label}
          </button>
        ))}
      </div>

      {tab==='registry' && registry && (
        <div style={{ display:'flex', flexDirection:'column', gap:24 }}>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))', gap:16 }}>
            <KpiCard label="Total Assets"      value={n(registry.total)}             color="#0D2B55"/>
            <KpiCard label="Active"            value={n(registry.active)}            color="#1A73B5" sub={pct(registry.active,registry.total)+' of total'}/>
            <KpiCard label="Under Maintenance" value={n(registry.under_maintenance)} color="#F59E0B" sub={pct(registry.under_maintenance,registry.total)+' of total'}/>
            <KpiCard label="Retired"           value={n(registry.retired)}           color="#C0392B" sub={pct(registry.retired,registry.total)+' of total'}/>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
            <Card><p style={{ fontSize:13, fontWeight:700, color:'#0D2B55', margin:'0 0 16px' }}>Assets by Category</p><BarViz data={registry.by_category} labelKey="category" valueKey="count" color="#0D2B55"/></Card>
            <Card><p style={{ fontSize:13, fontWeight:700, color:'#0D2B55', margin:'0 0 16px' }}>Status Distribution</p><PieViz data={registry.by_status} labelKey="status" valueKey="count"/></Card>
            <Card><p style={{ fontSize:13, fontWeight:700, color:'#0D2B55', margin:'0 0 16px' }}>Assets by Department</p><BarViz data={registry.by_department} labelKey="department" valueKey="count" color="#1A73B5"/></Card>
            <Card>
              <p style={{ fontSize:13, fontWeight:700, color:'#0D2B55', margin:'0 0 4px' }}>Warranty Expiring Soon</p>
              <p style={{ fontSize:11, color:'#7DB9E8', margin:'0 0 14px' }}>Within 90 days</p>
              {(registry.warranty_expiring||[]).length===0
                ? <p style={{ color:'#1A73B5', fontSize:13, fontWeight:700 }}>✓ All warranties are current</p>
                : (registry.warranty_expiring||[]).map((a,i)=>(
                  <div key={i} style={{ display:'flex', justifyContent:'space-between', padding:'8px 12px', background:'#FFFBF0', borderRadius:7, border:'1px solid #FFD54F', marginBottom:6 }}>
                    <div><div style={{ fontWeight:700, fontSize:12, color:'#0D2B55' }}>{a.name}</div><Code v={a.asset_code}/></div>
                    <div style={{ fontSize:11, fontWeight:700, color:'#7C5A00' }}>{date(a.warranty_expiry)}</div>
                  </div>
                ))}
            </Card>
          </div>
          <div>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
              <SecHead title="Recently Added Assets" sub="Latest 10 assets"/>
              <button onClick={()=>exportCSV(registry.recent_additions,'recent-assets')} style={{ padding:'7px 14px', borderRadius:7, border:'1px solid #D6E8F7', background:'white', fontSize:12, cursor:'pointer', fontFamily:'inherit', color:'#5B9BD5', transition:'all 0.2s' }} onMouseEnter={e=>e.currentTarget.style.color='#0D2B55'} onMouseLeave={e=>e.currentTarget.style.color='#5B9BD5'}>↓ Export CSV</button>
            </div>
            <Table heads={['Code','Name','Category','Department','Status','Added On']}>
              {(registry.recent_additions||[]).length===0 ? <tr><td colSpan={6} style={{ padding:40, textAlign:'center', color:'#7DB9E8' }}>No assets yet</td></tr>
                : registry.recent_additions.map((a,i)=>(
                <tr key={i} className="rr" style={{ transition:'background .12s' }}>
                  <Td><Code v={a.asset_code}/></Td>
                  <Td style={{ fontWeight:700, color:'#0D2B55' }}>{a.name}</Td>
                  <Td>{a.category_name||'—'}</Td>
                  <Td>{a.department||'—'}</Td>
                  <Td><span style={statusStyle(a.status)}>{a.status.replace('_',' ')}</span></Td>
                  <Td>{date(a.created_at)}</Td>
                </tr>
              ))}
            </Table>
          </div>
        </div>
      )}

      {tab==='assignments' && assignments && (
        <div style={{ display:'flex', flexDirection:'column', gap:24 }}>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))', gap:16 }}>
            <KpiCard label="Total Assignments"   value={n(assignments.total_assignments)}  color="#0D2B55"/>
            <KpiCard label="Currently Active"    value={n(assignments.active_assignments)} color="#1A73B5" sub="in a room now"/>
            <KpiCard label="Total Reassignments" value={n(assignments.total_reassignments)} color="#1A4F8A" sub="room-to-room"/>
            <KpiCard label="Unassigned"          value={(assignments.currently_unassigned||[]).length} color="#F59E0B" sub="no current room"/>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
            <Card><p style={{ fontSize:13, fontWeight:700, color:'#0D2B55', margin:'0 0 16px' }}>Most Active Rooms</p><BarViz data={assignments.most_active_rooms||[]} labelKey="room_or_ward" valueKey="total_assignments" color="#1A73B5"/></Card>
            <Card><p style={{ fontSize:13, fontWeight:700, color:'#0D2B55', margin:'0 0 16px' }}>Assignment Timeline (6 months)</p><BarViz data={assignments.assignment_timeline||[]} labelKey="month" valueKey="fresh" color="#0D2B55"/></Card>
          </div>
          <div>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
              <SecHead title="Most Assigned Assets"/>
              <button onClick={()=>exportCSV(assignments.most_assigned_assets,'most-assigned')} style={{ padding:'7px 14px', borderRadius:7, border:'1px solid #D6E8F7', background:'white', fontSize:12, cursor:'pointer', fontFamily:'inherit', color:'#5B9BD5' }}>↓ Export CSV</button>
            </div>
            <Table heads={['Code','Asset Name','Total Assignments','Current Room']}>
              {(assignments.most_assigned_assets||[]).length===0 ? <tr><td colSpan={4} style={{ padding:40, textAlign:'center', color:'#7DB9E8' }}>No data yet</td></tr>
                : assignments.most_assigned_assets.map((a,i)=>(
                <tr key={i} className="rr" style={{ transition:'background .12s' }}>
                  <Td><Code v={a.asset_code}/></Td>
                  <Td style={{ fontWeight:700, color:'#0D2B55' }}>{a.name}</Td>
                  <Td><span style={{ fontWeight:800, fontSize:15, color:'#0D2B55' }}>{a.total_assignments}</span></Td>
                  <Td>{a.current_room||<span style={{ color:'#CBD5E1' }}>Unassigned</span>}</Td>
                </tr>
              ))}
            </Table>
          </div>
          {(assignments.currently_unassigned||[]).length>0 && (
            <div>
              <SecHead title="Currently Unassigned Assets" sub="Active assets with no room assignment"/>
              <Table heads={['Code','Name','Category','Department','Status']}>
                {assignments.currently_unassigned.map((a,i)=>(
                  <tr key={i} className="rr" style={{ transition:'background .12s' }}>
                    <Td><Code v={a.asset_code}/></Td>
                    <Td style={{ fontWeight:700, color:'#0D2B55' }}>{a.name}</Td>
                    <Td>{a.category_name||'—'}</Td>
                    <Td>{a.department||'—'}</Td>
                    <Td><span style={statusStyle(a.status)}>{a.status.replace('_',' ')}</span></Td>
                  </tr>
                ))}
              </Table>
            </div>
          )}
        </div>
      )}

      {tab==='maintenance' && maintenance && (
        <div style={{ display:'flex', flexDirection:'column', gap:24 }}>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))', gap:16 }}>
            <KpiCard label="Total Logs"        value={n(maintenance.total_logs)}        color="#0D2B55"/>
            <KpiCard label="Total Cost"        value={money(maintenance.total_cost)}    color="#1A73B5" sub="all maintenance spend"/>
            <KpiCard label="Average Cost"      value={money(maintenance.avg_cost)}      color="#1A4F8A" sub="per event"/>
            <KpiCard label="Overdue Schedules" value={n(maintenance.overdue_schedules)} color="#C0392B" sub="need attention"/>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
            <Card><p style={{ fontSize:13, fontWeight:700, color:'#0D2B55', margin:'0 0 16px' }}>Monthly Cost Trend</p><BarViz data={maintenance.cost_by_month||[]} labelKey="month" valueKey="cost" color="#1A73B5"/></Card>
            <Card><p style={{ fontSize:13, fontWeight:700, color:'#0D2B55', margin:'0 0 16px' }}>Cost by Category</p><BarViz data={maintenance.cost_by_category||[]} labelKey="category" valueKey="total_cost" color="#1A4F8A"/></Card>
          </div>
          {(maintenance.overdue_list||[]).length>0 && (
            <div>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
                <SecHead title="Overdue Maintenance" sub="Schedules past their due date"/>
                <span style={{ fontSize:11, fontWeight:700, background:'#FEF2F2', color:'#C0392B', padding:'3px 10px', borderRadius:5, border:'1px solid #FECACA' }}>⚠ {maintenance.overdue_list.length} overdue</span>
              </div>
              <Table heads={['Asset','Type','Due Date','Days Overdue']}>
                {maintenance.overdue_list.map((o,i)=>(
                  <tr key={i} className="rr" style={{ transition:'background .12s', background:'rgba(192,57,43,0.02)' }}>
                    <Td><div style={{ fontWeight:700, color:'#0D2B55', marginBottom:2 }}>{o.asset_name}</div><Code v={o.asset_code}/></Td>
                    <Td style={{ fontWeight:500, color:'#374151' }}>{o.maintenance_type}</Td>
                    <Td style={{ color:'#C0392B', fontWeight:500 }}>{date(o.next_due_date)}</Td>
                    <Td><span style={{ background:'#FEF2F2', color:'#C0392B', border:'1px solid #FECACA', padding:'3px 10px', borderRadius:4, fontSize:11, fontWeight:700 }}>{o.days_overdue}d</span></Td>
                  </tr>
                ))}
              </Table>
            </div>
          )}
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:16 }}>
            <div>
              <SecHead title="Most Maintained Assets" sub="By total count"/>
              <Table heads={['Asset','Events','Total Cost']}>
                {(maintenance.top_maintained_assets||[]).length===0 ? <tr><td colSpan={3} style={{ padding:32, textAlign:'center', color:'#7DB9E8' }}>No data</td></tr>
                  : maintenance.top_maintained_assets.map((a,i)=>(
                  <tr key={i} className="rr" style={{ transition:'background .12s' }}>
                    <Td><div style={{ fontWeight:700, color:'#0D2B55', marginBottom:2 }}>{a.name}</div><Code v={a.asset_code}/></Td>
                    <Td style={{ fontWeight:800, color:'#0D2B55', fontSize:15 }}>{a.maintenance_count}</Td>
                    <Td style={{ fontWeight:700, color:'#374151' }}>{money(a.total_cost)}</Td>
                  </tr>
                ))}
              </Table>
            </div>
            <div>
              <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:12 }}>
                <SecHead title="Recent Maintenance" sub="Latest activities"/>
                <button onClick={()=>exportCSV(maintenance.recent_logs,'maintenance-logs')} style={{ padding:'7px 14px', borderRadius:7, border:'1px solid #D6E8F7', background:'white', fontSize:12, cursor:'pointer', fontFamily:'inherit', color:'#5B9BD5' }}>↓ Export</button>
              </div>
              <Table heads={['Asset','Date','Cost','By']}>
                {(maintenance.recent_logs||[]).length===0 ? <tr><td colSpan={4} style={{ padding:32, textAlign:'center', color:'#7DB9E8' }}>No logs yet</td></tr>
                  : maintenance.recent_logs.map((l,i)=>(
                  <tr key={i} className="rr" style={{ transition:'background .12s' }}>
                    <Td><div style={{ fontWeight:700, color:'#0D2B55', marginBottom:2, fontSize:12 }}>{l.asset_name}</div><Code v={l.asset_code}/></Td>
                    <Td style={{ whiteSpace:'nowrap' }}>{date(l.performed_on)}</Td>
                    <Td style={{ fontWeight:700, color:'#374151' }}>{l.cost?money(l.cost):'—'}</Td>
                    <Td>{l.performed_by}</Td>
                  </tr>
                ))}
              </Table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}