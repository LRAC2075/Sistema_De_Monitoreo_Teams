// frontend/src/hooks/useMeetingDetail.ts
import { useEffect, useMemo, useState } from "react";
import type { DeadTimeView, SegmentView, TimelineItem } from "../types/history";

const API = "http://localhost:8000";

interface HistoryResponse {
  segments: Array<{
    id: string;
    external_segment_id: string | null;
    speaker_name: string;
    text: string;
    audio_capture_time: string;
  }>;
  dead_times: Array<{
    id: string;
    start: string;
    end: string;
    duration_seconds: number;
    threshold_seconds: number;
  }>;
}

interface Params {
  meetingUuid: string;       // para el REST
  externalMeetingId: string; // para el WebSocket
}

export function useMeetingDetail({ meetingUuid, externalMeetingId }: Params) {
  const [segments, setSegments] = useState<SegmentView[]>([]);
  const [deadTimes, setDeadTimes] = useState<DeadTimeView[]>([]);
  const [loadedMeetingUuid, setLoadedMeetingUuid] = useState<string | null>(null);
  const [live, setLive] = useState(false);

  const loading = Boolean(meetingUuid) && loadedMeetingUuid !== meetingUuid;

  // 1. Cargar histórico REST usando el UUID
  useEffect(() => {
    if (!meetingUuid) return;

    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`${API}/api/meetings/${meetingUuid}/history`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as HistoryResponse;
        if (cancelled) return;
        setSegments(
          data.segments.map((s) => ({
            key: s.external_segment_id ?? s.id,
            speaker_name: s.speaker_name,
            text: s.text,
            audio_capture_time: s.audio_capture_time,
          })),
        );
        setDeadTimes(
          data.dead_times.map((d) => ({
            key: `${d.start}|${d.duration_seconds}`,
            start: d.start,
            end: d.end,
            duration_seconds: d.duration_seconds,
            threshold_seconds: d.threshold_seconds,
          })),
        );
      } catch (e) {
        console.error("History fetch failed", e);
      } finally {
        if (!cancelled) {
          setLoadedMeetingUuid(meetingUuid);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [meetingUuid]);

  // 2. Suscribirse al WS filtrando por externalMeetingId
  useEffect(() => {
    if (!externalMeetingId) return;

    const ws = new WebSocket("ws://localhost:8000/ws/events/all");
    ws.onopen = () => setLive(true);
    ws.onclose = () => setLive(false);
    ws.onerror = () => setLive(false);
    ws.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data);
        if (event.meeting_id !== externalMeetingId) return;

        if (event.type === "segment") {
          const key = event.data.segment_id;
          setSegments((prev) => {
            if (prev.some((s) => s.key === key)) return prev;
            return [
              ...prev,
              {
                key,
                speaker_name: event.data.speaker_name,
                text: event.data.text,
                audio_capture_time: event.data.audio_capture_time,
              },
            ];
          });
        } else if (event.type === "dead_time") {
          const key = `${event.data.start}|${event.data.duration_seconds}`;
          setDeadTimes((prev) => {
            if (prev.some((d) => d.key === key)) return prev;
            return [
              ...prev,
              {
                key,
                start: event.data.start,
                end: event.data.end,
                duration_seconds: event.data.duration_seconds,
                threshold_seconds: event.data.threshold_seconds,
              },
            ];
          });
        }
      } catch {
        // ignorar
      }
    };
    return () => ws.close();
  }, [externalMeetingId]);

  const timeline = useMemo<TimelineItem[]>(() => {
    const items: TimelineItem[] = [
      ...segments.map((s) => ({ kind: "segment" as const, at: s.audio_capture_time, data: s })),
      ...deadTimes.map((d) => ({ kind: "dead_time" as const, at: d.start, data: d })),
    ];
    items.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
    return items;
  }, [segments, deadTimes]);

  return { segments, deadTimes, timeline, loading, live };
}
