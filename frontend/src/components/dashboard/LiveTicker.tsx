// frontend/src/components/dashboard/LiveTicker.tsx
import { useEventsStream } from "../../context/useEventsStream";

function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 5) return "ahora";
  if (s < 60) return `hace ${s}s`;
  const m = Math.floor(s / 60);
  return `hace ${m}m`;
}

export function LiveTicker() {
  const { recentEvents, connected } = useEventsStream();
  return (
    <div className="ticker-card">
      <div className="chart-title">
        ⚡ Actividad en vivo
        <span className={`live-badge ${connected ? "live-on" : "live-off"}`} style={{ float: "right" }}>
          <span className="live-dot" /> {connected ? "En vivo" : "Desconectado"}
        </span>
      </div>
      <div className="ticker-list">
        {recentEvents.length === 0 && (
          <div style={{ color: "#94a3b8", textAlign: "center", padding: 20, fontSize: 13 }}>
            Sin actividad todavía
          </div>
        )}
        {recentEvents.map((e) => (
          <div key={e.key} className="ticker-row">
            <span className={`ticker-type ${e.type === "dead_time" ? "dead" : "seg"}`}>
              {e.type === "dead_time" ? "⏸" : "🗣"}
            </span>
            <span className="ticker-meeting">{e.meeting_id}</span>
            <span className="ticker-text">
              {e.type === "dead_time"
                ? `Silencio detectado (${e.duration?.toFixed(0)}s)`
                : `${e.speaker}: "${e.text?.slice(0, 60)}${(e.text?.length ?? 0) > 60 ? "…" : ""}"`}
            </span>
            <span className="ticker-time">{timeAgo(e.at)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
