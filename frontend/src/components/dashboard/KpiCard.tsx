// frontend/src/components/dashboard/KpiCard.tsx
interface Props {
  label: string;
  value: string | number;
  hint?: string;
  icon: string;
  gradient: string; // ej. "linear-gradient(135deg, #6366f1, #8b5cf6)"
}

export function KpiCard({ label, value, hint, icon, gradient }: Props) {
  return (
    <div className="kpi-card" style={{ background: gradient }}>
      <div className="kpi-icon">{icon}</div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-label">{label}</div>
      {hint && <div className="kpi-hint">{hint}</div>}
    </div>
  );
}
