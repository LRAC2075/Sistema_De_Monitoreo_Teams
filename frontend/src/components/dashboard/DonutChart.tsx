// frontend/src/components/dashboard/DonutChart.tsx
const COLORS: Record<string, string> = {
  excelente: "#10b981",
  bueno: "#3b82f6",
  aceptable: "#f59e0b",
  insuficiente: "#f97316",
  deficiente: "#ef4444",
};

const LABELS: Record<string, string> = {
  excelente: "Excelente", bueno: "Bueno", aceptable: "Aceptable",
  insuficiente: "Insuficiente", deficiente: "Deficiente",
};

export function DonutChart({ data }: { data: Record<string, number> }) {
  const entries = Object.entries(data).filter(([, v]) => v > 0);
  const total = entries.reduce((s, [, v]) => s + v, 0);
  const R = 70, C = 2 * Math.PI * R, center = 90;

  let offset = 0;
  return (
    <div className="chart-card">
      <div className="chart-title">🎯 Distribución de rúbricas</div>
      <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
        <svg viewBox="0 0 180 180" width={160} height={160}>
          <circle cx={center} cy={center} r={R} fill="none" stroke="#f1f5f9" strokeWidth={22} />
          {entries.map(([k, v]) => {
            const len = (v / total) * C;
            const el = (
              <circle
                key={k} cx={center} cy={center} r={R}
                fill="none" stroke={COLORS[k] ?? "#94a3b8"} strokeWidth={22}
                strokeDasharray={`${len} ${C - len}`}
                strokeDashoffset={-offset}
                transform={`rotate(-90 ${center} ${center})`}
                className="donut-arc"
              />
            );
            offset += len;
            return el;
          })}
          <text x={center} y={center - 4} textAnchor="middle" fontSize="24" fontWeight="800" fill="#0f172a">{total}</text>
          <text x={center} y={center + 14} textAnchor="middle" fontSize="10" fill="#64748b">evaluaciones</text>
        </svg>
        <div className="donut-legend">
          {entries.map(([k, v]) => (
            <div key={k} className="donut-legend-row">
              <span className="donut-dot" style={{ background: COLORS[k] }} />
              <span style={{ flex: 1 }}>{LABELS[k]}</span>
              <span style={{ fontWeight: 700 }}>{v}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
