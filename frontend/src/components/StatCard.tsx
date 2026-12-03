// frontend/src/components/StatCard.tsx
interface Props {
  label: string;
  value: string | number;
  hint?: string;
  tone?: "default" | "warning" | "success";
  icon?: string;
}

export function StatCard({ label, value, hint, tone = "default", icon }: Props) {
  return (
    <div className={`stat-card stat-${tone}`}>
      <div className="stat-label">
        {icon && <span className="stat-icon">{icon}</span>}
        {label}
      </div>
      <div className="stat-value">{value}</div>
      {hint && <div className="stat-hint">{hint}</div>}
    </div>
  );
}
