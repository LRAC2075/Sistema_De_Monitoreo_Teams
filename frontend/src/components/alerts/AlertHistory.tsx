// frontend/src/components/alerts/AlertHistory.tsx
import { useAlerts } from "../../context/useAlerts";

function fmtDuration(s: number): string {
  if (s < 60) return `${s.toFixed(0)}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${Math.round(s % 60)}s`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
}

function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `hace ${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `hace ${m}m`;
  return `hace ${Math.floor(m / 60)}h`;
}

export function AlertHistory() {
  const { todayAlerts, acknowledge } = useAlerts();
  const pending = todayAlerts.filter((a) => !a.acknowledged);
  const acked = todayAlerts.filter((a) => a.acknowledged);

  return (
    <div className="chart-card">
      <div className="chart-title">
        🚨 Alertas del día
        {pending.length > 0 && (
          <span className="alert-badge-pending">{pending.length} pendientes</span>
        )}
      </div>

      {todayAlerts.length === 0 && (
        <div style={{ color: "#94a3b8", textAlign: "center", padding: 24, fontSize: 13 }}>
          Sin alertas todavía. Las clases activas se monitorizan automáticamente.
        </div>
      )}

      {pending.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          {pending.map((a) => (
            <div key={a.id} className="alert-row pending">
              <div className="alert-row-icon">⚠️</div>
              <div className="alert-row-body">
                <div className="alert-row-title">
                  <strong>{a.nrc}</strong> · {a.teacher_name}
                </div>
                <div className="alert-row-detail">
                  {fmtDuration(a.duration_seconds)} sin transcripción · {timeAgo(a.created_at)}
                </div>
              </div>
              <button className="alert-row-btn" onClick={() => acknowledge(a.id)}>
                Atender
              </button>
            </div>
          ))}
        </div>
      )}

      {acked.length > 0 && (
        <div>
          <div style={{ fontSize: 11, color: "#94a3b8", textTransform: "uppercase", fontWeight: 600, marginBottom: 8 }}>
            Atendidas ({acked.length})
          </div>
          {acked.slice(0, 5).map((a) => (
            <div key={a.id} className="alert-row acked">
              <div className="alert-row-icon">✓</div>
              <div className="alert-row-body">
                <div className="alert-row-title">
                  <strong>{a.nrc}</strong> · {a.teacher_name}
                </div>
                <div className="alert-row-detail">
                  {fmtDuration(a.duration_seconds)} · por {a.acknowledged_by} {a.acknowledged_at && timeAgo(a.acknowledged_at)}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
