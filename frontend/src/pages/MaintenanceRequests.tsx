import { useEffect, useState, useCallback } from 'react';
import { Plus, X, ChevronDown, Search, CheckCircle, XCircle, Clock, Wrench, AlertTriangle, Filter } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { Asset } from '../types/index';
import toast from 'react-hot-toast';

interface MaintenanceRequest {
  request_id: number; asset_id: number; asset_name?: string; asset_code?: string;
  department?: string; requested_by: number; requested_by_name?: string;
  description: string; urgency: 'low'|'medium'|'high'|'critical';
  status: 'pending'|'approved'|'rejected'|'scheduled';
  approved_by?: number; approved_by_name?: string; reject_reason?: string;
  schedule_id?: number; created_at: string; updated_at: string;
}

const inp: React.CSSProperties = {
  width:'100%', padding:'10px 14px', border:'1.5px solid #D6E8F7', borderRadius:8,
  fontSize:13, fontFamily:'inherit', outline:'none', background:'white',
  color:'#0D2B55', boxSizing:'border-box', transition:'border-color 0.2s, box-shadow 0.2s',
};

const fmt = (d?: string) => {
  if (!d) return "\u2014";
  return new Date(d).toLocaleDateString("en-IN", { day:"2-digit", month:"short", year:"numeric" });
};

const URGENCY_CONFIG = {
  low:      { label:"Low",      color:"#16A34A" },
  medium:   { label:"Medium",   color:"#D97706" },
  high:     { label:"High",     color:"#EA580C" },
  critical: { label:"Critical", color:"#DC2626" },
};

const STATUS_CONFIG = {
  pending:   { label:"Pending",   color:"#D97706", icon:Clock },
  approved:  { label:"Approved",  color:"#16A34A", icon:CheckCircle },
  rejected:  { label:"Rejected",  color:"#DC2626", icon:XCircle },
  scheduled: { label:"Scheduled", color:"#1A73B5", icon:Wrench },
};

