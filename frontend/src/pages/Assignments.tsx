import { useEffect, useState, useCallback } from 'react';
import { Plus, X, Search, MapPin, Clock, ArrowRight, Package, RotateCcw, History, Building2, ChevronDown, AlertTriangle, CheckCircle2 } from 'lucide-react';
import api from '../api/axios';
import { Assignment, Asset, AssetLocationHistory, RoomHistory, RoomSummary, HospitalRoom } from '../types/index';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

type Tab='ledger'|'asset'|'room';
interface AssignForm { asset_id:string; room_or_ward:string; assigned_on:string; notes:string; }

const fmt=(d?:string)=>{ if(!d) return '—'; return new Date(d).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}); };

const daysText = (days?: number) => {
  if (days === undefined || days === null) return null;
  return <span style={{ fontSize:13, color:'#374151' }}>{Number(days)}d</span>;
};

const typeText = ({ type }: { type: string }) => (
  <span style={{ fontSize:13, color:'#374151' }}>
    {type === 'fresh' ? 'Fresh' : 'Reassigned'}
  </span>
);

const statusText = ({ active }: { active: boolean }) => (
  <span style={{ fontSize:13, color: active ? '#1A73B5' : '#6b7280', fontWeight:500 }}>
    {active ? 'Active' : 'Vacated'}
  </span>
);

const inp: React.CSSProperties = {
  width:'100%', padding:'10px 14px',
  border:'1.5px solid #D6E8F7',
  borderRadius:8, fontSize:13, fontFamily:'inherit', outline:'none',
  background:'white', color:'#0D2B55', boxSizing:'border-box',
  transition:'border-color 0.2s, box-shadow 0.2s',
};

const label=(text:string,required=false)=>(
  <label style={{ display:'block', fontSize:12, fontWeight:600, color:'#0D2B55', marginBottom:6 }}>
    {text}{required&&<span style={{ color:'#C0392B', marginLeft:2 }}>*</span>}
  </label>
);

