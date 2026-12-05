// frontend/src/components/MeetingDetailPanel.tsx
import { useMemo, useState } from "react";
import { useMeetingDetail } from "../hooks/useMeetingDetail";
import type { MeetingSummary } from "../types/meeting";
import { RubricTab } from "./RubricTab";
import { SilenceDistribution } from "./SilenceDistribution";
import { StatCard } from "./StatCard";
import { useAuth } from "../context/useAuth";

type Tab = "all" | "segments" | "silences" | "rubric";

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("es-PE", { hour12: false });
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(0)}s`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}m ${s}s`;
}

interface Props {
  meeting: MeetingSummary;
  onClose: () => void;
}

export function MeetingDetailPanel({ meeting, onClose }: Props) {
  const [tab, setTab] = useState<Tab>("all");
  const meetingId = meeting.workiq_meeting_id;
  const { user } = useAuth();
  const canEvaluate = user?.role === "admin" || user?.role === "evaluador";

  const { timeline, deadTimes, loading, live } = useMeetingDetail({
    meetingUuid: meeting.id,
    externalMeetingId: meetingId ?? "",
  });

  // Filtra el timeline a la ventana programada de la reunión
  const sessionTimeline = useMemo(() => {
    const start = new Date(meeting.scheduled_start).getTime();
    const end = new Date(meeting.scheduled_end).getTime();
    return timeline.filter((item) => {
      const t = new Date(item.at).getTime();
      return t >= start && t <= end;
    });
  }, [timeline, meeting.scheduled_start, meeting.scheduled_end]);

  // Duración real de la sesión (solo eventos dentro de la ventana)
  const durationSeconds = useMemo(() => {
    if (sessionTimeline.length >= 2) {
      const first = new Date(sessionTimeline[0].at).getTime();
      const last = new Date(sessionTimeline[sessionTimeline.length - 1].at).getTime();
      return Math.max((last - first) / 1000, 1);
    }
    const start = new Date(meeting.scheduled_start).getTime();
    const end = new Date(meeting.scheduled_end).getTime();
    return Math.max((end - start) / 1000, 0);
  }, [sessionTimeline, meeting.scheduled_start, meeting.scheduled_end]);

  // Filtrar según la pestaña activa sobre sessionTimeline
  const filteredTimeline = useMemo(() => {
    if (tab === "segments") return sessionTimeline.filter((i) => i.kind === "segment");
    if (tab === "silences") return sessionTimeline.filter((i) => i.kind === "dead_time");
    return sessionTimeline;
  }, [sessionTimeline, tab]);

  if (!meetingId) {
    return (
      <>
        <div className="detail-overlay" onClick={onClose} />
        <div className="detail-panel">
          <button className="close-btn" onClick={onClose} aria-label="Cerrar">✕</button>
          <h2>{meeting.nrc}</h2>
          <p style={{ color: "var(--text-muted)" }}>
            Esta reunión aún no tiene un ID de Work IQ asociado, por lo que no hay stream disponible.
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="detail-overlay" onClick={onClose} />
      <div className="detail-panel">
        <button className="close-btn" onClick={onClose} aria-label="Cerrar">✕</button>

        {/* Header */}
        <header className="detail-header">
          <div>
            <div className="detail-nrc">{meeting.nrc}</div>
            <div className="detail-teacher">
              {meeting.teacher_name}
              {meeting.course_name && <> · {meeting.course_name}</>}
            </div>
          </div>
          <div className={`live-badge ${live ? "live-on" : "live-off"}`}>
            <span className="live-dot" />
            {live ? "En vivo" : "Sin conexión"}
          </div>
        </header>

        {/* Stats */}
        <div className="detail-stats">
          <StatCard label="Segmentos" value={meeting.segment_count} icon="📝" />
          <StatCard label="Silencios" value={meeting.dead_time_count} icon="⏸" tone="warning" />
          <StatCard
            label="Silencio total"
            value={formatDuration(meeting.total_silence_seconds)}
            icon="⏱"
            tone="warning"
          />
          <StatCard
            label="Duración"
            value={durationSeconds > 0 ? formatDuration(durationSeconds) : "—"}
            icon="🕒"
          />
        </div>

        {/* Distribución */}
        <SilenceDistribution
          totalSilenceSeconds={meeting.total_silence_seconds}
          totalDurationSeconds={durationSeconds}
        />

        {/* Tabs */}
        <div className="detail-tabs">
          <button className={tab === "all" ? "active" : ""} onClick={() => setTab("all")}>Todo ({timeline.length})</button>
          <button className={tab === "segments" ? "active" : ""} onClick={() => setTab("segments")}>Transcripción</button>
          <button className={tab === "silences" ? "active" : ""} onClick={() => setTab("silences")}>Silencios ({deadTimes.length})</button>
          {canEvaluate && (  // ← condicional
            <button className={tab === "rubric" ? "active" : ""} onClick={() => setTab("rubric")}>Rúbrica</button>
          )}
        </div>

        {/* Cuerpo condicional */}
        {tab === "rubric" && canEvaluate ? (
          <RubricTab meetingUuid={meeting.id} />
        ) : (
          <div className="timeline">
            {loading && (
              <div className="timeline-empty">Cargando histórico...</div>
            )}
            {!loading && filteredTimeline.length === 0 && (
              <div className="timeline-empty">
                Sin eventos todavía. Inicia un mock para ver datos en vivo.
              </div>
            )}
            {filteredTimeline.map((item, idx) =>
              item.kind === "segment" ? (
                <div
                  key={`s-${item.data.key}`}
                  className="timeline-item timeline-segment"
                  style={{ animationDelay: `${idx * 15}ms` }}
                >
                  <div className="timeline-marker" />
                  <div className="timeline-body">
                    <div className="timeline-meta">
                      <strong>{item.data.speaker_name}</strong>
                      <span>{formatTime(item.data.audio_capture_time)}</span>
                    </div>
                    <div className="timeline-text">{item.data.text}</div>
                  </div>
                </div>
              ) : (
                <div
                  key={`d-${item.data.key}`}
                  className="timeline-item timeline-silence"
                  style={{ animationDelay: `${idx * 15}ms` }}
                >
                  <div className="timeline-marker" />
                  <div className="timeline-body">
                    <div className="timeline-meta">
                      <strong>⏸ Silencio · {item.data.duration_seconds.toFixed(1)}s</strong>
                      <span>
                        {formatTime(item.data.start)} → {formatTime(item.data.end)}
                      </span>
                    </div>
                    <div className="timeline-text timeline-silence-text">
                      Umbral: {item.data.threshold_seconds}s
                    </div>
                  </div>
                </div>
              ),
            )}
          </div>
        )}
      </div>
    </>
  );
}
