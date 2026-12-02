// frontend/src/components/TranscriptPanel.tsx
import { useState } from "react";
import { useTranscriptStream } from "../hooks/useTranscriptStream";
import type { DeadTimeEvent, TranscriptSegment } from "../types/transcript";

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-PE", { hour12: false });
}

function SegmentCard({ segment }: { segment: TranscriptSegment }) {
  return (
    <div style={{ padding: 12, background: "#fff", borderRadius: 8, marginBottom: 8 }}>
      <div style={{ fontSize: 12, color: "#666", marginBottom: 4 }}>
        <strong>{segment.speaker_name}</strong> · {formatTime(segment.audio_capture_time)}
      </div>
      <div>{segment.text}</div>
    </div>
  );
}

function DeadTimeCard({ event }: { event: DeadTimeEvent }) {
  return (
    <div style={{ padding: 12, background: "#fff4e5", borderLeft: "4px solid #f59e0b", borderRadius: 8, marginBottom: 8 }}>
      <div style={{ fontSize: 12, color: "#92400e", fontWeight: "bold", marginBottom: 4 }}>
        ⏸ Silencio detectado
      </div>
      <div style={{ color: "#78350f" }}>
        {event.duration_seconds.toFixed(1)}s de silencio (umbral: {event.threshold_seconds}s)
      </div>
      <div style={{ fontSize: 11, color: "#92400e", marginTop: 4 }}>
        {formatTime(event.start)} → {formatTime(event.end)}
      </div>
    </div>
  );
}

function MeetingStream({ meetingId }: { meetingId: string }) {
  const { events, state } = useTranscriptStream(meetingId);

  return (
    <>
      <div style={{ marginBottom: 16, padding: 8, background: "#f3f4f6", borderRadius: 4 }}>
        Estado: <strong>{state}</strong> · {events.length} eventos
      </div>
      <div>
        {events.map((event, i) =>
          event.type === "segment" ? (
            <SegmentCard key={`s-${i}`} segment={event.data} />
          ) : (
            <DeadTimeCard key={`d-${i}`} event={event.data} />
          ),
        )}
        {events.length === 0 && state === "connected" && (
          <div style={{ color: "#666", textAlign: "center", padding: 32 }}>
            Esperando eventos... Pulsa "Iniciar mock"
          </div>
        )}
        {state === "disconnected" && (
          <div style={{ color: "#b91c1c", textAlign: "center", padding: 32 }}>
            Desconectado. Pulsa "Conectar WS" para reintentar.
          </div>
        )}
      </div>
    </>
  );
}

export function TranscriptPanel() {
  const [meetingId, setMeetingId] = useState("test-1");
  const [activeId, setActiveId] = useState<string | null>(null);

  const handleConnect = () => {
    if (meetingId.trim()) setActiveId(meetingId.trim());
  };

  const startMock = async () => {
    if (!meetingId.trim()) return;
    await fetch(`http://localhost:8000/api/dev/start-mock/${meetingId.trim()}?nrc=TEST-001`, {
      method: "POST",
    });
  };

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 24 }}>
      <h1 style={{ marginBottom: 16, fontSize: 28, color: "#0f172a" }}>Dashboard de Monitoreo</h1>

      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        <input
          value={meetingId}
          onChange={(e) => setMeetingId(e.target.value)}
          placeholder="Meeting ID"
          style={{ flex: 1, padding: 8, fontSize: 14 }}
        />
        <button onClick={handleConnect} style={{ padding: "8px 16px" }}>
          Conectar WS
        </button>
        <button
          onClick={startMock}
          className="primary"
          style={{ padding: "8px 16px", cursor: "pointer" }}
        >
          ▶ Iniciar mock
        </button>
      </div>

      {activeId && <MeetingStream key={activeId} meetingId={activeId} />}
    </div>
  );
}
