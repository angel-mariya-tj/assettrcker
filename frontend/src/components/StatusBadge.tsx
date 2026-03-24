// ============================================================
// SAVE THIS AS: frontend/src/components/StatusBadge.tsx
// ============================================================
type Status = 'active' | 'under_maintenance' | 'retired';

const config: Record<Status, { label: string; bg: string; color: string; border: string; dot: string }> = {
  active: {
    label: 'Active',
    bg: '#EBF5FB',
    color: '#1A4F8A',
    border: '#ADD8F0',
    dot: '#1A73B5',
  },
  under_maintenance: {
    label: 'Maintenance',
    bg: '#fffbeb',
    color: '#d97706',
    border: '#fde68a',
    dot: '#f59e0b',
  },
  retired: {
    label: 'Retired',
    bg: '#fef2f2',
    color: '#dc2626',
    border: '#fecaca',
    dot: '#ef4444',
  },
};

export default function StatusBadge({ status }: { status: string }) {
  const s = status as Status;
  const c = config[s] || { label: status, bg: '#F4F9FD', color: '#1A4F8A', border: '#D6E8F7', dot: '#5B9BD5' };
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      padding: '4px 10px', borderRadius: 20, fontSize: 11, fontWeight: 600,
      background: c.bg, color: c.color, border: `1px solid ${c.border}`,
      whiteSpace: 'nowrap',
      fontFamily: "'IBM Plex Sans', sans-serif",
    }}>
      <span style={{ width: 5, height: 5, borderRadius: '50%', background: c.dot, flexShrink: 0 }} />
      {c.label}
    </span>
  );
}