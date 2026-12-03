// frontend/src/components/MeetingStream.tsx
import { useTranscriptStream } from "../hooks/useTranscriptStream";
import type { DeadTimeEvent, TranscriptSegment } from "../types/transcript";

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("es-PE", { hour12: false });
}

function SegmentRow({ segment }: { segment: TranscriptSegment }) {
  return (
    <div style={{ padding: 10, background: "#fff", borderRadius: 6, marginBottom: 6, border: "1px solid #e2e8f0" }}>
      <div style={{ fontSize: 11, color: "#64748b", marginBottom: 2 }}>
        <strong>{segment.speaker_name}</strong> · {formatTime(segment.audio_capture_time)}
      </div>
      <div style={{ fontSize: 14 }}>{segment.text}</div>
    </div>
  );
}

function DeadTimeRow({ event }: { event: DeadTimeEvent }) {
  return (
    <div style={{ padding: 10, background: "#fff4e5", borderLeft: "3px solid #f59e0b", borderRadius: 6, marginBottom: 6 }}>
      <div style={{ fontSize: 11, fontWeight: "bold", color: "#92400e" }}>⏸ Silencio</div>
      <div style={{ fontSize: 13, color: "#78350f" }}>
        {event.duration_seconds.toFixed(1)}s · {formatTime(event.start)} → {formatTime(event.end)}
      </div>
    </div>
  );
}

export function MeetingStream({ meetingId }: { meetingId: string }) {
  const { events, state } = useTranscriptStream(meetingId);

  return (
    <div>
      <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>
        Stream: <strong>{state}</strong> · {events.length} eventos en esta sesión
      </div>
      {events.length === 0 && state === "connected" && (
        <div style={{ color: "#94a3b8", textAlign: "center", padding: 24, fontSize: 13 }}>
          Esperando eventos de esta reunión...
        </div>
      )}
      {events.map((event, i) =>
        event.type === "segment" ? (
          <SegmentRow key={`s-${i}`} segment={event.data} />
        ) : (
          <DeadTimeRow key={`d-${i}`} event={event.data} />
        ),
      )}
    </div>
  );
}
