// frontend/src/hooks/useTranscriptStream.ts
import { useEffect, useState } from "react";
import type { StreamEvent } from "../types/transcript";

type ConnectionState = "connecting" | "connected" | "disconnected";

export function useTranscriptStream(meetingId: string) {
  const [events, setEvents] = useState<StreamEvent[]>([]);
  const [state, setState] = useState<ConnectionState>("connecting");

  useEffect(() => {
    const ws = new WebSocket(`ws://localhost:8000/ws/meetings/${meetingId}`);

    ws.onopen = () => setState("connected");
    ws.onclose = () => setState("disconnected");
    ws.onerror = () => setState("disconnected");
    ws.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data) as StreamEvent;
        setEvents((prev) => [...prev, event]);
      } catch {
        console.warn("Invalid WS message", e.data);
      }
    };

    return () => {
      ws.close();
    };
  }, [meetingId]);

  return { events, state };
}
