import { useEffect, useState } from 'react';
import { AlertTriangle, Trash2, Wrench, Search, CheckCircle, Clock, X, Send } from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { Asset } from '../types/index';
import toast from 'react-hot-toast';

type IssueType = 'asset_missing' | 'asset_destroyed' | 'maintenance_needed';

interface ReportEntry {
  id: string; type: IssueType; asset_name: string; asset_code: string;
  description: string; urgency?: string; submitted_at: string; status: 'sent';
}

const ISSUE_CONFIG: Record<IssueType, {
  label: string; icon: React.ReactNode; color: string; bg: string; border: string;
  desc: string; actionLabel: string; confirmColor: string;
}> = {
  asset_missing: {
    label: 'Asset Missing', icon: <AlertTriangle size={22}/>,
    color: '#D97706', bg: '#FFFBEB', border: '#FDE68A',
    desc: 'Report an asset that cannot be found in its assigned location.',
    actionLabel: 'Report Missing', confirmColor: '#D97706',
  },
  asset_destroyed: {
    label: 'Asset Destroyed', icon: <Trash2 size={22}/>,
    color: '#C0392B', bg: '#FEF2F2', border: '#FECACA',
    desc: 'Report an asset that has been damaged beyond use or destroyed.',
    actionLabel: 'Report Destroyed', confirmColor: '#C0392B',
  },
  maintenance_needed: {
    label: 'Maintenance Request', icon: <Wrench size={22}/>,
    color: '#1A73B5', bg: '#EBF5FB', border: '#D6E8F7',
    desc: 'Request maintenance for a faulty or underperforming asset.',
    actionLabel: 'Submit Request', confirmColor: '#1A73B5',
  },
};

const URGENCY_OPTS = [
  { value: 'low',      label: 'Low',      color: '#16A34A' },
  { value: 'medium',   label: 'Medium',   color: '#D97706' },
  { value: 'high',     label: 'High',     color: '#EA580C' },
  { value: 'critical', label: 'Critical', color: '#C0392B' },
];

const inp: React.CSSProperties = {
  width: '100%', padding: '10px 14px', border: '1.5px solid #D6E8F7', borderRadius: 8,
  fontSize: 13, fontFamily: 'inherit', outline: 'none', background: 'white', color: '#0D2B55',
  boxSizing: 'border-box', transition: 'border-color 0.2s, box-shadow 0.2s',
};