export default function MaintenanceRequests() {
  const { user } = useAuth();
  const isStaff = user?.role === "staff";
  const canManage = user?.role === "admin" || user?.role === "manager";
  const canRequest = user?.role === "staff" || user?.role === "manager";

  const [requests, setRequests] = useState<MaintenanceRequest[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterUrgency, setFilterUrgency] = useState("");
  const [showNewModal, setShowNewModal] = useState(false);
  const [newForm, setNewForm] = useState({ asset_id:"", description:"", urgency:"medium" });
  const [submitting, setSubmitting] = useState(false);
  const [approveModal, setApproveModal] = useState<MaintenanceRequest|null>(null);
  const [approveForm, setApproveForm] = useState({ maintenance_type:"", frequency_days:"30", next_due_date:"" });
  const [approving, setApproving] = useState(false);
  const [rejectModal, setRejectModal] = useState<MaintenanceRequest|null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const [detailModal, setDetailModal] = useState<MaintenanceRequest|null>(null);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (filterStatus) params.status = filterStatus;
      const { data } = await api.get<MaintenanceRequest[]>("/maintenance/requests", { params });
      setRequests(data);
    } catch { toast.error("Failed to load requests"); }
    finally { setLoading(false); }
  }, [filterStatus]);

  useEffect(() => {
    fetchRequests();
    api.get<Asset[]>("/assets").then(r => setAssets(r.data)).catch(() => {});
  }, [fetchRequests]);

  const handleSubmit = async () => {
    if (!newForm.asset_id) { toast.error("Select an asset"); return; }
    if (!newForm.description.trim()) { toast.error("Describe the issue"); return; }
    setSubmitting(true);
    try {
      await api.post("/maintenance/requests", { asset_id: Number(newForm.asset_id), description: newForm.description, urgency: newForm.urgency });
      toast.success("Maintenance request submitted");
      setShowNewModal(false);
      setNewForm({ asset_id:"", description:"", urgency:"medium" });
      fetchRequests();
    } catch (err: any) { toast.error(err.response?.data?.message || "Failed to submit"); }
    finally { setSubmitting(false); }
  };

  const handleApprove = async () => {
    if (!approveModal) return;
    setApproving(true);
    try {
      const payload: any = {};
      if (approveForm.maintenance_type && approveForm.next_due_date) {
        payload.maintenance_type = approveForm.maintenance_type;
        payload.frequency_days = Number(approveForm.frequency_days);
        payload.next_due_date = approveForm.next_due_date;
      }
      await api.put(`/maintenance/requests/${approveModal.request_id}/approve`, payload);
      toast.success("Request approved");
      setApproveModal(null);
      setApproveForm({ maintenance_type:"", frequency_days:"30", next_due_date:"" });
      fetchRequests();
    } catch (err: any) { toast.error(err.response?.data?.message || "Failed to approve"); }
    finally { setApproving(false); }
  };

  const handleReject = async () => {
    if (!rejectModal) return;
    setRejecting(true);
    try {
      await api.put(`/maintenance/requests/${rejectModal.request_id}/reject`, { reason: rejectReason || "No reason provided" });
      toast.success("Request rejected");
      setRejectModal(null);
      setRejectReason("");
      fetchRequests();
    } catch (err: any) { toast.error(err.response?.data?.message || "Failed to reject"); }
    finally { setRejecting(false); }
  };

  const quickDate = (days: number) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().split("T")[0]; };

  const filtered = requests.filter(r => {
    const q = search.toLowerCase();
    const matchSearch = !q || r.asset_name?.toLowerCase().includes(q) || r.asset_code?.toLowerCase().includes(q) || r.description?.toLowerCase().includes(q) || r.requested_by_name?.toLowerCase().includes(q);
    const matchUrgency = !filterUrgency || r.urgency === filterUrgency;
    return matchSearch && matchUrgency;
  });

  const pending = requests.filter(r => r.status === "pending").length;
  const approved = requests.filter(r => r.status === "approved" || r.status === "scheduled").length;
  const rejected = requests.filter(r => r.status === "rejected").length;
  const critical = requests.filter(r => r.urgency === "critical" && r.status === "pending").length;

  const thS: React.CSSProperties = { textAlign:"left", padding:"11px 16px", fontSize:11, fontWeight:700, color:"#1A4F8A", textTransform:"uppercase", letterSpacing:"0.6px", borderBottom:"2px solid #D6E8F7", background:"#F4F9FD", whiteSpace:"nowrap" };
  const tdS: React.CSSProperties = { padding:"12px 16px", fontSize:13, borderBottom:"1px solid #EBF5FB", color:"#374151" };

  return (
    <div style={{ fontFamily:"'IBM Plex Sans', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600;700&family=IBM+Plex+Serif:ital,wght@0,500;0,600;1,500;1,600&display=swap');
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes fadeUp{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
        .mr-row:hover{background:#F4F9FD!important}
        .mr-input:focus{border-color:#1A73B5!important;box-shadow:0 0 0 3px rgba(26,115,181,0.12)!important}
        .stat-card{animation:fadeUp .4s ease both}
        .stat-card:nth-child(1){animation-delay:.05s}.stat-card:nth-child(2){animation-delay:.10s}
        .stat-card:nth-child(3){animation-delay:.15s}.stat-card:nth-child(4){animation-delay:.20s}
      `}</style>

      <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:24 }}>
        <div>
          <h1 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:27, color:"#0D2B55", margin:"0 0 4px", fontStyle:"italic" }}>Maintenance Requests</h1>
          <p style={{ color:"#5B9BD5", fontSize:14, margin:0 }}>{isStaff ? "Submit a request when an asset needs maintenance" : "Review and action maintenance requests from staff"}</p>
        </div>
        {canRequest && (
          <button onClick={() => setShowNewModal(true)} style={{ display:"flex", alignItems:"center", gap:8, background:"#1A73B5", color:"white", border:"none", borderRadius:50, padding:"10px 18px", fontSize:13, fontWeight:600, cursor:"pointer", fontFamily:"inherit", boxShadow:"0 2px 10px rgba(26,115,181,0.30)", transition:"all 0.2s" }} onMouseEnter={e=>{ e.currentTarget.style.background="#1A4F8A"; e.currentTarget.style.transform="translateY(-1px)"; }} onMouseLeave={e=>{ e.currentTarget.style.background="#1A73B5"; e.currentTarget.style.transform="none"; }}>
            <Plus size={16}/> New Request
          </button>
        )}
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:14, marginBottom:24 }}>
        {[
          { label:"Pending", value:pending, color:"#D97706", sub:"awaiting review" },
          { label:"Approved", value:approved, color:"#1A73B5", sub:"approved / scheduled" },
          { label:"Rejected", value:rejected, color:"#C0392B", sub:"declined" },
          { label:"Critical Pending", value:critical, color:"#C0392B", sub:"urgent action needed", highlight:critical>0 },
        ].map((s,i) => (
          <div key={i} className="stat-card" style={{ background:s.highlight?"rgba(192,57,43,0.04)":"white", borderRadius:12, padding:"16px 18px", border:`1px solid ${s.highlight?"rgba(192,57,43,0.22)":"#D6E8F7"}` }}>
            <p style={{ fontSize:11, fontWeight:700, color:s.color, textTransform:"uppercase", letterSpacing:"0.5px", margin:"0 0 6px" }}>{s.label}</p>
            <p style={{ fontSize:28, fontWeight:700, color:"#0D2B55", margin:"0 0 3px", fontFamily:"'IBM Plex Serif', serif" }}>{s.value}</p>
            <p style={{ fontSize:11, color:"#7DB9E8", margin:0 }}>{s.sub}</p>
          </div>
        ))}
      </div>

      <div style={{ display:"flex", gap:10, marginBottom:18, flexWrap:"wrap" }}>
        <div style={{ position:"relative", flex:1, minWidth:200 }}>
          <Search size={14} style={{ position:"absolute", left:12, top:"50%", transform:"translateY(-50%)", color:"#7DB9E8" }}/>
          <input className="mr-input" type="text" placeholder="Search asset, description, requester…" value={search} onChange={e=>setSearch(e.target.value)} style={{ ...inp, paddingLeft:36 }}/>
        </div>
        <div style={{ position:"relative" }}>
          <Filter size={13} style={{ position:"absolute", left:11, top:"50%", transform:"translateY(-50%)", color:"#7DB9E8", pointerEvents:"none" }}/>
          <select value={filterStatus} onChange={e=>setFilterStatus(e.target.value)} style={{ ...inp, paddingLeft:32, width:"auto", cursor:"pointer", appearance:"none", paddingRight:28 }}>
            <option value="">All Status</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="scheduled">Scheduled</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
        <div style={{ position:"relative" }}>
          <AlertTriangle size={13} style={{ position:"absolute", left:11, top:"50%", transform:"translateY(-50%)", color:"#7DB9E8", pointerEvents:"none" }}/>
          <select value={filterUrgency} onChange={e=>setFilterUrgency(e.target.value)} style={{ ...inp, paddingLeft:32, width:"auto", cursor:"pointer", appearance:"none", paddingRight:28 }}>
            <option value="">All Urgency</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      <div style={{ background:"white", borderRadius:12, border:"1px solid #D6E8F7", overflow:"hidden", boxShadow:"0 1px 8px rgba(13,43,85,0.07)" }}>
        {loading ? (
          <div style={{ display:"flex", alignItems:"center", justifyContent:"center", padding:"60px 20px", gap:14 }}>
            <div style={{ width:28, height:28, border:"3px solid #EBF5FB", borderTopColor:"#1A73B5", borderRadius:"50%", animation:"spin .8s linear infinite" }}/>
            <span style={{ color:"#5B9BD5", fontSize:14 }}>Loading requests…</span>
          </div>
        ) : (
          <div style={{ overflowX:"auto" }}>
            <table style={{ width:"100%", borderCollapse:"collapse", fontSize:13 }}>
              <thead><tr>{["Asset","Description","Urgency","Status","Requested By","Date","Actions"].map(h=><th key={h} style={thS}>{h}</th>)}</tr></thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={7} style={{ textAlign:"center", padding:"60px 20px", color:"#7DB9E8" }}>
                    <Wrench size={32} style={{ margin:"0 auto 10px", display:"block", opacity:0.3 }}/>
                    <div style={{ fontSize:14, fontWeight:500, color:"#1A4F8A" }}>No requests found</div>
                  </td></tr>
                ) : filtered.map((r,i) => {
                  const urg = URGENCY_CONFIG[r.urgency] || URGENCY_CONFIG.medium;
                  const sts = STATUS_CONFIG[r.status] || STATUS_CONFIG.pending;
                  const StatusIcon = sts.icon;
                  return (
                    <tr key={r.request_id} className="mr-row" style={{ borderBottom:i<filtered.length-1?"1px solid #EBF5FB":"none", transition:"background 0.15s" }}>
                      <td style={tdS}><div style={{ fontWeight:700, color:"#0D2B55", marginBottom:2 }}>{r.asset_name||"\u2014"}</div><span style={{ fontFamily:"monospace", fontSize:11, color:"#6b7280" }}>{r.asset_code}</span></td>
                      <td style={{ ...tdS, maxWidth:220 }}><div style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{r.description}</div>{r.department&&<div style={{ fontSize:11, color:"#94A3B8", marginTop:2 }}>{r.department}</div>}</td>
                      <td style={{ ...tdS, color:urg.color, fontWeight:600 }}>{urg.label}</td>
                      <td style={tdS}>
                        <div style={{ display:"flex", alignItems:"center", gap:6, color:sts.color }}><StatusIcon size={13}/><span style={{ fontWeight:500 }}>{sts.label}</span></div>
                        {r.status==="rejected"&&r.reject_reason&&<div style={{ fontSize:11, color:"#94A3B8", marginTop:3, maxWidth:160, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>Reason: {r.reject_reason}</div>}
                      </td>
                      <td style={tdS}>{r.requested_by_name||"\u2014"}</td>
                      <td style={{ ...tdS, whiteSpace:"nowrap" }}>{fmt(r.created_at)}</td>
                      <td style={tdS}>
                        <div style={{ display:"flex", gap:6, alignItems:"center" }}>
                          <button onClick={()=>setDetailModal(r)} style={{ fontSize:11, color:"#1A73B5", background:"#EBF5FB", border:"1px solid #D6E8F7", borderRadius:6, padding:"5px 10px", cursor:"pointer", fontFamily:"inherit", fontWeight:600, whiteSpace:"nowrap", transition:"all .15s" }} onMouseEnter={e=>e.currentTarget.style.background="#D6E8F7"} onMouseLeave={e=>e.currentTarget.style.background="#EBF5FB"}>View</button>
                          {canManage&&r.status==="pending"&&(
                            <>
                              <button onClick={()=>{ setApproveModal(r); setApproveForm({ maintenance_type:"", frequency_days:"30", next_due_date:"" }); }} style={{ fontSize:11, color:"#16A34A", background:"rgba(22,163,74,0.08)", border:"1px solid rgba(22,163,74,0.22)", borderRadius:6, padding:"5px 10px", cursor:"pointer", fontFamily:"inherit", fontWeight:600, whiteSpace:"nowrap", transition:"all .15s" }} onMouseEnter={e=>e.currentTarget.style.background="rgba(22,163,74,0.16)"} onMouseLeave={e=>e.currentTarget.style.background="rgba(22,163,74,0.08)"}>Approve</button>
                              <button onClick={()=>{ setRejectModal(r); setRejectReason(""); }} style={{ fontSize:11, color:"#C0392B", background:"rgba(192,57,43,0.06)", border:"1px solid rgba(192,57,43,0.20)", borderRadius:6, padding:"5px 10px", cursor:"pointer", fontFamily:"inherit", fontWeight:600, whiteSpace:"nowrap", transition:"all .15s" }} onMouseEnter={e=>e.currentTarget.style.background="rgba(192,57,43,0.12)"} onMouseLeave={e=>e.currentTarget.style.background="rgba(192,57,43,0.06)"}>Reject</button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showNewModal && (
        <div style={{ position:"fixed", inset:0, background:"rgba(13,43,85,0.55)", zIndex:50, display:"flex", alignItems:"center", justifyContent:"center", padding:24, backdropFilter:"blur(4px)" }} onClick={e=>{ if(e.target===e.currentTarget) setShowNewModal(false); }}>
          <div style={{ background:"white", borderRadius:16, width:"100%", maxWidth:480, boxShadow:"0 20px 60px rgba(13,43,85,0.25)", overflow:"hidden" }}>
            <div style={{ padding:"22px 28px", background:"linear-gradient(135deg, #0D2B55, #1A4F8A)", display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
              <div><h2 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:20, color:"#fff", margin:"0 0 2px", fontStyle:"italic" }}>New Maintenance Request</h2><p style={{ fontSize:12, color:"rgba(173,216,240,0.65)", margin:0 }}>Report an asset that needs attention</p></div>
              <button onClick={()=>setShowNewModal(false)} style={{ border:"none", background:"rgba(255,255,255,0.12)", borderRadius:7, padding:8, cursor:"pointer", display:"flex" }}><X size={15} color="rgba(255,255,255,0.70)"/></button>
            </div>
            <div style={{ padding:"24px 28px", display:"flex", flexDirection:"column", gap:16 }}>
              <div>
                <label style={{ display:"block", fontSize:12, fontWeight:700, color:"#0D2B55", marginBottom:6 }}>Asset <span style={{ color:"#C0392B" }}>*</span></label>
                <div style={{ position:"relative" }}>
                  <select className="mr-input" value={newForm.asset_id} onChange={e=>setNewForm({...newForm,asset_id:e.target.value})} style={{ ...inp, cursor:"pointer", appearance:"none", paddingRight:36 }}><option value="">\u2014 Select an asset \u2014</option>{assets.map(a=><option key={a.asset_id} value={a.asset_id}>{a.asset_code} \u2014 {a.name}{a.location?` (${a.location})`:""}</option>)}</select>
                  <ChevronDown size={14} style={{ position:"absolute", right:12, top:"50%", transform:"translateY(-50%)", color:"#7DB9E8", pointerEvents:"none" }}/>
                </div>
              </div>
              <div>
                <label style={{ display:"block", fontSize:12, fontWeight:700, color:"#0D2B55", marginBottom:8 }}>Urgency <span style={{ color:"#C0392B" }}>*</span></label>
                <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:8 }}>
                  {(["low","medium","high","critical"] as const).map(u => {
                    const cfg = URGENCY_CONFIG[u]; const selected = newForm.urgency === u;
                    return <button key={u} type="button" onClick={()=>setNewForm({...newForm,urgency:u})} style={{ padding:"9px 6px", border:`1.5px solid ${selected?cfg.color:"#D6E8F7"}`, borderRadius:8, cursor:"pointer", fontFamily:"inherit", fontSize:12, fontWeight:700, background:selected?`${cfg.color}12`:"white", color:selected?cfg.color:"#6b7280", transition:"all .15s" }}>{cfg.label}</button>;
                  })}
                </div>
              </div>
              <div>
                <label style={{ display:"block", fontSize:12, fontWeight:700, color:"#0D2B55", marginBottom:6 }}>Describe the Issue <span style={{ color:"#C0392B" }}>*</span></label>
                <textarea className="mr-input" placeholder="What is wrong with the asset? When did you notice it?\u2026" rows={4} value={newForm.description} onChange={e=>setNewForm({...newForm,description:e.target.value})} style={{ ...inp, resize:"vertical", minHeight:100 }}/>
                <p style={{ fontSize:11, color:"#7DB9E8", margin:"5px 0 0" }}>{newForm.description.length} characters</p>
              </div>
              {newForm.urgency==="critical"&&(
                <div style={{ display:"flex", gap:10, alignItems:"flex-start", background:"rgba(192,57,43,0.06)", border:"1px solid rgba(192,57,43,0.22)", borderRadius:8, padding:"12px 14px" }}>
                  <AlertTriangle size={15} color="#C0392B" style={{ flexShrink:0, marginTop:1 }}/>
                  <p style={{ fontSize:12, color:"#C0392B", margin:0, lineHeight:1.5 }}><strong>Critical</strong> requests are flagged immediately to your manager and admin.</p>
                </div>
              )}
            </div>
            <div style={{ padding:"16px 28px", borderTop:"1px solid #EBF5FB", display:"flex", gap:10 }}>
              <button onClick={()=>setShowNewModal(false)} style={{ flex:1, padding:"11px", border:"1.5px solid #D6E8F7", background:"white", borderRadius:8, fontSize:13, fontWeight:500, cursor:"pointer", fontFamily:"inherit", color:"#374151" }}>Cancel</button>
              <button onClick={handleSubmit} disabled={submitting} style={{ flex:2, padding:"11px", background:"linear-gradient(135deg,#0D2B55,#1A73B5)", color:"white", border:"none", borderRadius:8, fontSize:13, fontWeight:700, cursor:submitting?"not-allowed":"pointer", fontFamily:"inherit", boxShadow:"0 4px 14px rgba(13,43,85,0.22)", opacity:submitting?0.7:1 }} onMouseEnter={e=>{ if(!submitting) e.currentTarget.style.opacity="0.88"; }} onMouseLeave={e=>e.currentTarget.style.opacity=submitting?"0.7":"1"}>
                {submitting?"Submitting\u2026":"Submit Request"}
              </button>
            </div>
          </div>
        </div>
      )}

      {approveModal && (
        <div style={{ position:"fixed", inset:0, background:"rgba(13,43,85,0.55)", zIndex:50, display:"flex", alignItems:"center", justifyContent:"center", padding:24, backdropFilter:"blur(4px)" }} onClick={e=>{ if(e.target===e.currentTarget) setApproveModal(null); }}>
          <div style={{ background:"white", borderRadius:16, width:"100%", maxWidth:460, boxShadow:"0 20px 60px rgba(13,43,85,0.25)", overflow:"hidden" }}>
            <div style={{ padding:"22px 28px", background:"linear-gradient(135deg,#0D2B55,#1A4F8A)", display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
              <div><h2 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:20, color:"#fff", margin:"0 0 2px", fontStyle:"italic" }}>Approve Request</h2><p style={{ fontSize:12, color:"rgba(173,216,240,0.65)", margin:0 }}>Optionally schedule maintenance while approving</p></div>
              <button onClick={()=>setApproveModal(null)} style={{ border:"none", background:"rgba(255,255,255,0.12)", borderRadius:7, padding:8, cursor:"pointer", display:"flex" }}><X size={15} color="rgba(255,255,255,0.70)"/></button>
            </div>
            <div style={{ padding:"22px 28px", display:"flex", flexDirection:"column", gap:14 }}>
              <div style={{ background:"#EBF5FB", border:"1px solid #D6E8F7", borderRadius:10, padding:"14px 16px" }}>
                <div style={{ display:"flex", justifyContent:"space-between", marginBottom:6 }}>
                  <span style={{ fontWeight:700, fontSize:14, color:"#0D2B55" }}>{approveModal.asset_name}</span>
                  <span style={{ fontSize:12, color:URGENCY_CONFIG[approveModal.urgency]?.color, fontWeight:600 }}>{URGENCY_CONFIG[approveModal.urgency]?.label}</span>
                </div>
                <p style={{ fontSize:12, color:"#5B9BD5", margin:"0 0 4px" }}>{approveModal.description}</p>
                <p style={{ fontSize:11, color:"#7DB9E8", margin:0 }}>Requested by {approveModal.requested_by_name} \u00b7 {fmt(approveModal.created_at)}</p>
              </div>
              <div style={{ padding:"12px 14px", background:"#F4F9FD", borderRadius:8, border:"1px solid #D6E8F7" }}>
                <p style={{ fontSize:12, fontWeight:700, color:"#0D2B55", margin:"0 0 12px" }}>\ud83d\udcc5 Schedule Maintenance (optional)</p>
                <p style={{ fontSize:11, color:"#7DB9E8", margin:"0 0 12px" }}>Leave blank to just approve</p>
                <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
                  <div><label style={{ display:"block", fontSize:12, fontWeight:600, color:"#0D2B55", marginBottom:5 }}>Maintenance Type</label><input className="mr-input" type="text" placeholder="e.g. Calibration, Repair" value={approveForm.maintenance_type} onChange={e=>setApproveForm({...approveForm,maintenance_type:e.target.value})} style={{ ...inp, border:"1.5px solid #D6E8F7" }}/></div>
                  {approveForm.maintenance_type&&(
                    <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                      <div><label style={{ display:"block", fontSize:12, fontWeight:600, color:"#0D2B55", marginBottom:5 }}>Frequency (days)</label><input className="mr-input" type="number" min="1" value={approveForm.frequency_days} onChange={e=>setApproveForm({...approveForm,frequency_days:e.target.value})} style={{ ...inp, border:"1.5px solid #D6E8F7" }}/></div>
                      <div><label style={{ display:"block", fontSize:12, fontWeight:600, color:"#0D2B55", marginBottom:5 }}>Next Due Date</label><input className="mr-input" type="date" value={approveForm.next_due_date} onChange={e=>setApproveForm({...approveForm,next_due_date:e.target.value})} style={{ ...inp, border:"1.5px solid #D6E8F7" }}/></div>
                    </div>
                  )}
                  {approveForm.maintenance_type&&(
                    <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                      {[{label:"+1 week",days:7},{label:"+1 month",days:30},{label:"+3 months",days:90}].map(q=>(
                        <button key={q.label} type="button" onClick={()=>setApproveForm({...approveForm,next_due_date:quickDate(q.days),frequency_days:String(q.days)})} style={{ padding:"4px 10px", border:"1px solid #D6E8F7", borderRadius:6, fontSize:11, fontWeight:600, color:"#1A4F8A", background:"#EBF5FB", cursor:"pointer", fontFamily:"inherit" }}>{q.label}</button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div style={{ padding:"16px 28px", borderTop:"1px solid #EBF5FB", display:"flex", gap:10 }}>
              <button onClick={()=>setApproveModal(null)} style={{ flex:1, padding:"11px", border:"1.5px solid #D6E8F7", background:"white", borderRadius:8, fontSize:13, fontWeight:500, cursor:"pointer", fontFamily:"inherit", color:"#374151" }}>Cancel</button>
              <button onClick={handleApprove} disabled={approving} style={{ flex:2, padding:"11px", background:"linear-gradient(135deg,#15803D,#22C55E)", color:"white", border:"none", borderRadius:8, fontSize:13, fontWeight:700, cursor:approving?"not-allowed":"pointer", fontFamily:"inherit", opacity:approving?0.7:1 }} onMouseEnter={e=>{ if(!approving) e.currentTarget.style.opacity="0.88"; }} onMouseLeave={e=>e.currentTarget.style.opacity=approving?"0.7":"1"}>
                {approving?"Approving\u2026":"Approve Request"}
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectModal && (
        <div style={{ position:"fixed", inset:0, background:"rgba(13,43,85,0.55)", zIndex:50, display:"flex", alignItems:"center", justifyContent:"center", padding:24, backdropFilter:"blur(4px)" }} onClick={e=>{ if(e.target===e.currentTarget) setRejectModal(null); }}>
          <div style={{ background:"white", borderRadius:16, width:"100%", maxWidth:420, boxShadow:"0 20px 60px rgba(13,43,85,0.25)", overflow:"hidden" }}>
            <div style={{ padding:"20px 24px", background:"#FEF2F2", borderBottom:"1px solid #FECACA", display:"flex", alignItems:"center", gap:12 }}>
              <div style={{ width:40, height:40, borderRadius:9, background:"#C0392B", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}><XCircle size={20} color="white"/></div>
              <div><h2 style={{ fontSize:17, fontWeight:700, color:"#7F1D1D", margin:"0 0 2px" }}>Reject Request</h2><p style={{ fontSize:12, color:"#C0392B", margin:0 }}>Staff will be notified with your reason</p></div>
              <button onClick={()=>setRejectModal(null)} style={{ marginLeft:"auto", border:"none", background:"rgba(192,57,43,0.10)", borderRadius:7, padding:7, cursor:"pointer", display:"flex" }}><X size={14} color="#C0392B"/></button>
            </div>
            <div style={{ padding:"20px 24px", display:"flex", flexDirection:"column", gap:14 }}>
              <div style={{ background:"#F4F9FD", border:"1px solid #D6E8F7", borderRadius:8, padding:"12px 14px" }}>
                <div style={{ fontWeight:700, fontSize:13, color:"#0D2B55", marginBottom:4 }}>{rejectModal.asset_name}</div>
                <p style={{ fontSize:12, color:"#6b7280", margin:"0 0 4px" }}>{rejectModal.description}</p>
                <p style={{ fontSize:11, color:"#94A3B8", margin:0 }}>By {rejectModal.requested_by_name}</p>
              </div>
              <div><label style={{ display:"block", fontSize:12, fontWeight:700, color:"#0D2B55", marginBottom:6 }}>Reason for rejection</label><textarea placeholder="e.g. Already scheduled, not a maintenance issue\u2026" rows={3} value={rejectReason} onChange={e=>setRejectReason(e.target.value)} autoFocus style={{ ...inp, resize:"vertical" }}/></div>
            </div>
            <div style={{ padding:"16px 24px", borderTop:"1px solid #FEE2E2", display:"flex", gap:10 }}>
              <button onClick={()=>setRejectModal(null)} style={{ flex:1, padding:"11px", border:"1.5px solid #D6E8F7", background:"white", borderRadius:8, fontSize:13, fontWeight:500, cursor:"pointer", fontFamily:"inherit", color:"#374151" }}>Cancel</button>
              <button onClick={handleReject} disabled={rejecting} style={{ flex:2, padding:"11px", background:"#C0392B", color:"white", border:"none", borderRadius:8, fontSize:13, fontWeight:700, cursor:rejecting?"not-allowed":"pointer", fontFamily:"inherit", opacity:rejecting?0.7:1 }} onMouseEnter={e=>{ if(!rejecting) e.currentTarget.style.opacity="0.88"; }} onMouseLeave={e=>e.currentTarget.style.opacity=rejecting?"0.7":"1"}>
                {rejecting?"Rejecting\u2026":"Reject Request"}
              </button>
            </div>
          </div>
        </div>
      )}

      {detailModal && (
        <div style={{ position:"fixed", inset:0, background:"rgba(13,43,85,0.55)", zIndex:50, display:"flex", alignItems:"center", justifyContent:"center", padding:24, backdropFilter:"blur(4px)" }} onClick={e=>{ if(e.target===e.currentTarget) setDetailModal(null); }}>
          <div style={{ background:"white", borderRadius:16, width:"100%", maxWidth:440, boxShadow:"0 20px 60px rgba(13,43,85,0.25)", overflow:"hidden" }}>
            <div style={{ padding:"22px 28px", background:"linear-gradient(135deg,#0D2B55,#1A4F8A)", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
              <div><h2 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:20, color:"#fff", margin:"0 0 2px", fontStyle:"italic" }}>Request Details</h2><p style={{ fontSize:12, color:"rgba(173,216,240,0.65)", margin:0 }}>#{detailModal.request_id} \u00b7 {fmt(detailModal.created_at)}</p></div>
              <button onClick={()=>setDetailModal(null)} style={{ border:"none", background:"rgba(255,255,255,0.12)", borderRadius:7, padding:8, cursor:"pointer", display:"flex" }}><X size={15} color="rgba(255,255,255,0.70)"/></button>
            </div>
            <div style={{ padding:"22px 28px", display:"flex", flexDirection:"column", gap:14 }}>
              {[
                { label:"Asset", value:`${detailModal.asset_name} (${detailModal.asset_code})` },
                { label:"Department", value:detailModal.department||"\u2014" },
                { label:"Urgency", value:URGENCY_CONFIG[detailModal.urgency]?.label, color:URGENCY_CONFIG[detailModal.urgency]?.color },
                { label:"Status", value:STATUS_CONFIG[detailModal.status]?.label, color:STATUS_CONFIG[detailModal.status]?.color },
                { label:"Requested By", value:detailModal.requested_by_name||"\u2014" },
                { label:"Submitted", value:fmt(detailModal.created_at) },
                ...(detailModal.approved_by_name?[{label:"Actioned By",value:detailModal.approved_by_name}]:[]),
              ].map(row=>(
                <div key={row.label} style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", gap:12, paddingBottom:10, borderBottom:"1px solid #EBF5FB" }}>
                  <span style={{ fontSize:12, color:"#7DB9E8", fontWeight:600, flexShrink:0, minWidth:100 }}>{row.label}</span>
                  <span style={{ fontSize:13, color:(row as any).color||"#374151", fontWeight:(row as any).color?600:400, textAlign:"right" }}>{row.value}</span>
                </div>
              ))}
              <div>
                <p style={{ fontSize:12, color:"#7DB9E8", fontWeight:600, margin:"0 0 6px" }}>Description</p>
                <p style={{ fontSize:13, color:"#374151", margin:0, lineHeight:1.6, background:"#F4F9FD", padding:"10px 12px", borderRadius:7, border:"1px solid #D6E8F7" }}>{detailModal.description}</p>
              </div>
              {detailModal.status==="rejected"&&detailModal.reject_reason&&(
                <div style={{ background:"#FEF2F2", border:"1px solid #FECACA", borderRadius:8, padding:"12px 14px" }}>
                  <p style={{ fontSize:12, fontWeight:700, color:"#C0392B", margin:"0 0 4px" }}>Rejection Reason</p>
                  <p style={{ fontSize:13, color:"#374151", margin:0 }}>{detailModal.reject_reason}</p>
                </div>
              )}
            </div>
            <div style={{ padding:"14px 28px", borderTop:"1px solid #EBF5FB", display:"flex", justifyContent:"flex-end", gap:10 }}>
              {canManage&&detailModal.status==="pending"&&(
                <>
                  <button onClick={()=>{ setDetailModal(null); setApproveModal(detailModal); setApproveForm({maintenance_type:"",frequency_days:"30",next_due_date:""}); }} style={{ padding:"9px 18px", background:"rgba(22,163,74,0.10)", border:"1px solid rgba(22,163,74,0.25)", borderRadius:7, fontSize:12, fontWeight:700, color:"#16A34A", cursor:"pointer", fontFamily:"inherit" }}>Approve</button>
                  <button onClick={()=>{ setDetailModal(null); setRejectModal(detailModal); setRejectReason(""); }} style={{ padding:"9px 18px", background:"rgba(192,57,43,0.08)", border:"1px solid rgba(192,57,43,0.22)", borderRadius:7, fontSize:12, fontWeight:700, color:"#C0392B", cursor:"pointer", fontFamily:"inherit" }}>Reject</button>
                </>
              )}
              <button onClick={()=>setDetailModal(null)} style={{ padding:"9px 18px", border:"1.5px solid #D6E8F7", background:"white", borderRadius:7, fontSize:12, fontWeight:500, cursor:"pointer", fontFamily:"inherit", color:"#374151" }}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}