function Timeline({ history }:{ history:Assignment[] }) {
  if(history.length===0) return (
    <div style={{ textAlign:'center', padding:'48px 20px', color:'#7DB9E8' }}>
      <History size={32} style={{ margin:'0 auto 12px', display:'block', opacity:0.4 }}/>
      <p style={{ fontSize:14, fontWeight:500, margin:'0 0 4px', color:'#1A4F8A' }}>No history found</p>
      <p style={{ fontSize:12 }}>This asset has not been assigned to any room yet.</p>
    </div>
  );
  return (
    <div style={{ position:'relative', paddingLeft:28 }}>
      <div style={{ position:'absolute', left:9, top:8, bottom:8, width:2, background:'linear-gradient(to bottom, #1A73B5, rgba(26,115,181,0.12))', borderRadius:2 }}/>
      {history.map((h,i)=>{
        const isCurrent=h.location_status==='current';
        return (
          <div key={h.assignment_id} style={{ position:'relative', marginBottom:i<history.length-1?20:0 }}>
            <div style={{ position:'absolute', left:-25, top:12, width:12, height:12, borderRadius:'50%', background:isCurrent?'#1A73B5':'rgba(26,115,181,0.28)', border:`2px solid ${isCurrent?'rgba(26,115,181,0.35)':'rgba(26,115,181,0.12)'}`, boxShadow:isCurrent?'0 0 0 4px rgba(26,115,181,0.12)':'none', zIndex:1 }}/>
            <div style={{ background:isCurrent?'#EBF5FB':'#FAFBFF', border:`1px solid ${isCurrent?'#D6E8F7':'#E8F0F9'}`, borderRadius:10, padding:'14px 16px' }}>
              <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', gap:8, flexWrap:'wrap' }}>
                <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                  <MapPin size={14} color={isCurrent?'#1A73B5':'#7DB9E8'}/>
                  <span style={{ fontWeight:700, fontSize:14, color:'#0D2B55' }}>{h.room_or_ward}</span>
                  {isCurrent&&<span style={{ fontSize:10, fontWeight:700, background:'#1A73B5', color:'#fff', padding:'2px 7px', borderRadius:4 }}>CURRENT</span>}
                </div>
                <div style={{ display:'flex', gap:10, alignItems:'center' }}>
                  <span style={{ fontSize:13, color:'#374151' }}>{h.assignment_type === 'fresh' ? 'Fresh' : 'Reassigned'}</span>
                  {h.days_in_room !== undefined && <span style={{ fontSize:13, color:'#374151' }}>{h.days_in_room}d</span>}
                </div>
              </div>
              <div style={{ display:'flex', alignItems:'center', gap:6, marginTop:8, fontSize:12, color:'#5B9BD5', flexWrap:'wrap' }}>
                <Clock size={11}/>
                <span>From <strong>{fmt(h.assigned_on)}</strong></span>
                {h.returned_on?(<><ArrowRight size={11}/><span>To <strong>{fmt(h.returned_on)}</strong></span></>):<span style={{ color:'#1A73B5', fontWeight:500 }}>— Present</span>}
                {h.assigned_by_name&&<span style={{ marginLeft:'auto', color:'#7DB9E8' }}>by {h.assigned_by_name}</span>}
              </div>
              {h.notes&&<div style={{ marginTop:8, fontSize:12, color:'#5B9BD5', background:'white', borderRadius:6, padding:'6px 10px', border:'1px solid #D6E8F7' }}>{h.notes}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function Assignments() {
  const { user } = useAuth();
  const canEdit=user?.role!=='viewer';
  const [tab, setTab]=useState<Tab>('ledger');
  const [assignments, setAssignments]=useState<Assignment[]>([]);
  const [ledgerFilter, setLedgerFilter]=useState<'all'|'current'|'past'>('all');
  const [ledgerSearch, setLedgerSearch]=useState('');
  const [assetSearch, setAssetSearch]=useState('');
  const [assetResults, setAssetResults]=useState<Asset[]>([]);
  const [selectedAsset, setSelectedAsset]=useState<Asset|null>(null);
  const [assetHistory, setAssetHistory]=useState<AssetLocationHistory|null>(null);
  const [assetHistLoading, setAssetHistLoading]=useState(false);
  const [roomSearch, setRoomSearch]=useState('');
  const [roomSummaries, setRoomSummaries]=useState<RoomSummary[]>([]);
  const [selectedRoom, setSelectedRoom]=useState<string|null>(null);
  const [roomHistory, setRoomHistory]=useState<RoomHistory|null>(null);
  const [roomHistLoading, setRoomHistLoading]=useState(false);
  const [modal, setModal]=useState(false);
  const [assets, setAssets]=useState<Asset[]>([]);
  const [rooms, setRooms]=useState<HospitalRoom[]>([]);
  const [form, setForm]=useState<AssignForm>({ asset_id:'', room_or_ward:'', assigned_on:new Date().toISOString().split('T')[0], notes:'' });
  const [currentLocation, setCurrentLocation]=useState<string|null>(null);
  const [vacateModal, setVacateModal]=useState<Assignment|null>(null);
  const [vacateNotes, setVacateNotes]=useState('');

  const fetchLedger=useCallback(async()=>{ try{ const{data}=await api.get<Assignment[]>('/assignments'); setAssignments(data); }catch{ toast.error('Failed to load assignments'); } },[]);
  const fetchModalData=async()=>{ try{ const[aRes,rRes]=await Promise.all([api.get<Asset[]>('/assets'),api.get<HospitalRoom[]>('/assignments/rooms/list')]); setAssets(aRes.data); setRooms(rRes.data); }catch{ toast.error('Failed to load form data'); } };
  const fetchRoomSummaries=useCallback(async()=>{ try{ const{data}=await api.get<RoomSummary[]>('/assignments/rooms'); setRoomSummaries(data); }catch{ toast.error('Failed to load rooms'); } },[]);

  useEffect(()=>{ fetchLedger(); },[fetchLedger]);
  useEffect(()=>{ if(tab==='room') fetchRoomSummaries(); },[tab,fetchRoomSummaries]);

  useEffect(()=>{
    if(!assetSearch.trim()){ setAssetResults([]); return; }
    const t=setTimeout(async()=>{ try{ const{data}=await api.get<Asset[]>('/assets',{params:{search:assetSearch}}); setAssetResults(data.slice(0,8)); }catch{} },300);
    return()=>clearTimeout(t);
  },[assetSearch]);

  const loadAssetHistory=async(asset:Asset)=>{
    setSelectedAsset(asset); setAssetResults([]); setAssetSearch(asset.name); setAssetHistLoading(true);
    try{ const{data}=await api.get<AssetLocationHistory>(`/assignments/asset/${asset.asset_id}/history`); setAssetHistory(data); }
    catch{ toast.error('Failed to load asset history'); }
    finally{ setAssetHistLoading(false); }
  };

  const loadRoomHistory=async(roomId:number,roomName:string)=>{
    setSelectedRoom(roomName); setRoomHistLoading(true);
    try{ const{data}=await api.get<RoomHistory>(`/assignments/room/${roomId}/history`); setRoomHistory(data); }
    catch{ toast.error('Failed to load room history'); }
    finally{ setRoomHistLoading(false); }
  };

  useEffect(()=>{
    if(!form.asset_id){ setCurrentLocation(null); return; }
    api.get<AssetLocationHistory>(`/assignments/asset/${form.asset_id}/history`).then(({data})=>setCurrentLocation(data.current_location)).catch(()=>setCurrentLocation(null));
  },[form.asset_id]);

  const handleAssign=async()=>{
    if(!form.asset_id){ toast.error('Select an asset'); return; }
    if(!form.room_or_ward){ toast.error('Select or enter a room'); return; }
    if(!form.assigned_on){ toast.error('Date is required'); return; }
    try{
      const{data}=await api.post<Assignment>('/assignments',{ asset_id:Number(form.asset_id), room_id:Number(form.room_or_ward), assigned_on:form.assigned_on, notes:form.notes||undefined });
      toast.success(data.assignment_type==='reassignment'?`Reassigned to ${form.room_or_ward}`:`Assigned to ${form.room_or_ward}`);
      setModal(false); setForm({asset_id:'',room_or_ward:'',assigned_on:new Date().toISOString().split('T')[0],notes:''}); setCurrentLocation(null);
      fetchLedger(); if(tab==='room') fetchRoomSummaries();
      if(selectedAsset&&String(selectedAsset.asset_id)===form.asset_id) loadAssetHistory(selectedAsset);
    }catch(err:any){ toast.error(err.response?.data?.message||'Error assigning asset'); }
  };

  const handleVacate=async()=>{
    if(!vacateModal) return;
    try{
      await api.put(`/assignments/${vacateModal.assignment_id}/vacate`,{ returned_on:new Date().toISOString().split('T')[0], notes:vacateNotes||undefined });
      toast.success('Asset vacated from room'); setVacateModal(null); setVacateNotes('');
      fetchLedger(); if(tab==='room') fetchRoomSummaries();
    }catch{ toast.error('Failed to vacate asset'); }
  };

  const filteredLedger=assignments.filter(a=>{
    const matchFilter=ledgerFilter==='all'?true:ledgerFilter==='current'?!a.returned_on:!!a.returned_on;
    const q=ledgerSearch.toLowerCase();
    return matchFilter&&(!q||a.room_or_ward?.toLowerCase().includes(q)||a.asset_name?.toLowerCase().includes(q)||a.asset_code?.toLowerCase().includes(q));
  });
  const filteredRooms=roomSummaries.filter(r=>!roomSearch||r.room_or_ward.toLowerCase().includes(roomSearch.toLowerCase()));

  const thS: React.CSSProperties={ textAlign:'left', padding:'10px 16px', fontSize:11, fontWeight:700, color:'#1A4F8A', textTransform:'uppercase', letterSpacing:'0.6px', borderBottom:'2px solid #D6E8F7', background:'#F4F9FD', whiteSpace:'nowrap' };
  const tdS: React.CSSProperties={ padding:'12px 16px', fontSize:13, borderBottom:'1px solid #EBF5FB', color:'#374151' };

  return (
    <div style={{ fontFamily:"'IBM Plex Sans', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600;700&family=IBM+Plex+Serif:ital,wght@0,500;0,600;1,500;1,600&display=swap');
        @keyframes spin{to{transform:rotate(360deg)}}
        .asgn-row:hover{background:#F4F9FD!important}
        .asgn-input:focus{border-color:#1A73B5!important;box-shadow:0 0 0 3px rgba(26,115,181,0.12)!important}
        .room-card:hover{border-color:#5B9BD5!important;background:#F4F9FD!important;cursor:pointer}
        .room-card.selected{border-color:#1A73B5!important;background:#EBF5FB!important}
        .asset-suggestion:hover{background:#F4F9FD!important}
        .tab-btn{transition:all 0.18s}.tab-btn:hover{background:rgba(26,115,181,0.08)!important}
      `}</style>

      {/* Header */}
      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:24 }}>
        <div>
          <h1 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:27, color:'#0D2B55', margin:'0 0 4px', fontStyle:'italic' }}>Asset Assignment</h1>
          <p style={{ color:'#5B9BD5', fontSize:14, margin:0 }}>Track where every asset is — now and throughout its history</p>
        </div>
        {canEdit && (
          <button onClick={()=>{ fetchModalData(); setModal(true); }}
            style={{ display:'flex', alignItems:'center', gap:8, background:'#1A73B5', color:'white', border:'none', borderRadius:50, padding:'10px 18px', fontSize:13, fontWeight:600, cursor:'pointer', fontFamily:'inherit', boxShadow:'0 2px 10px rgba(26,115,181,0.30)', transition:'all 0.2s' }}
            onMouseEnter={e=>{ e.currentTarget.style.background='#1A4F8A'; e.currentTarget.style.transform='translateY(-1px)'; }}
            onMouseLeave={e=>{ e.currentTarget.style.background='#1A73B5'; e.currentTarget.style.transform='none'; }}>
            <Plus size={16}/> Assign Asset
          </button>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display:'flex', gap:2, marginBottom:22, background:'#EBF5FB', borderRadius:10, padding:4, width:'fit-content', border:'1px solid #D6E8F7' }}>
        {([{key:'ledger',icon:History,label:'All Assignments'},{key:'asset',icon:Package,label:'Track by Asset'},{key:'room',icon:Building2,label:'Track by Room'}] as const).map(t=>(
          <button key={t.key} className="tab-btn" onClick={()=>setTab(t.key)}
            style={{ display:'flex', alignItems:'center', gap:7, padding:'8px 16px', borderRadius:7, border:'none', fontSize:13, fontWeight:600, cursor:'pointer', fontFamily:'inherit', background:tab===t.key?'white':'transparent', color:tab===t.key?'#0D2B55':'#5B9BD5', boxShadow:tab===t.key?'0 1px 4px rgba(13,43,85,0.12)':'none', transition:'all .18s' }}>
            <t.icon size={14}/> {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1 — LEDGER */}
      {tab==='ledger' && (
        <div>
          <div style={{ display:'flex', gap:10, marginBottom:16, flexWrap:'wrap' }}>
            <div style={{ position:'relative', flex:1, minWidth:220 }}>
              <Search size={14} style={{ position:'absolute', left:12, top:'50%', transform:'translateY(-50%)', color:'#7DB9E8' }}/>
              <input className="asgn-input" type="text" placeholder="Search asset or room…" value={ledgerSearch} onChange={e=>setLedgerSearch(e.target.value)} style={{ ...inp, paddingLeft:36 }}/>
            </div>
            <div style={{ display:'flex', gap:6 }}>
              {(['all','current','past'] as const).map(f=>(
                <button key={f} onClick={()=>setLedgerFilter(f)}
                  style={{ padding:'9px 14px', borderRadius:7, fontSize:12, fontWeight:600, cursor:'pointer', fontFamily:'inherit', border:'1.5px solid', borderColor:ledgerFilter===f?'#1A73B5':'#D6E8F7', background:ledgerFilter===f?'#EBF5FB':'white', color:ledgerFilter===f?'#0D2B55':'#5B9BD5', transition:'all 0.15s' }}>
                  {f==='all'?'All':f==='current'?'Active':'Vacated'}
                </button>
              ))}
            </div>
          </div>

          <div style={{ background:'white', borderRadius:12, border:'1px solid #D6E8F7', overflow:'hidden', boxShadow:'0 1px 8px rgba(13,43,85,0.07)' }}>
            <div style={{ overflowX:'auto' }}>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
                <thead><tr>{['Asset','Room / Ward','Type','Assigned On','Vacated On','Days','Status','By',canEdit?'Actions':''].filter(Boolean).map(h=><th key={h} style={thS}>{h}</th>)}</tr></thead>
                <tbody>
                  {filteredLedger.length===0 ? (
                    <tr><td colSpan={9} style={{ textAlign:'center', padding:'60px 20px', color:'#7DB9E8' }}>
                      <History size={32} style={{ margin:'0 auto 10px', display:'block', opacity:0.35 }}/>
                      <div style={{ fontSize:14, fontWeight:500, color:'#1A4F8A' }}>No assignments found</div>
                    </td></tr>
                  ) : filteredLedger.map((a)=>(
                    <tr key={a.assignment_id} className="asgn-row" style={{ transition:'background 0.15s' }}>
                      <td style={tdS}>
                        <div style={{ fontWeight:700, color:'#0D2B55', marginBottom:2 }}>{a.asset_name}</div>
                        <span style={{ fontFamily:'monospace', fontSize:11, color:'#6b7280' }}>{a.asset_code}</span>
                      </td>
                      <td style={tdS}>
                        <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                          <MapPin size={13} color="#7DB9E8"/>
                          <span>{a.room_or_ward}</span>
                        </div>
                      </td>
                      <td style={tdS}>{typeText({ type: a.assignment_type })}</td>
                      <td style={{ ...tdS, whiteSpace:'nowrap' }}>{fmt(a.assigned_on)}</td>
                      <td style={{ ...tdS, whiteSpace:'nowrap' }}>{a.returned_on ? fmt(a.returned_on) : <span style={{ color:'#CBD5E1' }}>—</span>}</td>
                      <td style={tdS}>{daysText(a.days_in_room)}</td>
                      <td style={tdS}>{statusText({ active: !a.returned_on })}</td>
                      <td style={tdS}>{a.assigned_by_name||'—'}</td>
                      {canEdit && (
                        <td style={tdS}>
                          {!a.returned_on && (
                            <button onClick={()=>{ setVacateModal(a); setVacateNotes(''); }}
                              style={{ display:'flex', alignItems:'center', gap:5, fontSize:12, color:'#1A73B5', background:'#EBF5FB', border:'1px solid #D6E8F7', borderRadius:6, padding:'5px 10px', cursor:'pointer', fontFamily:'inherit', transition:'all 0.15s', whiteSpace:'nowrap' }}
                              onMouseEnter={e=>{ e.currentTarget.style.background='#FEF2F2'; e.currentTarget.style.color='#C0392B'; e.currentTarget.style.borderColor='#FECACA'; }}
                              onMouseLeave={e=>{ e.currentTarget.style.background='#EBF5FB'; e.currentTarget.style.color='#1A73B5'; e.currentTarget.style.borderColor='#D6E8F7'; }}>
                              <RotateCcw size={11}/> Vacate
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2 — ASSET */}
      {tab==='asset' && (
        <div style={{ display:'grid', gridTemplateColumns:'340px 1fr', gap:20, alignItems:'start' }}>
          <div>
            <div style={{ background:'white', borderRadius:12, border:'1px solid #D6E8F7', padding:20, marginBottom:16, boxShadow:'0 1px 6px rgba(13,43,85,0.05)' }}>
              <p style={{ fontSize:12, fontWeight:700, color:'#0D2B55', margin:'0 0 10px' }}>Search Asset</p>
              <div style={{ position:'relative' }}>
                <Search size={14} style={{ position:'absolute', left:12, top:'50%', transform:'translateY(-50%)', color:'#7DB9E8' }}/>
                <input className="asgn-input" type="text" placeholder="Asset name or code…" value={assetSearch} onChange={e=>{ setAssetSearch(e.target.value); if(!e.target.value){ setSelectedAsset(null); setAssetHistory(null); } }} style={{ ...inp, paddingLeft:36 }}/>
              </div>
              {assetResults.length>0 && (
                <div style={{ marginTop:6, border:'1px solid #D6E8F7', borderRadius:8, overflow:'hidden', background:'white', boxShadow:'0 4px 14px rgba(13,43,85,0.10)' }}>
                  {assetResults.map(a=>(
                    <div key={a.asset_id} className="asset-suggestion" onClick={()=>loadAssetHistory(a)} style={{ padding:'10px 14px', cursor:'pointer', borderBottom:'1px solid #EBF5FB', transition:'background 0.12s' }}>
                      <div style={{ fontWeight:600, fontSize:13, color:'#0D2B55' }}>{a.name}</div>
                      <div style={{ fontSize:11, color:'#7DB9E8', marginTop:2 }}>{a.asset_code} · {a.category_name||'No category'}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {assetHistory?.asset && (
              <div style={{ background:'white', borderRadius:12, border:'1px solid #D6E8F7', padding:20, boxShadow:'0 1px 6px rgba(13,43,85,0.05)' }}>
                <div style={{ display:'flex', alignItems:'center', gap:10, marginBottom:16 }}>
                  <div style={{ width:42, height:42, borderRadius:8, background:'#EBF5FB', display:'flex', alignItems:'center', justifyContent:'center', border:'1px solid #D6E8F7' }}><Package size={20} color="#1A73B5"/></div>
                  <div>
                    <p style={{ fontWeight:700, fontSize:14, color:'#0D2B55', margin:0 }}>{assetHistory.asset.name}</p>
                    <p style={{ fontSize:11, color:'#7DB9E8', margin:0 }}><span style={{ fontFamily:'monospace', color:'#6b7280' }}>{assetHistory.asset.asset_code}</span></p>
                  </div>
                </div>
                <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                  {[{label:'Category',value:assetHistory.asset.category_name||'—'},{label:'Status',value:assetHistory.asset.status||'—'},{label:'Total Rooms',value:String(assetHistory.total_locations)}].map(({label:l,value:v})=>(
                    <div key={l} style={{ display:'flex', justifyContent:'space-between', fontSize:12 }}>
                      <span style={{ color:'#7DB9E8' }}>{l}</span><span style={{ fontWeight:500, color:'#374151' }}>{v}</span>
                    </div>
                  ))}
                  <div style={{ marginTop:4, padding:'10px 12px', background:assetHistory.current_location?'#EBF5FB':'#F4F9FD', borderRadius:7, border:'1px solid #D6E8F7' }}>
                    <p style={{ fontSize:11, color:'#7DB9E8', margin:'0 0 4px' }}>Current Location</p>
                    <div style={{ display:'flex', alignItems:'center', gap:6 }}>
                      <MapPin size={13} color={assetHistory.current_location?'#1A73B5':'#7DB9E8'}/>
                      <span style={{ fontWeight:700, fontSize:13, color:assetHistory.current_location?'#0D2B55':'#7DB9E8' }}>{assetHistory.current_location||'Not assigned'}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div style={{ background:'white', borderRadius:12, border:'1px solid #D6E8F7', padding:24, minHeight:400, boxShadow:'0 1px 6px rgba(13,43,85,0.05)' }}>
            {!selectedAsset ? (
              <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', height:320, color:'#7DB9E8' }}>
                <History size={40} style={{ marginBottom:14, opacity:0.3 }}/>
                <p style={{ fontSize:14, fontWeight:500, margin:'0 0 6px', color:'#1A4F8A' }}>Select an asset to view its location history</p>
                <p style={{ fontSize:13 }}>Search by name or code on the left</p>
              </div>
            ) : assetHistLoading ? (
              <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:320 }}>
                <div style={{ width:32, height:32, border:'3px solid #EBF5FB', borderTopColor:'#1A73B5', borderRadius:'50%', animation:'spin 0.8s linear infinite' }}/>
              </div>
            ) : (
              <>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:20 }}>
                  <h3 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:18, color:'#0D2B55', margin:0, fontStyle:'italic' }}>Location Chain</h3>
                  <span style={{ fontSize:12, color:'#7DB9E8' }}>{assetHistory?.total_locations} location{assetHistory?.total_locations!==1?'s':''} total</span>
                </div>
                <Timeline history={assetHistory?.history||[]}/>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 3 — ROOM */}
      {tab==='room' && (
        <div style={{ display:'grid', gridTemplateColumns:'300px 1fr', gap:20, alignItems:'start' }}>
          <div>
            <div style={{ position:'relative', marginBottom:14 }}>
              <Search size={14} style={{ position:'absolute', left:12, top:'50%', transform:'translateY(-50%)', color:'#7DB9E8' }}/>
              <input className="asgn-input" type="text" placeholder="Filter rooms…" value={roomSearch} onChange={e=>setRoomSearch(e.target.value)} style={{ ...inp, paddingLeft:36 }}/>
            </div>
            <div style={{ display:'flex', flexDirection:'column', gap:7, maxHeight:'calc(100vh - 280px)', overflowY:'auto' }}>
              {filteredRooms.length===0 ? (
                <div style={{ textAlign:'center', padding:'32px 16px', color:'#7DB9E8', fontSize:13 }}>No rooms found</div>
              ) : filteredRooms.map(r=>(
                <div key={r.room_or_ward} className={`room-card${selectedRoom===r.room_or_ward?' selected':''}`} onClick={()=>loadRoomHistory(r.room_id,r.room_or_ward)}
                  style={{ padding:'11px 14px', borderRadius:8, border:`1.5px solid ${selectedRoom===r.room_or_ward?'#1A73B5':'#D6E8F7'}`, background:selectedRoom===r.room_or_ward?'#EBF5FB':'white', transition:'all 0.15s', boxShadow:'0 1px 4px rgba(13,43,85,0.04)' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:8, marginBottom:5 }}>
                    <Building2 size={14} color={selectedRoom===r.room_or_ward?'#1A73B5':'#7DB9E8'}/>
                    <span style={{ fontWeight:700, fontSize:13, color:'#0D2B55' }}>{r.room_or_ward}</span>
                    {Number(r.current_assets)>0&&<span style={{ marginLeft:'auto', fontSize:11, fontWeight:700, color:'#1A73B5' }}>{r.current_assets} active</span>}
                  </div>
                  <div style={{ fontSize:11, color:'#7DB9E8', display:'flex', gap:10 }}>
                    <span>{r.total_assignments} total</span><span>·</span><span>Last: {fmt(r.last_activity)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div style={{ background:'white', borderRadius:12, border:'1px solid #D6E8F7', padding:24, minHeight:400, boxShadow:'0 1px 6px rgba(13,43,85,0.05)' }}>
            {!selectedRoom ? (
              <div style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', height:320, color:'#7DB9E8' }}>
                <Building2 size={40} style={{ marginBottom:14, opacity:0.3 }}/>
                <p style={{ fontSize:14, fontWeight:500, margin:'0 0 6px', color:'#1A4F8A' }}>Select a room to view its asset history</p>
                <p style={{ fontSize:13 }}>Pick a room from the list on the left</p>
              </div>
            ) : roomHistLoading ? (
              <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:320 }}>
                <div style={{ width:32, height:32, border:'3px solid #EBF5FB', borderTopColor:'#1A73B5', borderRadius:'50%', animation:'spin 0.8s linear infinite' }}/>
              </div>
            ) : roomHistory ? (
              <>
                <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:20, paddingBottom:16, borderBottom:'1px solid #EBF5FB' }}>
                  <div style={{ width:44, height:44, borderRadius:10, background:'#EBF5FB', display:'flex', alignItems:'center', justifyContent:'center', border:'1px solid #D6E8F7' }}><Building2 size={22} color="#1A73B5"/></div>
                  <div>
                    <h3 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:20, color:'#0D2B55', margin:'0 0 2px', fontStyle:'italic' }}>{roomHistory.room}</h3>
                    <p style={{ fontSize:12, color:'#7DB9E8', margin:0 }}>{roomHistory.current_assets.length} active · {roomHistory.past_assets.length} historical</p>
                  </div>
                </div>

                {roomHistory.current_assets.length>0 && (
                  <div style={{ marginBottom:24 }}>
                    <p style={{ fontSize:11, fontWeight:700, color:'#1A73B5', textTransform:'uppercase', letterSpacing:'0.8px', margin:'0 0 10px', display:'flex', alignItems:'center', gap:6 }}><CheckCircle2 size={12}/> Currently in this room</p>
                    <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                      {roomHistory.current_assets.map(a=>(
                        <div key={a.assignment_id} style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'12px 14px', background:'#EBF5FB', borderRadius:8, border:'1px solid #D6E8F7', flexWrap:'wrap', gap:8 }}>
                          <div>
                            <span style={{ fontWeight:700, fontSize:13, color:'#0D2B55', marginRight:8 }}>{a.asset_name}</span>
                            <span style={{ fontFamily:'monospace', fontSize:11, color:'#6b7280' }}>{a.asset_code}</span>
                          </div>
                          <div style={{ display:'flex', gap:12, alignItems:'center' }}>
                            <span style={{ fontSize:13, color:'#374151' }}>{a.assignment_type === 'fresh' ? 'Fresh' : 'Reassigned'}</span>
                            <span style={{ fontSize:12, color:'#5B9BD5' }}>Since {fmt(a.assigned_on)}</span>
                            {a.days_in_room !== undefined && <span style={{ fontSize:13, color:'#374151' }}>{a.days_in_room}d</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {roomHistory.past_assets.length>0 && (
                  <div>
                    <p style={{ fontSize:11, fontWeight:700, color:'#7DB9E8', textTransform:'uppercase', letterSpacing:'0.8px', margin:'0 0 10px' }}>Past Assets</p>
                    <div style={{ overflowX:'auto' }}>
                      <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
                        <thead><tr style={{ background:'#F4F9FD' }}>{['Asset','Type','Assigned','Vacated','Days'].map(h=><th key={h} style={{ ...thS, fontSize:10 }}>{h}</th>)}</tr></thead>
                        <tbody>
                          {roomHistory.past_assets.map((a,i)=>(
                            <tr key={a.assignment_id} style={{ borderBottom:i<roomHistory.past_assets.length-1?'1px solid #EBF5FB':'none' }} onMouseEnter={e=>(e.currentTarget.style.background='#F4F9FD')} onMouseLeave={e=>(e.currentTarget.style.background='transparent')}>
                              <td style={{ ...tdS, fontSize:12 }}>
                                <div style={{ fontWeight:600, color:'#0D2B55' }}>{a.asset_name}</div>
                                <span style={{ fontFamily:'monospace', fontSize:11, color:'#6b7280' }}>{a.asset_code}</span>
                              </td>
                              <td style={tdS}>{a.assignment_type === 'fresh' ? 'Fresh' : 'Reassigned'}</td>
                              <td style={{ ...tdS, whiteSpace:'nowrap' }}>{fmt(a.assigned_on)}</td>
                              <td style={{ ...tdS, whiteSpace:'nowrap' }}>{fmt(a.returned_on)}</td>
                              <td style={tdS}>{a.days_in_room !== undefined ? `${a.days_in_room}d` : '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {roomHistory.current_assets.length===0&&roomHistory.past_assets.length===0 && (
                  <div style={{ textAlign:'center', padding:'40px 20px', color:'#7DB9E8' }}>
                    <Building2 size={32} style={{ margin:'0 auto 10px', display:'block', opacity:0.3 }}/>
                    <p style={{ fontSize:14 }}>No assets have been assigned to this room</p>
                  </div>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* ASSIGN MODAL */}
      {modal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(13,43,85,0.50)', zIndex:50, display:'flex', alignItems:'center', justifyContent:'center', padding:24, backdropFilter:'blur(4px)' }} onClick={e=>{ if(e.target===e.currentTarget) setModal(false); }}>
          <div style={{ background:'white', borderRadius:16, width:'100%', maxWidth:480, boxShadow:'0 20px 60px rgba(13,43,85,0.25)', overflow:'hidden' }}>
            <div style={{ padding:'22px 28px', background:'linear-gradient(135deg, #0D2B55, #1A4F8A)', display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
              <div>
                <h2 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:20, color:'#fff', margin:'0 0 2px', fontStyle:'italic' }}>Assign Asset to Room</h2>
                <p style={{ fontSize:12, color:'rgba(173,216,240,0.65)', margin:0 }}>Fresh assignment or move — auto-detected</p>
              </div>
              <button onClick={()=>setModal(false)} style={{ border:'none', background:'rgba(255,255,255,0.12)', borderRadius:7, padding:8, cursor:'pointer', display:'flex' }}><X size={15} color="rgba(255,255,255,0.70)"/></button>
            </div>
            <div style={{ padding:'22px 28px', display:'flex', flexDirection:'column', gap:16 }}>
              <div>
                {label('Asset',true)}
                <div style={{ position:'relative' }}>
                  <select className="asgn-input" value={form.asset_id} onChange={e=>setForm({...form,asset_id:e.target.value})} style={{ ...inp, cursor:'pointer', appearance:'none', paddingRight:36 }}>
                    <option value="">— Select an asset —</option>
                    {assets.map(a=><option key={a.asset_id} value={a.asset_id}>{a.asset_code} — {a.name}</option>)}
                  </select>
                  <ChevronDown size={14} style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', color:'#7DB9E8', pointerEvents:'none' }}/>
                </div>
              </div>
              {currentLocation && (
                <div style={{ display:'flex', gap:10, alignItems:'flex-start', background:'#FFFBF0', border:'1px solid #FFD54F', borderRadius:8, padding:'12px 14px' }}>
                  <AlertTriangle size={15} color="#B45309" style={{ flexShrink:0, marginTop:1 }}/>
                  <div>
                    <p style={{ fontSize:13, fontWeight:600, color:'#0D2B55', margin:'0 0 2px' }}>Reassignment Detected</p>
                    <p style={{ fontSize:12, color:'#5B9BD5', margin:0 }}>Currently in <strong>{currentLocation}</strong>. Will create a <strong>Reassignment</strong> record.</p>
                  </div>
                </div>
              )}
              <div>
                {label('Destination Room / Ward',true)}
                <div style={{ position:'relative' }}>
                  <select className="asgn-input" value={form.room_or_ward} onChange={e=>setForm({...form,room_or_ward:e.target.value})} style={{ ...inp, cursor:'pointer', appearance:'none', paddingRight:36 }}>
                    <option value="">— Select a room —</option>
                    {rooms.map(r=><option key={r.room_id} value={r.room_id}>{r.room_name} ({r.room_code}){r.department?` · ${r.department}`:''}</option>)}
                  </select>
                  <ChevronDown size={14} style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', color:'#7DB9E8', pointerEvents:'none' }}/>
                </div>
              </div>
              <div>{label('Assignment Date',true)}<input className="asgn-input" type="date" value={form.assigned_on} onChange={e=>setForm({...form,assigned_on:e.target.value})} style={inp}/></div>
              <div>{label('Notes')}<textarea className="asgn-input" placeholder="Reason for move, condition notes, etc." rows={2} value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})} style={{ ...inp, resize:'vertical', minHeight:64 }}/></div>
            </div>
            <div style={{ padding:'16px 28px', borderTop:'1px solid #EBF5FB', display:'flex', gap:10 }}>
              <button onClick={()=>setModal(false)} style={{ flex:1, padding:'11px', border:'1.5px solid #D6E8F7', background:'white', borderRadius:8, fontSize:13, fontWeight:500, cursor:'pointer', fontFamily:'inherit', color:'#374151' }}>Cancel</button>
              <button onClick={handleAssign} style={{ flex:2, padding:'11px', background:'linear-gradient(135deg, #0D2B55, #1A73B5)', color:'white', border:'none', borderRadius:8, fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:'inherit', boxShadow:'0 4px 14px rgba(13,43,85,0.22)', transition:'opacity 0.2s' }} onMouseEnter={e=>e.currentTarget.style.opacity='0.88'} onMouseLeave={e=>e.currentTarget.style.opacity='1'}>
                {currentLocation?'Reassign to Room':'Assign to Room'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VACATE MODAL */}
      {vacateModal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(13,43,85,0.50)', zIndex:50, display:'flex', alignItems:'center', justifyContent:'center', padding:24, backdropFilter:'blur(4px)' }} onClick={e=>{ if(e.target===e.currentTarget) setVacateModal(null); }}>
          <div style={{ background:'white', borderRadius:16, width:'100%', maxWidth:420, boxShadow:'0 20px 60px rgba(13,43,85,0.25)', overflow:'hidden' }}>
            <div style={{ padding:'22px 28px', background:'linear-gradient(135deg, #0D2B55, #1A4F8A)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
              <div>
                <h2 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:20, color:'#fff', margin:'0 0 2px', fontStyle:'italic' }}>Vacate Asset</h2>
                <p style={{ fontSize:12, color:'rgba(173,216,240,0.65)', margin:0 }}>Remove asset from its current room</p>
              </div>
              <button onClick={()=>setVacateModal(null)} style={{ border:'none', background:'rgba(255,255,255,0.12)', borderRadius:7, padding:8, cursor:'pointer', display:'flex' }}><X size={15} color="rgba(255,255,255,0.70)"/></button>
            </div>
            <div style={{ padding:'22px 28px', display:'flex', flexDirection:'column', gap:14 }}>
              <div style={{ background:'#EBF5FB', border:'1px solid #D6E8F7', borderRadius:8, padding:'12px 14px' }}>
                <p style={{ fontSize:13, fontWeight:700, color:'#0D2B55', margin:'0 0 6px' }}>
                  {vacateModal.asset_name}
                  <span style={{ fontFamily:'monospace', fontSize:11, color:'#6b7280', marginLeft:8 }}>{vacateModal.asset_code}</span>
                </p>
                <p style={{ fontSize:12, color:'#5B9BD5', margin:0 }}>Currently in <strong>{vacateModal.room_or_ward}</strong> since {fmt(vacateModal.assigned_on)}</p>
              </div>
              <div>{label('Reason / Notes')}<textarea className="asgn-input" placeholder="e.g. Asset sent for repair…" rows={3} value={vacateNotes} onChange={e=>setVacateNotes(e.target.value)} style={{ ...inp, resize:'vertical' }}/></div>
            </div>
            <div style={{ padding:'16px 28px', borderTop:'1px solid #EBF5FB', display:'flex', gap:10 }}>
              <button onClick={()=>setVacateModal(null)} style={{ flex:1, padding:'11px', border:'1.5px solid #D6E8F7', background:'white', borderRadius:8, fontSize:13, fontWeight:500, cursor:'pointer', fontFamily:'inherit', color:'#374151' }}>Cancel</button>
              <button onClick={handleVacate} style={{ flex:1, padding:'11px', background:'linear-gradient(135deg,#7F0000,#C0392B)', color:'white', border:'none', borderRadius:8, fontSize:13, fontWeight:700, cursor:'pointer', fontFamily:'inherit', boxShadow:'0 4px 14px rgba(192,57,43,0.25)', transition:'opacity 0.2s' }} onMouseEnter={e=>e.currentTarget.style.opacity='0.88'} onMouseLeave={e=>e.currentTarget.style.opacity='1'}>
                Vacate Asset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}