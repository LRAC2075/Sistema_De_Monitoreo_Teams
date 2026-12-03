// frontend/src/hooks/useAggregatedStream.ts
import { useEffect, useState } from "react";
import type { MeetingLiveDelta } from "../types/meeting";

type WireEvent =
  | { type: "segment"; meeting_id: string; data: { audio_capture_time: string; speaker_name: string; text: string } }
  | { type: "dead_time"; meeting_id: string; data: { duration_seconds: number } };

export function useAggregatedStream() {
  const [states, setStates] = useState<Map<string, MeetingLiveDelta>>(new Map());
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const ws = new WebSocket("ws://localhost:8000/ws/events/all");
    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onerror = () => setConnected(false);
    ws.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data) as WireEvent;
        const id = event.meeting_id;
        setStates((prev) => {
          const next = new Map(prev);
          const cur: MeetingLiveDelta =
            next.get(id) ?? {
              meeting_id: id,
              segmentCount: 0,
              deadTimeCount: 0,
              totalSilenceSeconds: 0,
              lastSegmentAt: null,
              lastSpeaker: null,
              lastText: null,
            };
          if (event.type === "segment") {
            next.set(id, {
              ...cur,
              segmentCount: cur.segmentCount + 1,
              lastSegmentAt: event.data.audio_capture_time,
              lastSpeaker: event.data.speaker_name,
              lastText: event.data.text,
            });
          } else if (event.type === "dead_time") {
            next.set(id, {
              ...cur,
              deadTimeCount: cur.deadTimeCount + 1,
              totalSilenceSeconds: cur.totalSilenceSeconds + event.data.duration_seconds,
            });
          }
          return next;
        });
      } catch {
        // ignorar mensajes malformados
      }
    };
    return () => ws.close();
  }, []);

  return { states, connected };
}
