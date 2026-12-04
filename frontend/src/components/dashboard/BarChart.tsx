// frontend/src/components/dashboard/BarChart.tsx
import type { HourBucket } from "../../hooks/useDashboard";

export function BarChart({ data }: { data: HourBucket[] }) {
  const max = Math.max(...data.map((d) => d.count), 1);
  const W = 700, H = 180, PAD = 24;
  const barW = (W - PAD * 2) / 24;

  return (
    <div className="chart-card">
      <div className="chart-title">📈 Silencios por hora</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="bar-chart-svg">
        {[0.25, 0.5, 0.75, 1].map((f) => (
          <line key={f} x1={PAD} x2={W - PAD} y1={H - PAD - (H - PAD * 2) * f}
            y2={H - PAD - (H - PAD * 2) * f} stroke="#e2e8f0" strokeDasharray="4 4" />
        ))}
        {data.map((d, i) => {
          const h = (d.count / max) * (H - PAD * 2);
          return (
            <g key={d.hour}>
              <rect
                x={PAD + i * barW + 2}
                y={H - PAD - h}
                width={barW - 4}
                height={h}
                rx={4}
                fill={`url(#barGrad-${d.count > 0 ? "active" : "empty"})`}
                className="bar-rect"
                style={{ transformOrigin: `${PAD + i * barW + barW / 2}px ${H - PAD}px`, animationDelay: `${i * 20}ms` }}
              />
              {i % 4 === 0 && (
                <text x={PAD + i * barW + barW / 2} y={H - 6} textAnchor="middle" fontSize="10" fill="#94a3b8">
                  {d.hour}h
                </text>
              )}
            </g>
          );
        })}
        <defs>
          <linearGradient id="barGrad-active" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fbbf24" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
          <linearGradient id="barGrad-empty" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
