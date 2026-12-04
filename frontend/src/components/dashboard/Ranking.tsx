// frontend/src/components/dashboard/Ranking.tsx
import type { RankingRow } from "../../hooks/useDashboard";

const MEDALS = ["🥇", "🥈", "🥉"];

function fmtSilence(s: number): string {
  if (s < 60) return `${s.toFixed(0)}s`;
  return `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
}

export function Ranking({ data }: { data: RankingRow[] }) {
  return (
    <div className="chart-card">
      <div className="chart-title">🏆 Ranking de docentes (últimos 30 días)</div>
      {data.length === 0 && (
        <div style={{ color: "#94a3b8", textAlign: "center", padding: 20, fontSize: 13 }}>
          Sin evaluaciones registradas
        </div>
      )}
      {data.map((r, i) => (
        <div key={r.teacher_name} className="ranking-row">
          <span className="ranking-medal">{MEDALS[i] ?? `#${i + 1}`}</span>
          <div className="ranking-main">
            <div className="ranking-name">{r.teacher_name}</div>
            <div className="ranking-bar-bg">
              <div className="ranking-bar" style={{ width: `${r.avg_score_pct}%`, animationDelay: `${i * 100}ms` }} />
            </div>
          </div>
          <div className="ranking-stats">
            <div className="ranking-score">{r.avg_score_pct}%</div>
            <div className="ranking-hint">{r.evaluations} eval · {fmtSilence(r.total_silence_seconds)} silencio</div>
          </div>
        </div>
      ))}
    </div>
  );
}
