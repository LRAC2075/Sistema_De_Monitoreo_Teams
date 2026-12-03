// frontend/src/components/MeetingCard.tsx
import { useNow } from "../hooks/useNow";
import type { MeetingLiveDelta, MeetingSummary } from "../types/meeting";

const SILENCE_THRESHOLD_SEC = 30;

interface Props {
  summary: MeetingSummary;
  live: MeetingLiveDelta | undefined;
  onClick: () => void;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(0)}s`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}m ${s}s`;
}

export function MeetingCard({ summary, live, onClick }: Props) {
  const now = useNow(3000);

  const segmentCount = summary.segment_count + (live?.segmentCount ?? 0);
  const deadTimeCount = summary.dead_time_count + (live?.deadTimeCount ?? 0);
  const totalSilence = summary.total_silence_seconds + (live?.totalSilenceSeconds ?? 0);
  const lastSegmentAt = live?.lastSegmentAt ?? summary.last_segment_at;
  const lastSpeaker = live?.lastSpeaker ?? summary.last_speaker;
  const lastText = live?.lastText ?? summary.last_text;

  const secondsSinceLast = lastSegmentAt
    ? (now - new Date(lastSegmentAt).getTime()) / 1000
    : null;
  const isSilentNow =
    summary.status === "active" &&
    secondsSinceLast !== null &&
    secondsSinceLast >= SILENCE_THRESHOLD_SEC;

  const isInactive = summary.status !== "active";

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
        <StatusBadge status={summary.status} silent={isSilentNow} />
      </div>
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
    </div>
  );
}

function StatusBadge({ status, silent }: { status: MeetingSummary["status"]; silent: boolean }) {
  if (status === "active" && silent) {
    return <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 12, background: "#fef3c7", color: "#92400e", fontWeight: 600 }}>SILENCIO</span>;
  }
  if (status === "active") {
    return <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 12, background: "#dcfce7", color: "#166534", fontWeight: 600 }}>ACTIVA</span>;
  }
  if (status === "finished") {
    return <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 12, background: "#e2e8f0", color: "#475569", fontWeight: 600 }}>FINALIZADA</span>;
  }
  return <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 12, background: "#e2e8f0", color: "#475569", fontWeight: 600 }}>{status.toUpperCase()}</span>;
}
