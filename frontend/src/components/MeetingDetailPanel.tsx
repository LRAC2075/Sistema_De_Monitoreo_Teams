// frontend/src/components/MeetingDetailPanel.tsx
import { MeetingStream } from "./MeetingStream";
import type { MeetingSummary } from "../types/meeting";

interface Props {
  meeting: MeetingSummary;
  onClose: () => void;
}

export function MeetingDetailPanel({ meeting, onClose }: Props) {
  if (!meeting.workiq_meeting_id) {
    return (
      <>
        <div className="detail-overlay" onClick={onClose} />
        <div className="detail-panel">
          <button className="close-btn" onClick={onClose}>✕</button>
          <h2>{meeting.nrc}</h2>
          <p style={{ color: "#64748b" }}>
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
        <button className="close-btn" onClick={onClose}>✕</button>
        <h2 style={{ marginTop: 0 }}>{meeting.nrc}</h2>
        <div style={{ fontSize: 13, color: "#64748b", marginBottom: 16 }}>
          {meeting.teacher_name}
          {meeting.course_name && <> · {meeting.course_name}</>}
        </div>

        <div style={{ display: "flex", gap: 16, marginBottom: 20, fontSize: 13 }}>
          <div>
            <div style={{ color: "#64748b", fontSize: 11 }}>Segmentos</div>
            <div style={{ fontWeight: 700, fontSize: 18 }}>{meeting.segment_count}</div>
          </div>
          <div>
            <div style={{ color: "#64748b", fontSize: 11 }}>Silencios</div>
            <div style={{ fontWeight: 700, fontSize: 18 }}>{meeting.dead_time_count}</div>
          </div>
          <div>
            <div style={{ color: "#64748b", fontSize: 11 }}>Silencio total</div>
            <div style={{ fontWeight: 700, fontSize: 18 }}>
              {meeting.total_silence_seconds.toFixed(0)}s
            </div>
          </div>
        </div>

        <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8, borderTop: "1px solid #e2e8f0", paddingTop: 16 }}>
          Stream en vivo
        </div>
        <MeetingStream meetingId={meeting.workiq_meeting_id} />
      </div>
    </>
  );
}
