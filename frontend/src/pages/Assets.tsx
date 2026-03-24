import { useEffect, useState, useRef } from 'react';
import { Plus, Search, Edit2, Trash2, X, Filter, ChevronDown, Upload, Paperclip, Trash } from 'lucide-react';
import api from '../api/axios';
import { Asset, Category } from '../types/index';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

interface Subcategory { subcategory_id: number; category_id: number; name: string; }
interface Department  { department_id: number; name: string; }
interface AssetDoc    { document_id?: number; document_name: string; document_type: string; file_url: string; uploaded_at?: string; uploaded_by_name?: string; }
interface HospitalRoom { room_id: number; room_code: string; room_name: string; room_type?: string; floor?: string; wing?: string; department?: string; }

const emptyAsset: any = {
  asset_code:'', name:'', status:'active', location:'',
  subcategory_id:undefined, department:'', purchase_price:undefined,
  vendor_contact:'', image_url:'', notes:'',
};

const inp: React.CSSProperties = {
  width:'100%', padding:'10px 14px',
  border:'1.5px solid #D6E8F7', borderRadius:8,
  fontSize:13, fontFamily:'inherit', outline:'none',
  transition:'all 0.2s', background:'white',
  color:'#0D2B55', boxSizing:'border-box',
};

const secLabelStyle: React.CSSProperties = {
  fontSize:10, fontWeight:700, color:'#1A73B5',
  textTransform:'uppercase', letterSpacing:'0.9px',
  marginBottom:12, marginTop:4,
  display:'flex', alignItems:'center', gap:8,
};

const sectionDiv = (label: string, icon: string) => (
  <div style={secLabelStyle}>
    {icon && <span>{icon}</span>}<span>{label}</span>
    <div style={{ flex:1, height:1, background:'#D6E8F7', marginLeft:4 }}/>
  </div>
);

const docIcon = (name: string) => {
  const ext = name.split('.').pop()?.toLowerCase();
  const map: Record<string,string> = { pdf:'🗎', doc:'📝', docx:'📝', xls:'📊', xlsx:'📊', jpg:'🖼️', jpeg:'🖼️', png:'🖼️', txt:'📄' };
  return map[ext||''] || '📎';
};

const statusLabel = (status: string) => {
  const map: Record<string, string> = {
    active: 'Active',
    under_maintenance: 'Under Maintenance',
    retired: 'Retired',
  };
  const colorMap: Record<string, string> = {
    active: '#1A73B5',
    under_maintenance: '#B45309',
    retired: '#C0392B',
  };
  return (
    <span style={{ fontSize:13, color: colorMap[status] || '#6b7280', fontWeight:500 }}>
      {map[status] || status}
    </span>
  );
};

