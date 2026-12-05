// frontend/src/components/MeetingCard.tsx
import { useNow } from "../hooks/useNow";
import type { MeetingLiveDelta, MeetingSummary } from "../types/meeting";

const SILENCE_THRESHOLD_SEC = 30;

interface Props {
  summary: MeetingSummary;
  live: MeetingLiveDelta | undefined;
  onClick: () => void;
  canManage: boolean;
  onEdit: (m: MeetingSummary) => void;
  onDelete: (m: MeetingSummary) => void;
  onTransition: (m: MeetingSummary, newStatus: "active" | "finished") => void;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(0)}s`;
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m}m ${Math.round(seconds % 60)}s`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  const d = Math.floor(h / 24);
  return `${d}d ${h % 24}h`;
}

export function MeetingCard({
  summary,
  live,
  onClick,
  canManage,
  onEdit,
  onDelete,
  onTransition,
}: Props) {
  const now = useNow(3000);

  const segmentCount = summary.segment_count + (live?.segmentCount ?? 0);
  const deadTimeCount = summary.dead_time_count + (live?.deadTimeCount ?? 0);
  const totalSilence = summary.total_silence_seconds + (live?.totalSilenceSeconds ?? 0);
  const lastSegmentAt = live?.lastSegmentAt ?? summary.last_segment_at;
  const lastSpeaker = live?.lastSpeaker ?? summary.last_speaker;
  const lastText = live?.lastText ?? summary.last_text;

  const scheduledEnd = new Date(summary.scheduled_end).getTime();
  const isWithinWindow = now < scheduledEnd;

  // La reunión sigue marcada como "active", pero ya pasó su hora programada de fin
  const isExpired = summary.status === "active" && !isWithinWindow;

  const secondsSinceLast = lastSegmentAt
    ? (now - new Date(lastSegmentAt).getTime()) / 1000
    : null;

  // Solo marcamos silencio si está activa, no ha expirado y estamos dentro de la ventana programada
  const isSilentNow =
    !isExpired &&
    summary.status === "active" &&
    isWithinWindow &&
    secondsSinceLast !== null &&
    secondsSinceLast >= SILENCE_THRESHOLD_SEC;

  const isInactive = summary.status !== "active" || isExpired;

  return (
    <div
      className={`meeting-card ${isSilentNow ? "silent" : ""} ${isInactive ? "inactive" : ""}`}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onClick()}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 4 }}>
        <div style={{ fontWeight: 700, fontSize: 16 }}>{summary.nrc}</div>
        <StatusBadge status={summary.status} silent={isSilentNow} expired={isExpired} />
      </div>

      {canManage && (
        <div className="card-admin-actions" onClick={(e) => e.stopPropagation()}>
          {summary.status === "scheduled" && (
            <button
              className="card-icon-btn success"
              title="Iniciar ahora"
              onClick={(e) => { e.stopPropagation(); onTransition(summary, "active"); }}
            >▶</button>
          )}
          {summary.status === "active" && (
            <button
              className="card-icon-btn"
              title="Finalizar ahora"
              onClick={(e) => { e.stopPropagation(); onTransition(summary, "finished"); }}
            >⏹</button>
          )}
          <button className="card-icon-btn" title="Editar" onClick={(e) => { e.stopPropagation(); onEdit(summary); }}>✎</button>
          <button className="card-icon-btn danger" title="Eliminar" onClick={(e) => { e.stopPropagation(); onDelete(summary); }}>🗑</button>
        </div>
      )}

      <div style={{ fontSize: 12, color: "#64748b", marginBottom: 10 }}>
        {summary.teacher_name}
        {summary.course_name && <> · {summary.course_name}</>}
      </div>

      {lastText ? (
        <div style={{ fontSize: 13, color: "#334155", minHeight: 36, lineHeight: 1.4 }}>
          <strong style={{ color: "#0f172a" }}>{lastSpeaker}:</strong>{" "}
          {lastText.length > 90 ? lastText.slice(0, 90) + "…" : lastText}
        </div>
      ) : (
        <div style={{ fontSize: 13, color: "#94a3b8", minHeight: 36, fontStyle: "italic" }}>
          Sin transcripción todavía
        </div>
      )}

      <div style={{ display: "flex", gap: 16, marginTop: 12, fontSize: 12, color: "#475569" }}>
        <span>📝 {segmentCount}</span>
        <span>⏸ {deadTimeCount}</span>
        <span title="Tiempo total de silencio acumulado">⏱ {formatDuration(totalSilence)}</span>
      </div>

      {isSilentNow && secondsSinceLast !== null && (
        <div style={{ marginTop: 8, fontSize: 12, color: "#92400e", fontWeight: 600 }}>
          Silencio hace {formatDuration(secondsSinceLast)}
        </div>
      )}
      {isExpired && (
        <div style={{ marginTop: 8, fontSize: 12, color: "#64748b" }}>
          Sesión finalizada
        </div>
      )}
    </div>
  );
}

function StatusBadge({
  status,
  silent,
  expired,
}: {
  status: MeetingSummary["status"];
  silent: boolean;
  expired: boolean;
}) {
  if (expired) {
    return (
      <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 12, background: "#e2e8f0", color: "#475569", fontWeight: 600 }}>
        EXPIRADA
      </span>
    );
  }
  if (status === "scheduled") {
    return <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 12, background: "#dbeafe", color: "#1e40af", fontWeight: 600 }}>PROGRAMADA</span>;
  }
  if (status === "active" && silent) {
    return (
      <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 12, background: "#fef3c7", color: "#92400e", fontWeight: 600 }}>
        SILENCIO
      </span>
    );
  }
  if (status === "active") {
    return (
      <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 12, background: "#dcfce7", color: "#166534", fontWeight: 600 }}>
        ACTIVA
      </span>
    );
  }
  if (status === "finished") {
    return (
      <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 12, background: "#e2e8f0", color: "#475569", fontWeight: 600 }}>
        FINALIZADA
      </span>
    );
  }
  return (
    <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 12, background: "#e2e8f0", color: "#475569", fontWeight: 600 }}>
      {status.toUpperCase()}
    </span>
  );
}
