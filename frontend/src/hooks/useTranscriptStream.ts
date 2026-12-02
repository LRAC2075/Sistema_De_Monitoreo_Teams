// frontend/src/hooks/useTranscriptStream.ts
import { useEffect, useState } from "react";

export interface TranscriptSegment {
  meeting_id: string;
  segment_id: string;
  speaker_name: string;
  text: string;
  audio_capture_time: string;
}

export function useTranscriptStream(meetingId: string) {
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const ws = new WebSocket(`ws://localhost:8000/ws/meetings/${meetingId}`);

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onmessage = (event) => {
      const segment: TranscriptSegment = JSON.parse(event.data);
      setSegments((prev) => [...prev, segment]);
    };

    return () => ws.close();
  }, [meetingId]);

  return { segments, connected };
}