// ─── Room Selector ───────────────────────────────────────────────────────────
function RoomSelector({ rooms, value, onChange }: {
  rooms: HospitalRoom[];
  value: string;
  onChange: (roomName: string) => void;
}) {
  const [search, setSearch]   = useState('');
  const [open, setOpen]       = useState(false);
  const [mode, setMode]       = useState<'list'|'manual'>('list');
  const [manualValue, setManualValue] = useState('');

  const selectedRoom = rooms.find(r => r.room_name === value || r.room_code === value);

  const typeColors: Record<string, { bg: string; color: string }> = {
    'icu':               { bg: '#FEF2F2', color: '#C0392B' },
    'operation theatre': { bg: '#F5F3FF', color: '#7C3AED' },
    'general ward':      { bg: '#EBF5FB', color: '#1A73B5' },
    'pediatric ward':    { bg: '#F0FDF4', color: '#059669' },
    'emergency':         { bg: '#FFF7ED', color: '#EA580C' },
    'laboratory':        { bg: '#F0FDF4', color: '#16A34A' },
    'imaging room':      { bg: '#EBF5FB', color: '#0284C7' },
    'cath lab':          { bg: '#F5F3FF', color: '#7C3AED' },
    'diagnostic':        { bg: '#EBF5FB', color: '#0369A1' },
    'procedure':         { bg: '#FEFCE8', color: '#CA8A04' },
    'therapy':           { bg: '#F0FDF4', color: '#15803D' },
    'pharmacy':          { bg: '#FFF7ED', color: '#C2410C' },
    'nursing station':   { bg: '#EBF5FB', color: '#0F766E' },
    'store':             { bg: '#F8FAFC', color: '#475569' },
    'admin':             { bg: '#F8FAFC', color: '#475569' },
  };
  const getTypeStyle = (type?: string) =>
    typeColors[type?.toLowerCase() || ''] || { bg: '#EBF5FB', color: '#1A4F8A' };

  const filtered = rooms.filter(r => {
    const q = search.toLowerCase();
    return !q || r.room_name?.toLowerCase().includes(q) || r.room_code?.toLowerCase().includes(q) || r.department?.toLowerCase().includes(q);
  });

  const grouped: Record<string, HospitalRoom[]> = {};
  filtered.forEach(r => {
    const key = r.department || 'Other';
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(r);
  });

  const handleSelect = (r: HospitalRoom) => { onChange(r.room_name); setOpen(false); setSearch(''); setMode('list'); };
  const handleManualConfirm = () => { if (manualValue.trim()) { onChange(manualValue.trim()); setOpen(false); setManualValue(''); setMode('list'); } };
  const displayLabel = selectedRoom ? selectedRoom.room_name : value || '';

  return (
    <div style={{ position: 'relative' }}>
      <button type="button" onClick={() => setOpen(!open)}
        style={{ width:'100%', padding:'10px 14px', border:`1.5px solid ${open?'#1A73B5':'#D6E8F7'}`, borderRadius:8, fontSize:13, fontFamily:'inherit', background:'white', cursor:'pointer', textAlign:'left', display:'flex', alignItems:'center', justifyContent:'space-between', gap:8, boxShadow:open?'0 0 0 3px rgba(26,115,181,0.12)':'none', transition:'all 0.2s', color:displayLabel?'#0D2B55':'#9BBBCF' }}>
        <div style={{ display:'flex', alignItems:'center', gap:7, overflow:'hidden' }}>
          {selectedRoom ? (
            <>
              <span style={{ fontSize:9, fontWeight:700, padding:'2px 5px', borderRadius:4, flexShrink:0, ...getTypeStyle(selectedRoom.room_type) }}>{selectedRoom.room_type?.toUpperCase()||'RM'}</span>
              <span style={{ fontWeight:600, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{selectedRoom.room_name}</span>
              <span style={{ fontSize:10, color:'#94A3B8', fontFamily:'monospace', flexShrink:0 }}>({selectedRoom.room_code})</span>
            </>
          ) : displayLabel ? <span style={{ overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{displayLabel}</span>
          : <span>— Select or type a room —</span>}
        </div>
        <div style={{ display:'flex', alignItems:'center', gap:6, flexShrink:0 }}>
          {value && <span onClick={e=>{e.stopPropagation();onChange('');}} style={{ fontSize:11, color:'#94A3B8', cursor:'pointer', lineHeight:1 }} title="Clear">✕</span>}
          <ChevronDown size={13} color="#7DB9E8" style={{ transform:open?'rotate(180deg)':'none', transition:'transform .2s' }}/>
        </div>
      </button>

      {open && (
        <div style={{ position:'absolute', top:'100%', left:0, right:0, zIndex:200, background:'white', borderRadius:10, border:'1px solid #D6E8F7', boxShadow:'0 8px 24px rgba(13,43,85,0.12)', marginTop:4, overflow:'hidden' }}>
          <div style={{ display:'flex', background:'#F4F9FD', borderBottom:'1px solid #D6E8F7' }}>
            {(['list','manual'] as const).map(m=>(
              <button key={m} type="button" onClick={()=>setMode(m)}
                style={{ flex:1, padding:'8px 0', border:'none', cursor:'pointer', fontSize:11, fontWeight:700, fontFamily:'inherit', background:mode===m?'white':'transparent', color:mode===m?'#0D2B55':'#7DB9E8', borderBottom:mode===m?'2px solid #1A73B5':'2px solid transparent', transition:'all .15s' }}>
                {m==='list'?'Select Room':'Type Manually'}
              </button>
            ))}
          </div>
          {mode==='list' && (
            <div style={{ display:'flex', flexDirection:'column', maxHeight:300 }}>
              <div style={{ padding:'8px 10px', borderBottom:'1px solid #EBF5FB' }}>
                <div style={{ position:'relative' }}>
                  <Search size={12} style={{ position:'absolute', left:8, top:'50%', transform:'translateY(-50%)', color:'#7DB9E8' }}/>
                  <input autoFocus type="text" placeholder="Search room, code, department…" value={search} onChange={e=>setSearch(e.target.value)} style={{ width:'100%', padding:'6px 8px 6px 26px', border:'1px solid #D6E8F7', borderRadius:6, fontSize:12, fontFamily:'inherit', outline:'none', boxSizing:'border-box' as const, background:'#FAFCFF' }}/>
                </div>
              </div>
              <div style={{ overflowY:'auto', flex:1 }}>
                {filtered.length===0 ? <div style={{ padding:'20px', textAlign:'center', color:'#7DB9E8', fontSize:12 }}>No rooms found — try manual entry</div>
                : Object.entries(grouped).map(([dept,deptRooms])=>(
                  <div key={dept}>
                    <div style={{ padding:'5px 12px 3px', fontSize:9, fontWeight:700, color:'#1A4F8A', textTransform:'uppercase', letterSpacing:'0.8px', background:'#F4F9FD', borderTop:'1px solid #EBF5FB' }}>{dept}</div>
                    {deptRooms.map(r=>{
                      const ts=getTypeStyle(r.room_type);
                      const isSelected=r.room_name===value||r.room_code===value;
                      return (
                        <div key={r.room_id} onClick={()=>handleSelect(r)}
                          style={{ display:'flex', alignItems:'center', gap:9, padding:'8px 12px', cursor:'pointer', background:isSelected?'#EBF5FB':'white', borderBottom:'1px solid #EBF5FB', transition:'background .1s' }}
                          onMouseEnter={e=>{if(!isSelected)(e.currentTarget as HTMLDivElement).style.background='#F4F9FD';}}
                          onMouseLeave={e=>{if(!isSelected)(e.currentTarget as HTMLDivElement).style.background='white';}}>
                          <span style={{ fontSize:8, fontWeight:700, padding:'2px 5px', borderRadius:3, flexShrink:0, ...ts }}>{r.room_type?.toUpperCase()||'RM'}</span>
                          <span style={{ fontWeight:600, fontSize:12, color:'#0D2B55', flex:1 }}>{r.room_name}</span>
                          <span style={{ fontFamily:'monospace', fontSize:10, color:'#94A3B8' }}>{r.room_code}</span>
                          {isSelected&&<span style={{ color:'#1A73B5', fontSize:12, fontWeight:700 }}>✓</span>}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
              <div style={{ padding:'6px 12px', background:'#F4F9FD', borderTop:'1px solid #EBF5FB', fontSize:10, color:'#7DB9E8', textAlign:'center' }}>
                {filtered.length} room{filtered.length!==1?'s':''}
              </div>
            </div>
          )}
          {mode==='manual' && (
            <div style={{ padding:'14px 12px', display:'flex', flexDirection:'column', gap:10 }}>
              <p style={{ fontSize:11, color:'#5B9BD5', margin:0 }}>Enter any custom location not in the list</p>
              <input autoFocus type="text" placeholder="e.g. Storage Room B…" value={manualValue} onChange={e=>setManualValue(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')handleManualConfirm();}} style={{ width:'100%', padding:'9px 12px', border:'1.5px solid #D6E8F7', borderRadius:7, fontSize:13, fontFamily:'inherit', outline:'none', boxSizing:'border-box' as const }}/>
              <div style={{ display:'flex', gap:8 }}>
                <button type="button" onClick={()=>{setMode('list');setManualValue('');}} style={{ flex:1, padding:'8px', border:'1px solid #D6E8F7', borderRadius:7, fontSize:12, fontFamily:'inherit', background:'white', color:'#374151', cursor:'pointer' }}>← Back</button>
                <button type="button" onClick={handleManualConfirm} disabled={!manualValue.trim()} style={{ flex:2, padding:'8px', border:'none', borderRadius:7, fontSize:12, fontWeight:700, fontFamily:'inherit', background:manualValue.trim()?'#1A73B5':'#EBF5FB', color:manualValue.trim()?'white':'#7DB9E8', cursor:manualValue.trim()?'pointer':'not-allowed' }}>Use This Location</button>
              </div>
            </div>
          )}
        </div>
      )}
      {open&&(<div style={{ position:'fixed', inset:0, zIndex:199 }} onClick={()=>{setOpen(false);setSearch('');setMode('list');setManualValue('');}}/>)}
    </div>
  );
}

export default function Assets() {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [assets, setAssets]                       = useState<Asset[]>([]);
  const [categories, setCategories]               = useState<Category[]>([]);
  const [allSubcategories, setAllSubcategories]   = useState<Subcategory[]>([]);
  const [filteredSubcats, setFilteredSubcats]     = useState<Subcategory[]>([]);
  const [departments, setDepartments]             = useState<Department[]>([]);
  const [search, setSearch]                       = useState('');
  const [filterStatus, setFilterStatus]           = useState('');
  const [drawer, setDrawer]                       = useState(false);
  const [editing, setEditing]                     = useState<any>(emptyAsset);
  const [isEdit, setIsEdit]                       = useState(false);
  const [loading, setLoading]                     = useState(true);
  const [imagePreviewError, setImagePreviewError] = useState(false);
  const [rooms, setRooms]                         = useState<HospitalRoom[]>([]);
  const [existingDocs, setExistingDocs]           = useState<AssetDoc[]>([]);
  const [pendingDocs, setPendingDocs]             = useState<{ file: File; name: string; type: string }[]>([]);
  const [docUploading, setDocUploading]           = useState(false);
  const [dragOver, setDragOver]                   = useState(false);
  const [deleteModal, setDeleteModal]             = useState<Asset | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting]                   = useState(false);

  const fetchAssets = async () => {
    try {
      const params: any = {};
      if (search) params.search = search;
      if (filterStatus) params.status = filterStatus;
      const { data } = await api.get<Asset[]>('/assets', { params });
      setAssets(data);
    } catch { toast.error('Failed to load assets'); }
  };

  useEffect(() => {
    Promise.all([
      api.get<Category[]>('/assets/categories'),
      api.get<Subcategory[]>('/assets/subcategories'),
      api.get<Department[]>('/assets/departments'),
      api.get<HospitalRoom[]>('/assignments/rooms/list'),
    ]).then(([cat,subcat,dept,rms]) => {
      setCategories(cat.data); setAllSubcategories(subcat.data);
      setDepartments(dept.data); setRooms(rms.data);
    }).catch(()=>toast.error('Failed to load form data'))
      .finally(()=>setLoading(false));
  }, []);

  useEffect(() => { fetchAssets(); }, [search, filterStatus]);

  const handleCategoryChange = (categoryId: number) => {
    setEditing({ ...editing, category_id: categoryId, subcategory_id: undefined });
    setFilteredSubcats(allSubcategories.filter(s => s.category_id === categoryId));
  };

  const openCreate = () => {
    setEditing(emptyAsset); setFilteredSubcats([]);
    setIsEdit(false); setImagePreviewError(false);
    setExistingDocs([]); setPendingDocs([]); setDrawer(true);
  };

  const openEdit = (a: Asset) => {
    setEditing({...a});
    if ((a as any).category_id) setFilteredSubcats(allSubcategories.filter(s => s.category_id === (a as any).category_id));
    else setFilteredSubcats([]);
    setIsEdit(true); setImagePreviewError(false); setPendingDocs([]);
    api.get<AssetDoc[]>(`/assets/${a.asset_id}/documents`).then(r=>setExistingDocs(r.data)).catch(()=>setExistingDocs([]));
    setDrawer(true);
  };

  const addFiles = (files: FileList | null) => {
    if (!files) return;
    const MAX = 10 * 1024 * 1024;
    Array.from(files).forEach(file => {
      if (file.size > MAX) { toast.error(`${file.name} exceeds 10 MB`); return; }
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const typeMap: Record<string,string> = { pdf:'PDF', doc:'Word', docx:'Word', xls:'Excel', xlsx:'Excel', jpg:'Image', jpeg:'Image', png:'Image', txt:'Text' };
      setPendingDocs(prev=>[...prev,{file,name:file.name,type:typeMap[ext]||'Document'}]);
    });
  };

  const removePending = (idx: number) => setPendingDocs(prev=>prev.filter((_,i)=>i!==idx));

  const deleteExistingDoc = async (doc: AssetDoc) => {
    if (!doc.document_id) return;
    try { await api.delete(`/assets/documents/${doc.document_id}`); setExistingDocs(prev=>prev.filter(d=>d.document_id!==doc.document_id)); toast.success('Document removed'); }
    catch { toast.error('Failed to remove document'); }
  };

  const uploadFile = async (file: File): Promise<string> => URL.createObjectURL(file);

  const handleSave = async () => {
    if (!editing.asset_code?.trim()) { toast.error('Asset code is required'); return; }
    if (!editing.name?.trim()) { toast.error('Asset name is required'); return; }
    try {
      let assetId = editing.asset_id;
      if (isEdit) { await api.put(`/assets/${assetId}`, editing); toast.success('Asset updated'); }
      else { const { data } = await api.post<{ asset_id: number }>('/assets', editing); assetId = data.asset_id; toast.success('Asset added to registry'); }
      if (pendingDocs.length > 0) {
        setDocUploading(true);
        let uploaded = 0;
        for (const pd of pendingDocs) {
          try { const fileUrl = await uploadFile(pd.file); await api.post('/assets/documents',{asset_id:assetId,document_name:pd.name,document_type:pd.type,file_url:fileUrl}); uploaded++; }
          catch { toast.error(`Failed to upload ${pd.name}`); }
        }
        setDocUploading(false);
        if (uploaded>0) toast.success(`${uploaded} document${uploaded>1?'s':''} uploaded`);
      }
      setDrawer(false); fetchAssets();
    } catch (err: any) { toast.error(err.response?.data?.message || 'Error saving asset'); }
  };

  const handleRetire = async (id: number) => {
    if (!confirm('Retire this asset?')) return;
    try { await api.delete(`/assets/${id}`); toast.success('Asset retired'); fetchAssets(); }
    catch { toast.error('Failed to retire asset'); }
  };

  const handlePermanentDelete = async () => {
    if (!deleteModal) return;
    if (deleteConfirmText !== deleteModal.asset_code) { toast.error('Asset code does not match'); return; }
    setDeleting(true);
    try {
      await api.delete(`/assets/${deleteModal.asset_id}/permanent`);
      toast.success(`"${deleteModal.name}" permanently deleted`);
      setDeleteModal(null); setDeleteConfirmText(''); fetchAssets();
    } catch (err: any) { toast.error(err.response?.data?.message||'Failed to delete'); }
    finally { setDeleting(false); }
  };

  const canEdit = user?.role === 'admin' || user?.role === 'manager';

  if (loading) return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'center', height:300 }}>
      <div style={{ width:36, height:36, border:'3px solid #EBF5FB', borderTopColor:'#1A73B5', borderRadius:'50%', animation:'spin 0.8s linear infinite' }}/>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  );

  return (
    <div style={{ fontFamily:"'IBM Plex Sans', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600;700&family=IBM+Plex+Serif:ital,wght@0,500;0,600;1,500;1,600&display=swap');
        @keyframes spin{to{transform:rotate(360deg)}}
        .asset-row:hover{background:#F4F9FD!important}
        .action-btn{padding:6px;border:none;background:transparent;cursor:pointer;border-radius:6px;transition:all 0.15s;display:flex;align-items:center;justify-content:center}
        .action-btn:hover{background:#EBF5FB}
        .action-btn.danger:hover{background:#FEF2F2!important}
        .drawer-input:focus{border-color:#1A73B5!important;box-shadow:0 0 0 3px rgba(26,115,181,0.12)}
        .search-input:focus{border-color:#1A73B5!important;box-shadow:0 0 0 3px rgba(26,115,181,0.10)}
        .filter-select:focus{border-color:#1A73B5!important;outline:none}
        .drawer-scroll::-webkit-scrollbar{width:4px}
        .drawer-scroll::-webkit-scrollbar-thumb{background:#D6E8F7;border-radius:4px}
        .drop-zone{transition:all 0.2s}
        .drop-zone:hover{border-color:#1A73B5!important;background:#EBF5FB!important}
        .doc-item:hover{background:#F4F9FD!important}
        .del-doc:hover{color:#C0392B!important;background:#FEF2F2!important}
        * { box-sizing: border-box; }
      `}</style>

      {/* Header */}
      <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', marginBottom:24 }}>
        <div>
          <h1 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:27, color:'#0D2B55', margin:'0 0 4px' }}>Asset Registry</h1>
          <p style={{ color:'#5B9BD5', fontSize:14, margin:0 }}>{assets.length} asset{assets.length!==1?'s':''} in inventory</p>
        </div>
        {canEdit && (
          <button onClick={openCreate}
            style={{ display:'flex', alignItems:'center', gap:8, background:'#1A73B5', color:'white', border:'none', borderRadius:50, padding:'10px 18px', fontSize:13, fontWeight:600, cursor:'pointer', fontFamily:'inherit', transition:'all 0.2s', boxShadow:'0 2px 10px rgba(26,115,181,0.30)' }}
            onMouseEnter={e=>{ e.currentTarget.style.background='#1A4F8A'; e.currentTarget.style.transform='translateY(-1px)'; }}
            onMouseLeave={e=>{ e.currentTarget.style.background='#1A73B5'; e.currentTarget.style.transform='none'; }}>
            <Plus size={16}/> Add Asset
          </button>
        )}
      </div>

      {/* Filters */}
      <div style={{ display:'flex', gap:12, marginBottom:20, flexWrap:'wrap' }}>
        <div style={{ position:'relative', flex:1, minWidth:220 }}>
          <Search size={14} style={{ position:'absolute', left:12, top:'50%', transform:'translateY(-50%)', color:'#7DB9E8' }}/>
          <input className="search-input" type="text" placeholder="Search by name or code..." value={search} onChange={e=>setSearch(e.target.value)} style={{ ...inp, paddingLeft:36 }}/>
        </div>
        <div style={{ position:'relative' }}>
          <Filter size={14} style={{ position:'absolute', left:12, top:'50%', transform:'translateY(-50%)', color:'#7DB9E8', pointerEvents:'none' }}/>
          <select className="filter-select" value={filterStatus} onChange={e=>setFilterStatus(e.target.value)} style={{ ...inp, paddingLeft:36, width:'auto', cursor:'pointer', appearance:'none', paddingRight:32 }}>
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="under_maintenance">Under Maintenance</option>
            <option value="retired">Retired</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div style={{ background:'white', borderRadius:12, border:'1px solid #D6E8F7', overflow:'hidden', boxShadow:'0 1px 8px rgba(13,43,85,0.07)' }}>
        <div style={{ overflowX:'auto' }}>
          <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13 }}>
            <thead>
              <tr style={{ background:'#F4F9FD' }}>
                {['Code','Name','Category','Equipment Type','Department','Location','Vendor','Status','Actions'].map(h=>(
                  <th key={h} style={{ textAlign:'left', padding:'11px 16px', fontSize:11, fontWeight:700, color:'#1A4F8A', textTransform:'uppercase', letterSpacing:'0.6px', borderBottom:'2px solid #D6E8F7', whiteSpace:'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {assets.length===0 ? (
                <tr><td colSpan={9} style={{ textAlign:'center', padding:'60px 20px', color:'#7DB9E8' }}>
                  <div style={{ fontSize:32, marginBottom:8 }}>📭</div>
                  <div style={{ fontSize:14, fontWeight:500, color:'#1A4F8A' }}>No assets found</div>
                  <div style={{ fontSize:12, marginTop:4 }}>Try adjusting your search or filters</div>
                </td></tr>
              ) : assets.map((a: any, i) => (
                <tr key={a.asset_id} className="asset-row" style={{ borderBottom:i<assets.length-1?'1px solid #EBF5FB':'none', transition:'background 0.15s' }}>
                  <td style={{ padding:'13px 16px' }}>
                    <span style={{ fontFamily:'monospace', fontSize:12, color:'#374151', fontWeight:600, background:'#F4F9FD', padding:'3px 7px', borderRadius:4, border:'1px solid #D6E8F7' }}>{a.asset_code}</span>
                  </td>
                  <td style={{ padding:'13px 16px' }}>
                    <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                      {a.image_url && <img src={a.image_url} alt="" style={{ width:28, height:28, borderRadius:5, objectFit:'cover', border:'1px solid #D6E8F7', flexShrink:0 }} onError={e=>{(e.target as HTMLImageElement).style.display='none';}}/>}
                      <span style={{ fontWeight:600, color:'#0D2B55' }}>{a.name}</span>
                    </div>
                  </td>
                  <td style={{ padding:'13px 16px', color:'#374151', fontSize:13 }}>{a.category_name||'—'}</td>
                  <td style={{ padding:'13px 16px', color:'#374151', fontSize:13 }}>{a.subcategory_name||<span style={{ color:'#CBD5E1' }}>—</span>}</td>
                  <td style={{ padding:'13px 16px', color:'#374151', fontSize:13, maxWidth:140 }}>
                    <span style={{ display:'block', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{a.department||'—'}</span>
                  </td>
                  <td style={{ padding:'13px 16px', color:'#374151', fontSize:13 }}>{a.location||'—'}</td>
                  <td style={{ padding:'13px 16px', color:'#374151', fontSize:13 }}>{a.vendor||'—'}</td>
                  <td style={{ padding:'13px 16px' }}>{statusLabel(a.status)}</td>
                  <td style={{ padding:'13px 16px' }}>
                    {canEdit && (
                      <div style={{ display:'flex', gap:4 }}>
                        <button className="action-btn" onClick={()=>openEdit(a)} title="Edit"><Edit2 size={14} color="#1A73B5"/></button>
                        {user?.role==='admin' && a.status!=='retired' && (
                          <button className="action-btn" onClick={()=>handleRetire(a.asset_id)} title="Retire asset"><Trash2 size={14} color="#B45309"/></button>
                        )}
                        {user?.role==='admin' && a.status==='retired' && (
                          <button className="action-btn danger" onClick={()=>{ setDeleteModal(a); setDeleteConfirmText(''); }} title="Permanently delete"><Trash2 size={14} color="#C0392B"/></button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ═══ DRAWER ═══ */}
      {drawer && (
        <div style={{ position:'fixed', inset:0, background:'rgba(13,43,85,0.45)', zIndex:50, display:'flex', justifyContent:'flex-end', backdropFilter:'blur(3px)' }}
          onClick={e=>{ if(e.target===e.currentTarget) setDrawer(false); }}>
          <div style={{ width:'100%', maxWidth:500, background:'white', height:'100%', display:'flex', flexDirection:'column', boxShadow:'-16px 0 50px rgba(13,43,85,0.18)' }}>
            <div style={{ padding:'22px 28px', background:'linear-gradient(135deg, #0D2B55, #1A4F8A)', display:'flex', alignItems:'center', justifyContent:'space-between', flexShrink:0 }}>
              <div>
                <h2 style={{ fontFamily:"'IBM Plex Serif', serif", fontSize:20, color:'#fff', margin:'0 0 2px' }}>{isEdit?'Edit Asset':'Add New Asset'}</h2>
                <p style={{ fontSize:12, color:'rgba(173,216,240,0.65)', margin:0 }}>{isEdit?'Update asset information below':'Fill in the details to register a new asset'}</p>
              </div>
              <button onClick={()=>setDrawer(false)} style={{ border:'none', background:'rgba(255,255,255,0.12)', borderRadius:7, padding:8, cursor:'pointer', display:'flex' }}><X size={16} color="rgba(255,255,255,0.70)"/></button>
            </div>

            <div className="drawer-scroll" style={{ flex:1, overflowY:'auto', padding:'20px 28px' }}>
              {sectionDiv('Asset Identity', '')}
              <div style={{ display:'flex', flexDirection:'column', gap:14, marginBottom:20 }}>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                  <div>
                    <label style={{ display:'block', fontSize:12, fontWeight:600, color:'#0D2B55', marginBottom:6 }}>Asset Code <span style={{ color:'#C0392B' }}>*</span></label>
                    <input className="drawer-input" type="text" placeholder="e.g. MRI-001" value={editing.asset_code||''} onChange={e=>setEditing({...editing,asset_code:e.target.value})} style={inp}/>
                  </div>
                  <div>
                    <label style={{ display:'block', fontSize:12, fontWeight:600, color:'#0D2B55', marginBottom:6 }}>Asset Name <span style={{ color:'#C0392B' }}>*</span></label>
                    <input className="drawer-input" type="text" placeholder="e.g. MRI Scanner" value={editing.name||''} onChange={e=>setEditing({...editing,name:e.target.value})} style={inp}/>
                  </div>
                </div>
                <div>
                  <label style={{ display:'block', fontSize:12, fontWeight:600, color:'#0D2B55', marginBottom:6 }}>Category <span style={{ color:'#C0392B' }}>*</span></label>
                  <div style={{ position:'relative' }}>
                    <select className="drawer-input" value={editing.category_id||''} onChange={e=>handleCategoryChange(Number(e.target.value))} style={{ ...inp, cursor:'pointer', appearance:'none', paddingRight:36 }}>
                      <option value="">— Select a category —</option>
                      {categories.map(c=><option key={c.category_id} value={c.category_id}>{c.name}</option>)}
                    </select>
                    <ChevronDown size={14} style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', color:'#7DB9E8', pointerEvents:'none' }}/>
                  </div>
                </div>
                {editing.category_id && (
                  <div>
                    <label style={{ display:'block', fontSize:12, fontWeight:600, color:'#0D2B55', marginBottom:6 }}>Equipment Type <span style={{ marginLeft:6, fontSize:11, color:'#5B9BD5', fontWeight:400 }}>({filteredSubcats.length} options)</span></label>
                    <div style={{ position:'relative' }}>
                      <select className="drawer-input" value={editing.subcategory_id||''} onChange={e=>setEditing({...editing,subcategory_id:Number(e.target.value)})} style={{ ...inp, cursor:'pointer', appearance:'none', paddingRight:36 }}>
                        <option value="">— Select equipment type —</option>
                        {filteredSubcats.map(s=><option key={s.subcategory_id} value={s.subcategory_id}>{s.name}</option>)}
                      </select>
                      <ChevronDown size={14} style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', color:'#1A73B5', pointerEvents:'none' }}/>
                    </div>
                  </div>
                )}
                <div>
                  <label style={{ display:'block', fontSize:12, fontWeight:600, color:'#0D2B55', marginBottom:6 }}>Department <span style={{ color:'#C0392B' }}>*</span></label>
                  <div style={{ position:'relative' }}>
                    <select className="drawer-input" value={editing.department||''} onChange={e=>setEditing({...editing,department:e.target.value})} style={{ ...inp, cursor:'pointer', appearance:'none', paddingRight:36 }}>
                      <option value="">— Select department —</option>
                      {departments.map(d=><option key={d.department_id} value={d.name}>{d.name}</option>)}
                    </select>
                    <ChevronDown size={14} style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', color:'#7DB9E8', pointerEvents:'none' }}/>
                  </div>
                </div>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                  <div>
                    <label style={{ display:'block', fontSize:12, fontWeight:600, color:'#0D2B55', marginBottom:6 }}>Location / Room</label>
                    <RoomSelector rooms={rooms} value={editing.location||''} onChange={roomName=>setEditing({...editing,location:roomName})}/>
                  </div>
                  <div>
                    <label style={{ display:'block', fontSize:12, fontWeight:600, color:'#0D2B55', marginBottom:6 }}>Status</label>
                    <div style={{ position:'relative' }}>
                      <select className="drawer-input" value={editing.status||'active'} onChange={e=>setEditing({...editing,status:e.target.value as any})} style={{ ...inp, cursor:'pointer', appearance:'none', paddingRight:36 }}>
                        <option value="active">Active</option>
                        <option value="under_maintenance">Under Maintenance</option>
                        <option value="retired">Retired</option>
                      </select>
                      <ChevronDown size={14} style={{ position:'absolute', right:12, top:'50%', transform:'translateY(-50%)', color:'#7DB9E8', pointerEvents:'none' }}/>
                    </div>
                  </div>
                </div>
              </div>

              {sectionDiv('Purchase Details', '')}
              <div style={{ display:'flex', flexDirection:'column', gap:14, marginBottom:20 }}>
                <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14 }}>
                  <div>
                    <label style={{ display:'block', fontSize:12, fontWeight:600, color:'#0D2B55', marginBottom:6 }}>Purchase Date</label>
                    <input className="drawer-input" type="date" value={editing.purchase_date||''} onChange={e=>setEditing({...editing,purchase_date:e.target.value})} style={inp}/>
                  </div>
                  <div>
                    <label style={{ display:'block', fontSize:12, fontWeight:600, color:'#0D2B55', marginBottom:6 }}>Purchase Price (₹)</label>
                    <input className="drawer-input" type="number" placeholder="0.00" min="0" value={editing.purchase_price||''} onChange={e=>setEditing({...editing,purchase_price:Number(e.target.value)})} style={inp}/>
                  </div>
                </div>
                <div>
                  <label style={{ display:'block', fontSize:12, fontWeight:600, color:'#0D2B55', marginBottom:6 }}>Warranty Expiry Date</label>
                  <input className="drawer-input" type="date" value={editing.warranty_expiry||''} onChange={e=>setEditing({...editing,warranty_expiry:e.target.value})} style={{ ...inp, maxWidth:'50%' }}/>
                </div>
              </div>

              {sectionDiv('Vendor Details', '')}
              <div style={{ display:'flex', flexDirection:'column', gap:14, marginBottom:20 }}>
                <div>
                  <label style={{ display:'block', fontSize:12, fontWeight:600, color:'#0D2B55', marginBottom:6 }}>Vendor / Supplier Name</label>
                  <input className="drawer-input" type="text" placeholder="e.g. Siemens Healthineers" value={editing.vendor||''} onChange={e=>setEditing({...editing,vendor:e.target.value})} style={inp}/>
                </div>
                <div>
                  <label style={{ display:'block', fontSize:12, fontWeight:600, color:'#0D2B55', marginBottom:6 }}>Vendor Contact</label>
                  <input className="drawer-input" type="text" placeholder="Phone, email or contact person" value={editing.vendor_contact||''} onChange={e=>setEditing({...editing,vendor_contact:e.target.value})} style={inp}/>
                </div>
              </div>

              {sectionDiv('Image & Notes', '')}
              <div style={{ display:'flex', flexDirection:'column', gap:14, marginBottom:20 }}>
                <div>
                  <label style={{ display:'block', fontSize:12, fontWeight:600, color:'#0D2B55', marginBottom:6 }}>Asset Image URL <span style={{ marginLeft:6, fontSize:11, color:'#7DB9E8', fontWeight:400 }}>optional</span></label>
                  <input className="drawer-input" type="url" placeholder="https://example.com/image.jpg" value={editing.image_url||''} onChange={e=>{ setEditing({...editing,image_url:e.target.value}); setImagePreviewError(false); }} style={inp}/>
                  {editing.image_url && !imagePreviewError && (
                    <div style={{ marginTop:10, borderRadius:8, overflow:'hidden', border:'1px solid #D6E8F7', height:120, background:'#F4F9FD', display:'flex', alignItems:'center', justifyContent:'center' }}>
                      <img src={editing.image_url} alt="preview" style={{ maxWidth:'100%', maxHeight:'100%', objectFit:'contain' }} onError={()=>setImagePreviewError(true)}/>
                    </div>
                  )}
                  {editing.image_url && imagePreviewError && (
                    <div style={{ marginTop:8, padding:'8px 12px', background:'#FEF2F2', border:'1px solid #FECACA', borderRadius:7, fontSize:12, color:'#C0392B' }}>Could not load image preview.</div>
                  )}
                </div>
                <div>
                  <label style={{ display:'block', fontSize:12, fontWeight:600, color:'#0D2B55', marginBottom:6 }}>Notes <span style={{ marginLeft:6, fontSize:11, color:'#7DB9E8', fontWeight:400 }}>optional</span></label>
                  <textarea className="drawer-input" placeholder="Any additional information..." rows={3} value={editing.notes||''} onChange={e=>setEditing({...editing,notes:e.target.value})} style={{ ...inp, resize:'vertical', minHeight:80 }}/>
                </div>
              </div>

              {sectionDiv('Documents & Files', '📎')}
              <div style={{ display:'flex', flexDirection:'column', gap:12, marginBottom:8 }}>
                {isEdit && existingDocs.length>0 && (
                  <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                    <p style={{ fontSize:11, color:'#1A73B5', fontWeight:700, margin:'0 0 4px', textTransform:'uppercase', letterSpacing:'0.5px' }}>Saved Documents ({existingDocs.length})</p>
                    {existingDocs.map((doc,i)=>(
                      <div key={i} className="doc-item" style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 12px', background:'#FAFCFF', borderRadius:8, border:'1px solid #D6E8F7', transition:'background .12s' }}>
                        <span style={{ fontSize:18, flexShrink:0 }}>{docIcon(doc.document_name)}</span>
                        <div style={{ flex:1, overflow:'hidden' }}>
                          <p style={{ fontSize:12, fontWeight:600, color:'#0D2B55', margin:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{doc.document_name}</p>
                          <p style={{ fontSize:10, color:'#7DB9E8', margin:0 }}>{doc.document_type||'Document'}{doc.uploaded_by_name?` · ${doc.uploaded_by_name}`:''}</p>
                        </div>
                        {doc.file_url&&<a href={doc.file_url} target="_blank" rel="noreferrer" style={{ fontSize:11, color:'#1A73B5', textDecoration:'none', padding:'3px 8px', borderRadius:5, border:'1px solid #D6E8F7', background:'white', whiteSpace:'nowrap', fontFamily:'inherit' }}>View</a>}
                        {canEdit&&<button className="del-doc" onClick={()=>deleteExistingDoc(doc)} style={{ border:'none', background:'transparent', cursor:'pointer', padding:'4px 6px', borderRadius:5, color:'#94A3B8', transition:'all .15s', display:'flex', flexShrink:0 }}><Trash size={13}/></button>}
                      </div>
                    ))}
                  </div>
                )}
                <div className="drop-zone" onDragOver={e=>{e.preventDefault();setDragOver(true);}} onDragLeave={()=>setDragOver(false)} onDrop={e=>{e.preventDefault();setDragOver(false);addFiles(e.dataTransfer.files);}} onClick={()=>fileInputRef.current?.click()}
                  style={{ border:`2px dashed ${dragOver?'#1A73B5':'#C3D9EE'}`, borderRadius:10, padding:'22px 16px', textAlign:'center', cursor:'pointer', background:dragOver?'#EBF5FB':'#FAFCFF', transition:'all .2s' }}>
                  <Upload size={22} color="#5B9BD5" style={{ margin:'0 auto 8px', display:'block' }}/>
                  <p style={{ fontSize:13, fontWeight:600, color:'#0D2B55', margin:'0 0 4px' }}>Drop files here or <span style={{ color:'#1A73B5', textDecoration:'underline' }}>browse</span></p>
                  <p style={{ fontSize:11, color:'#7DB9E8', margin:0 }}>PDF, Word, Excel, Images · Max 10 MB each</p>
                  <input ref={fileInputRef} type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.txt" style={{ display:'none' }} onChange={e=>addFiles(e.target.files)}/>
                </div>
                {pendingDocs.length>0 && (
                  <div style={{ display:'flex', flexDirection:'column', gap:6 }}>
                    <p style={{ fontSize:11, color:'#1A73B5', fontWeight:700, margin:'0 0 2px', textTransform:'uppercase', letterSpacing:'0.5px' }}>Queued for Upload ({pendingDocs.length})</p>
                    {pendingDocs.map((pd,i)=>(
                      <div key={i} className="doc-item" style={{ display:'flex', alignItems:'center', gap:10, padding:'9px 12px', background:'#FFFBF0', borderRadius:8, border:'1px solid #FFD54F', transition:'background .12s' }}>
                        <span style={{ fontSize:18, flexShrink:0 }}>{docIcon(pd.name)}</span>
                        <div style={{ flex:1, overflow:'hidden' }}>
                          <p style={{ fontSize:12, fontWeight:600, color:'#0D2B55', margin:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{pd.name}</p>
                          <p style={{ fontSize:10, color:'#B45309', margin:0 }}>{pd.type} · {(pd.file.size/1024).toFixed(0)} KB · pending</p>
                        </div>
                        <button className="del-doc" onClick={()=>removePending(i)} style={{ border:'none', background:'transparent', cursor:'pointer', padding:'4px 6px', borderRadius:5, color:'#94A3B8', transition:'all .15s', display:'flex', flexShrink:0 }}><X size={13}/></button>
                      </div>
                    ))}
                  </div>
                )}
                {!isEdit && pendingDocs.length===0 && (
                  <div style={{ display:'flex', alignItems:'center', gap:8, padding:'10px 14px', background:'#EBF5FB', borderRadius:8, border:'1px solid #D6E8F7' }}>
                    <Paperclip size={13} color="#5B9BD5"/>
                    <p style={{ fontSize:12, color:'#1A73B5', margin:0 }}>Documents will be uploaded after the asset is saved.</p>
                  </div>
                )}
                {docUploading && (
                  <div style={{ display:'flex', alignItems:'center', gap:8, padding:'10px 14px', background:'#EBF5FB', borderRadius:8, border:'1px solid #D6E8F7' }}>
                    <div style={{ width:14, height:14, border:'2px solid #D6E8F7', borderTopColor:'#1A73B5', borderRadius:'50%', animation:'spin .8s linear infinite', flexShrink:0 }}/>
                    <p style={{ fontSize:12, color:'#1A4F8A', margin:0 }}>Uploading documents…</p>
                  </div>
                )}
              </div>
            </div>

            <div style={{ padding:'16px 28px', borderTop:'1px solid #EBF5FB', display:'flex', gap:10, flexShrink:0 }}>
              <button onClick={()=>setDrawer(false)} style={{ flex:1, padding:'11px', border:'1.5px solid #D6E8F7', background:'white', borderRadius:8, fontSize:13, fontWeight:500, cursor:'pointer', fontFamily:'inherit', color:'#374151', transition:'all 0.2s' }} onMouseEnter={e=>e.currentTarget.style.background='#F4F9FD'} onMouseLeave={e=>e.currentTarget.style.background='white'}>Cancel</button>
              <button onClick={handleSave} disabled={docUploading} style={{ flex:2, padding:'11px', background:'linear-gradient(135deg, #0D2B55, #1A73B5)', color:'white', border:'none', borderRadius:8, fontSize:13, fontWeight:700, cursor:docUploading?'not-allowed':'pointer', fontFamily:'inherit', boxShadow:'0 4px 14px rgba(13,43,85,0.22)', opacity:docUploading?0.7:1, transition:'opacity 0.2s' }} onMouseEnter={e=>{ if(!docUploading) e.currentTarget.style.opacity='0.88'; }} onMouseLeave={e=>e.currentTarget.style.opacity=docUploading?'0.7':'1'}>
                {docUploading?'Uploading…':isEdit?'Save Changes':'Add Asset'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ PERMANENT DELETE MODAL ═══ */}
      {deleteModal && (
        <div style={{ position:'fixed', inset:0, background:'rgba(13,43,85,0.55)', zIndex:60, display:'flex', alignItems:'center', justifyContent:'center', padding:24, backdropFilter:'blur(4px)' }} onClick={e=>{ if(e.target===e.currentTarget){setDeleteModal(null);setDeleteConfirmText('');} }}>
          <div style={{ background:'white', borderRadius:16, width:'100%', maxWidth:440, boxShadow:'0 20px 60px rgba(13,43,85,0.30)', overflow:'hidden' }}>
            <div style={{ padding:'20px 24px', background:'#FEF2F2', borderBottom:'1px solid #FECACA', display:'flex', alignItems:'center', gap:12 }}>
              <div style={{ width:42, height:42, borderRadius:9, background:'#C0392B', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}><Trash2 size={20} color="white"/></div>
              <div>
                <h2 style={{ fontSize:17, fontWeight:700, color:'#7F1D1D', margin:'0 0 2px' }}>Permanently Delete Asset</h2>
                <p style={{ fontSize:12, color:'#C0392B', margin:0 }}>This action cannot be undone</p>
              </div>
              <button onClick={()=>{setDeleteModal(null);setDeleteConfirmText('');}} style={{ marginLeft:'auto', border:'none', background:'rgba(192,57,43,0.10)', borderRadius:7, padding:7, cursor:'pointer', display:'flex' }}><X size={14} color="#C0392B"/></button>
            </div>
            <div style={{ padding:'20px 24px', display:'flex', flexDirection:'column', gap:14 }}>
              <div style={{ background:'#FFF7ED', border:'1px solid #FED7AA', borderRadius:8, padding:'14px 16px' }}>
                <p style={{ fontSize:13, fontWeight:600, color:'#9A3412', margin:'0 0 8px' }}>⚠️ This will permanently delete:</p>
                {[`Asset: ${deleteModal.name} (${deleteModal.asset_code})`, 'All assignment & room history', 'All maintenance logs & schedules', 'All uploaded documents', 'All audit trail records'].map(item=>(
                  <p key={item} style={{ fontSize:12, color:'#C2410C', margin:'3px 0' }}>• {item}</p>
                ))}
              </div>
              <div>
                <label style={{ display:'block', fontSize:12, fontWeight:700, color:'#0D2B55', marginBottom:8 }}>
                  Type <span style={{ fontFamily:'monospace', background:'#FEF2F2', color:'#C0392B', padding:'2px 6px', borderRadius:4, fontWeight:700 }}>{deleteModal.asset_code}</span> to confirm deletion
                </label>
                <input type="text" placeholder={`Type ${deleteModal.asset_code} here`} value={deleteConfirmText} onChange={e=>setDeleteConfirmText(e.target.value)} autoFocus
                  style={{ width:'100%', padding:'11px 14px', border:`2px solid ${deleteConfirmText===deleteModal.asset_code?'#22C55E':deleteConfirmText?'#FECACA':'#E2E8F0'}`, borderRadius:8, fontSize:13, fontFamily:'monospace', outline:'none', boxSizing:'border-box' as const, background:deleteConfirmText===deleteModal.asset_code?'#F0FDF4':'white', transition:'all .2s' }}/>
                {deleteConfirmText && deleteConfirmText!==deleteModal.asset_code && <p style={{ fontSize:11, color:'#C0392B', margin:'5px 0 0' }}>✕ Code does not match</p>}
                {deleteConfirmText===deleteModal.asset_code && <p style={{ fontSize:11, color:'#16A34A', margin:'5px 0 0' }}>✓ Confirmed</p>}
              </div>
            </div>
            <div style={{ padding:'16px 24px', borderTop:'1px solid #FEE2E2', display:'flex', gap:10 }}>
              <button onClick={()=>{setDeleteModal(null);setDeleteConfirmText('');}} style={{ flex:1, padding:'11px', border:'1.5px solid #E2E8F0', background:'white', borderRadius:8, fontSize:13, fontWeight:500, cursor:'pointer', fontFamily:'inherit', color:'#374151' }}>Cancel</button>
              <button onClick={handlePermanentDelete} disabled={deleteConfirmText!==deleteModal.asset_code||deleting}
                style={{ flex:2, padding:'11px', background:deleteConfirmText===deleteModal.asset_code?'#C0392B':'#FECACA', color:'white', border:'none', borderRadius:8, fontSize:13, fontWeight:700, cursor:deleteConfirmText===deleteModal.asset_code&&!deleting?'pointer':'not-allowed', fontFamily:'inherit', transition:'background .2s', opacity:deleting?0.7:1 }}>
                {deleting?'Deleting…':'Permanently Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}