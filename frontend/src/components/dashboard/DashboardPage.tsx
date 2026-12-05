// frontend/src/components/dashboard/DashboardPage.tsx
import { useDashboard } from "../../hooks/useDashboard";
import { AlertHistory } from "../alerts/AlertHistory";
import { BarChart } from "./BarChart";
import { DonutChart } from "./DonutChart";
import { KpiCard } from "./KpiCard";
import { LiveTicker } from "./LiveTicker";
import { Ranking } from "./Ranking";

function fmtDuration(s: number): string {
  if (s < 60) return `${s.toFixed(0)}s`;
  return `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
}

export function DashboardPage() {
  const { overview, timeseries, ranking, loading } = useDashboard();

  if (loading || !overview) {
    return <div style={{ textAlign: "center", padding: 64, color: "#64748b" }}>Cargando dashboard...</div>;
  }

  return (
    <div className="dashboard-page">
      <div className="kpi-grid">
        <KpiCard
          icon="⬤" label="Reuniones activas"
          value={overview.active_meetings}
          hint={`${overview.finished_today} finalizadas hoy`}
          gradient="linear-gradient(135deg, #ef4444, #f97316)"
        />
        <KpiCard
          icon="⏸" label="Silencios hoy"
          value={overview.dead_times_today}
          hint={`${fmtDuration(overview.total_silence_today_seconds)} acumulados`}
          gradient="linear-gradient(135deg, #f59e0b, #fbbf24)"
        />
        <KpiCard
          icon="⭐" label="Score promedio"
          value={`${overview.avg_score_pct}%`}
          hint={`${overview.evaluations_30d} evaluaciones`}
          gradient="linear-gradient(135deg, #6366f1, #8b5cf6)"
        />
        <KpiCard
          icon="📊" label="Cumplimiento"
          value={`${overview.avg_score_pct >= 74 ? "Bueno" : "Por mejorar"}`}
          hint="Umbral aceptable: 74%"
          gradient="linear-gradient(135deg, #10b981, #34d399)"
        />
      </div>

      <div className="two-col-grid">
        <BarChart data={timeseries} />
        <DonutChart data={overview.rubric_distribution} />
      </div>

      <LiveTicker />

      <AlertHistory />

      <Ranking data={ranking} />
    </div>
  );
}