const fmt = (d: string) =>
  new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export default function ReportIssue() {
  const { user } = useAuth();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [assetSearch, setAssetSearch] = useState('');
  const [selectedType, setSelectedType] = useState<IssueType | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState('medium');
  const [submitting, setSubmitting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [history, setHistory] = useState<ReportEntry[]>([]);

  useEffect(() => {
    api.get<Asset[]>('/assets', { params: { status: 'active' } }).then(r => setAssets(r.data)).catch(() => {});
  }, []);

  const filteredAssets = assets.filter(a => {
    const q = assetSearch.toLowerCase();
    return !q || a.name.toLowerCase().includes(q) || a.asset_code.toLowerCase().includes(q) || (a.location || '').toLowerCase().includes(q);
  });

  const canSubmit = selectedType && selectedAsset && description.trim().length >= 10;

  const handleSubmit = async () => {
    if (!canSubmit || !selectedType || !selectedAsset) return;
    setSubmitting(true);
    try {
      if (selectedType === 'maintenance_needed') {
        await api.post('/maintenance/requests', { asset_id: selectedAsset.asset_id, description: description.trim(), urgency });
      } else {
        const newStatus = selectedType === 'asset_missing' ? 'missing' : 'destroyed';
        await api.put(`/assets/${selectedAsset.asset_id}`, { ...selectedAsset, status: newStatus, notes: description.trim() });
        await api.post('/notifications', { type: selectedType, title: `${selectedType === 'asset_missing' ? 'Asset Missing' : 'Asset Destroyed'}: ${selectedAsset.name}`, message: `${selectedAsset.asset_code} — ${description.trim()}. Reported by ${user?.name}.`, asset_id: selectedAsset.asset_id, department: selectedAsset.department || null });
      }
      const entry: ReportEntry = { id: Date.now().toString(), type: selectedType, asset_name: selectedAsset.name, asset_code: selectedAsset.asset_code, description: description.trim(), urgency: selectedType === 'maintenance_needed' ? urgency : undefined, submitted_at: new Date().toISOString(), status: 'sent' };
      setHistory(prev => [entry, ...prev]);
      toast.success(selectedType === 'maintenance_needed' ? 'Maintenance request sent to manager' : selectedType === 'asset_missing' ? 'Asset reported as missing — manager notified' : 'Asset reported as destroyed — manager notified');
      setShowConfirm(false); setSelectedType(null); setSelectedAsset(null); setDescription(''); setUrgency('medium'); setAssetSearch('');
      api.get<Asset[]>('/assets', { params: { status: 'active' } }).then(r => setAssets(r.data));
    } catch (err: any) { toast.error(err.response?.data?.message || 'Failed to submit report'); }
    finally { setSubmitting(false); }
  };

  const cfg = selectedType ? ISSUE_CONFIG[selectedType] : null;

  return (
    <div style={{ fontFamily: "'IBM Plex Sans', sans-serif", maxWidth: 760, margin: '0 auto' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@300;400;500;600;700&family=IBM+Plex+Serif:ital,wght@0,500;0,600;1,500;1,600&display=swap');
        @keyframes fadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
        @keyframes spin{to{transform:rotate(360deg)}}
        .ri-type-card{transition:all 0.18s;cursor:pointer}
        .ri-type-card:hover{transform:translateY(-3px)}
        .ri-input:focus{border-color:#1A73B5!important;box-shadow:0 0 0 3px rgba(26,115,181,0.12)!important}
        .ri-asset-row:hover{background:#F4F9FD!important}
        .ri-hist-row{animation:fadeUp .3s ease both}
      `}</style>

      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontFamily: "'IBM Plex Serif', serif", fontSize: 27, color: '#0D2B55', margin: '0 0 6px', fontStyle: 'italic' }}>Report an Issue</h1>
        <p style={{ fontSize: 14, color: '#5B9BD5', margin: 0 }}>Report a missing or destroyed asset, or request maintenance — your manager will be notified instantly.</p>
      </div>

      {/* Step 1 — Issue type */}
      <div style={{ marginBottom: 24 }}>
        <p style={{ fontSize: 11, fontWeight: 700, color: '#1A4F8A', textTransform: 'uppercase', letterSpacing: '1px', margin: '0 0 12px' }}>Step 1 — What are you reporting?</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {(Object.entries(ISSUE_CONFIG) as [IssueType, typeof ISSUE_CONFIG[IssueType]][]).map(([key, c]) => {
            const active = selectedType === key;
            return (
              <div key={key} className="ri-type-card" onClick={() => setSelectedType(active ? null : key)} style={{ padding: '18px 16px', borderRadius: 12, border: `2px solid ${active ? c.color : '#D6E8F7'}`, background: active ? c.bg : 'white', boxShadow: active ? `0 4px 16px ${c.color}22` : '0 1px 4px rgba(13,43,85,0.05)', userSelect: 'none' }}>
                <div style={{ color: c.color, marginBottom: 10 }}>{c.icon}</div>
                <p style={{ fontSize: 14, fontWeight: 700, color: '#0D2B55', margin: '0 0 5px' }}>{c.label}</p>
                <p style={{ fontSize: 12, color: '#6b7280', margin: 0, lineHeight: 1.5 }}>{c.desc}</p>
                {active && <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 5, color: c.color }}><CheckCircle size={13}/><span style={{ fontSize: 11, fontWeight: 700 }}>Selected</span></div>}
              </div>
            );
          })}
        </div>
      </div>

      {/* Step 2 — Asset */}
      {selectedType && (
        <div style={{ marginBottom: 20, animation: 'fadeUp .3s ease both' }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#1A4F8A', textTransform: 'uppercase', letterSpacing: '1px', margin: '0 0 12px' }}>Step 2 — Which asset?</p>
          <div style={{ background: 'white', borderRadius: 12, border: '1px solid #D6E8F7', overflow: 'hidden', boxShadow: '0 1px 8px rgba(13,43,85,0.05)' }}>
            <div style={{ padding: '12px 14px', borderBottom: '1px solid #EBF5FB', display: 'flex', alignItems: 'center', gap: 10 }}>
              <Search size={14} color="#7DB9E8" style={{ flexShrink: 0 }}/>
              <input className="ri-input" type="text" placeholder="Search by name, code or location…" value={assetSearch} onChange={e => setAssetSearch(e.target.value)} style={{ ...inp, border: 'none', padding: '4px 0', background: 'transparent', boxShadow: 'none' }}/>
              {assetSearch && <button onClick={() => setAssetSearch('')} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#94A3B8', display: 'flex', flexShrink: 0 }}><X size={13}/></button>}
            </div>
            <div style={{ maxHeight: 260, overflowY: 'auto' }}>
              {filteredAssets.length === 0 ? (
                <div style={{ padding: '32px 20px', textAlign: 'center', color: '#7DB9E8' }}><Search size={24} style={{ margin: '0 auto 8px', display: 'block', opacity: 0.35 }}/><p style={{ fontSize: 13, margin: 0 }}>No active assets found</p></div>
              ) : filteredAssets.map((a, i) => {
                const isSelected = selectedAsset?.asset_id === a.asset_id;
                return (
                  <div key={a.asset_id} className="ri-asset-row" onClick={() => setSelectedAsset(isSelected ? null : a)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', cursor: 'pointer', borderBottom: i < filteredAssets.length - 1 ? '1px solid #EBF5FB' : 'none', background: isSelected ? '#EBF5FB' : 'white', transition: 'background 0.12s' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 700, fontSize: 13, color: '#0D2B55' }}>{a.name}</span>
                        <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#6b7280' }}>{a.asset_code}</span>
                      </div>
                      <div style={{ fontSize: 11, color: '#94A3B8', marginTop: 2 }}>{a.category_name || 'No category'}{a.location ? ` · 📍 ${a.location}` : ''}{a.department ? ` · ${a.department}` : ''}</div>
                    </div>
                    {isSelected && <CheckCircle size={16} color="#1A73B5" style={{ flexShrink: 0 }}/>}
                  </div>
                );
              })}
            </div>
            {selectedAsset && (
              <div style={{ padding: '10px 14px', background: '#EBF5FB', borderTop: '1px solid #D6E8F7', display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle size={13} color="#1A73B5"/>
                <span style={{ fontSize: 12, color: '#0D2B55', fontWeight: 600 }}>Selected: {selectedAsset.name} ({selectedAsset.asset_code})</span>
                <button onClick={() => setSelectedAsset(null)} style={{ marginLeft: 'auto', border: 'none', background: 'none', cursor: 'pointer', color: '#94A3B8', display: 'flex' }}><X size={12}/></button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Step 3 — Describe */}
      {selectedType && selectedAsset && (
        <div style={{ marginBottom: 24, animation: 'fadeUp .3s ease both' }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#1A4F8A', textTransform: 'uppercase', letterSpacing: '1px', margin: '0 0 12px' }}>Step 3 — Describe the issue</p>
          <div style={{ background: 'white', borderRadius: 12, border: '1px solid #D6E8F7', padding: '20px', boxShadow: '0 1px 8px rgba(13,43,85,0.05)', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {selectedType === 'maintenance_needed' && (
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#0D2B55', marginBottom: 10 }}>Urgency</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                  {URGENCY_OPTS.map(u => {
                    const sel = urgency === u.value;
                    return <button key={u.value} type="button" onClick={() => setUrgency(u.value)} style={{ padding: '9px 6px', border: `1.5px solid ${sel ? u.color : '#D6E8F7'}`, borderRadius: 8, cursor: 'pointer', fontFamily: 'inherit', fontSize: 12, fontWeight: 700, background: sel ? `${u.color}12` : 'white', color: sel ? u.color : '#6b7280', transition: 'all .15s' }}>{u.label}</button>;
                  })}
                </div>
              </div>
            )}
            <div>
              <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#0D2B55', marginBottom: 6 }}>
                {selectedType === 'asset_missing' ? 'When and where did you last see it?' : selectedType === 'asset_destroyed' ? 'What happened to the asset?' : 'What is wrong with the asset?'}
                <span style={{ color: '#C0392B', marginLeft: 4 }}>*</span>
              </label>
              <textarea className="ri-input" placeholder={selectedType === 'asset_missing' ? 'e.g. It was in Ward 2A yesterday but is not there today…' : selectedType === 'asset_destroyed' ? 'e.g. Dropped from trolley, screen cracked and device not powering on…' : 'e.g. The device is making unusual noise and readings are inconsistent…'} rows={4} value={description} onChange={e => setDescription(e.target.value)} style={{ ...inp, resize: 'vertical', minHeight: 100 }}/>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 5 }}>
                <span style={{ fontSize: 11, color: description.length < 10 ? '#C0392B' : '#7DB9E8' }}>{description.length < 10 ? `${10 - description.length} more characters needed` : `${description.length} characters`}</span>
              </div>
            </div>
            {selectedType === 'asset_destroyed' && (
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 8, padding: '12px 14px' }}>
                <AlertTriangle size={15} color="#C0392B" style={{ flexShrink: 0, marginTop: 1 }}/>
                <p style={{ fontSize: 12, color: '#C0392B', margin: 0, lineHeight: 1.5 }}>Reporting as destroyed will mark this asset <strong>permanently non-functional</strong>. Management will be notified immediately.</p>
              </div>
            )}
            {selectedType === 'asset_missing' && (
              <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: 8, padding: '12px 14px' }}>
                <AlertTriangle size={15} color="#D97706" style={{ flexShrink: 0, marginTop: 1 }}/>
                <p style={{ fontSize: 12, color: '#92400E', margin: 0, lineHeight: 1.5 }}>The asset will be marked as <strong>Missing</strong> and an alert will be sent to your manager for investigation.</p>
              </div>
            )}
            <button onClick={() => setShowConfirm(true)} disabled={!canSubmit} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '13px', borderRadius: 8, border: 'none', cursor: canSubmit ? 'pointer' : 'not-allowed', background: canSubmit ? (selectedType === 'asset_destroyed' ? '#C0392B' : selectedType === 'asset_missing' ? '#D97706' : 'linear-gradient(135deg, #0D2B55, #1A73B5)') : '#EBF5FB', color: canSubmit ? 'white' : '#7DB9E8', fontSize: 14, fontWeight: 700, fontFamily: 'inherit', boxShadow: canSubmit ? '0 4px 14px rgba(13,43,85,0.20)' : 'none', transition: 'all 0.2s' }} onMouseEnter={e => { if (canSubmit) e.currentTarget.style.opacity = '0.88'; }} onMouseLeave={e => e.currentTarget.style.opacity = '1'}>
              <Send size={15}/> {cfg?.actionLabel}
            </button>
          </div>
        </div>
      )}

      {/* Session History */}
      {history.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#1A4F8A', textTransform: 'uppercase', letterSpacing: '1px', margin: '0 0 12px' }}>Submitted this session ({history.length})</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {history.map(h => {
              const c = ISSUE_CONFIG[h.type];
              return (
                <div key={h.id} className="ri-hist-row" style={{ display: 'flex', alignItems: 'flex-start', gap: 14, padding: '14px 16px', background: 'white', borderRadius: 10, border: `1px solid ${c.border}`, boxShadow: '0 1px 4px rgba(13,43,85,0.04)' }}>
                  <div style={{ width: 36, height: 36, borderRadius: 9, background: c.bg, border: `1px solid ${c.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: c.color, flexShrink: 0 }}>{c.icon}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: '#0D2B55' }}>{h.asset_name}</span>
                      <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#6b7280' }}>{h.asset_code}</span>
                      <span style={{ fontSize: 11, fontWeight: 700, color: c.color }}>{c.label}</span>
                      {h.urgency && <span style={{ fontSize: 11, color: URGENCY_OPTS.find(u => u.value === h.urgency)?.color || '#374151' }}>{h.urgency}</span>}
                    </div>
                    <p style={{ fontSize: 12, color: '#6b7280', margin: '0 0 4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{h.description}</p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#94A3B8' }}><Clock size={11}/><span>{fmt(h.submitted_at)}</span></div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#1A73B5', fontSize: 11, fontWeight: 700, flexShrink: 0 }}><CheckCircle size={13}/>Sent</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Confirm Modal */}
      {showConfirm && cfg && selectedAsset && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(13,43,85,0.60)', zIndex: 60, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, backdropFilter: 'blur(4px)' }} onClick={e => { if (e.target === e.currentTarget && !submitting) setShowConfirm(false); }}>
          <div style={{ background: 'white', borderRadius: 16, width: '100%', maxWidth: 420, boxShadow: '0 20px 60px rgba(13,43,85,0.30)', overflow: 'hidden' }}>
            <div style={{ padding: '20px 24px', background: cfg.bg, borderBottom: `1px solid ${cfg.border}`, display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 42, height: 42, borderRadius: 9, background: cfg.color, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', flexShrink: 0 }}>{cfg.icon}</div>
              <div>
                <h2 style={{ fontSize: 17, fontWeight: 700, color: '#0D2B55', margin: '0 0 2px' }}>Confirm — {cfg.label}</h2>
                <p style={{ fontSize: 12, color: cfg.color, margin: 0 }}>This will notify your manager immediately</p>
              </div>
              {!submitting && <button onClick={() => setShowConfirm(false)} style={{ marginLeft: 'auto', border: 'none', background: 'rgba(0,0,0,0.06)', borderRadius: 7, padding: 7, cursor: 'pointer', display: 'flex' }}><X size={14} color="#374151"/></button>}
            </div>
            <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ background: '#F4F9FD', border: '1px solid #D6E8F7', borderRadius: 8, padding: '14px 16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: 14, color: '#0D2B55' }}>{selectedAsset.name}</span>
                  <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#6b7280' }}>{selectedAsset.asset_code}</span>
                </div>
                {selectedType === 'maintenance_needed' && <div style={{ marginBottom: 6 }}><span style={{ fontSize: 12, color: URGENCY_OPTS.find(u => u.value === urgency)?.color, fontWeight: 600 }}>{urgency.charAt(0).toUpperCase() + urgency.slice(1)} urgency</span></div>}
                <p style={{ fontSize: 12, color: '#374151', margin: 0, lineHeight: 1.5 }}>{description}</p>
              </div>
              <div>
                <p style={{ fontSize: 12, fontWeight: 700, color: '#0D2B55', margin: '0 0 6px' }}>What happens when you confirm:</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {(selectedType === 'asset_missing' ? ['✓ Asset status → Missing', '✓ Alert sent to your manager', '✓ Alert sent to admin', '✓ Investigation record created']
                    : selectedType === 'asset_destroyed' ? ['✓ Asset status → Destroyed', '✓ Alert sent to your manager', '✓ Alert sent to admin', '✓ Asset flagged for write-off']
                    : ['✓ Maintenance request submitted', '✓ Manager notified for approval', '✓ Admin notified', '✓ Request tracked in system']).map(item => (
                    <p key={item} style={{ fontSize: 12, color: '#5B9BD5', margin: 0 }}>{item}</p>
                  ))}
                </div>
              </div>
            </div>
            <div style={{ padding: '16px 24px', borderTop: '1px solid #EBF5FB', display: 'flex', gap: 10 }}>
              <button onClick={() => setShowConfirm(false)} disabled={submitting} style={{ flex: 1, padding: '11px', border: '1.5px solid #D6E8F7', background: 'white', borderRadius: 8, fontSize: 13, fontWeight: 500, cursor: submitting ? 'not-allowed' : 'pointer', fontFamily: 'inherit', color: '#374151', opacity: submitting ? 0.5 : 1 }}>Cancel</button>
              <button onClick={handleSubmit} disabled={submitting} style={{ flex: 2, padding: '11px', border: 'none', borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: submitting ? 'not-allowed' : 'pointer', fontFamily: 'inherit', opacity: submitting ? 0.7 : 1, transition: 'opacity 0.2s', background: selectedType === 'asset_destroyed' ? '#C0392B' : selectedType === 'asset_missing' ? '#D97706' : 'linear-gradient(135deg, #0D2B55, #1A73B5)', color: 'white', boxShadow: `0 4px 14px ${cfg.color}33` }} onMouseEnter={e => { if (!submitting) e.currentTarget.style.opacity = '0.88'; }} onMouseLeave={e => e.currentTarget.style.opacity = submitting ? '0.7' : '1'}>
                {submitting ? <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}><span style={{ width: 14, height: 14, border: '2px solid rgba(255,255,255,0.4)', borderTopColor: 'white', borderRadius: '50%', display: 'inline-block', animation: 'spin .8s linear infinite' }}/>Submitting…</span> : `Confirm — ${cfg.actionLabel}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}