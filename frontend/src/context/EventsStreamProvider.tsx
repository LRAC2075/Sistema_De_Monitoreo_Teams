// frontend/src/context/EventsStreamProvider.tsx
import { useCallback, useEffect, useRef, useState } from "react";
import type { MeetingLiveDelta } from "../types/meeting";
import {
  EventsStreamContext,
  type RecentEvent,
  type WireEvent,
} from "./EventsStreamContext";

const WS_URL = "ws://localhost:8000/ws/events/all";

type Subscriber = (e: WireEvent) => void;

export function EventsStreamProvider({ children }: { children: React.ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [deltas, setDeltas] = useState<Map<string, MeetingLiveDelta>>(new Map());
  const [recentEvents, setRecentEvents] = useState<RecentEvent[]>([]);
  const subscribersRef = useRef<Map<string, Set<Subscriber>>>(new Map());

  const subscribe = useCallback((meetingId: string, cb: Subscriber) => {
    let set = subscribersRef.current.get(meetingId);
    if (!set) {
      set = new Set();
      subscribersRef.current.set(meetingId, set);
    }
    set.add(cb);
    return () => {
      const s = subscribersRef.current.get(meetingId);
      if (!s) return;
      s.delete(cb);
      if (s.size === 0) subscribersRef.current.delete(meetingId);
    };
  }, []);

  useEffect(() => {
    const token = sessionStorage.getItem("smt_token") ?? "";
    const ws = new WebSocket(`${WS_URL}?token=${encodeURIComponent(token)}`);

    ws.onopen = () => setConnected(true);
    ws.onclose = () => setConnected(false);
    ws.onerror = () => setConnected(false);

    ws.onmessage = (e) => {
      let event: WireEvent;
      try {
        event = JSON.parse(e.data) as WireEvent;
      } catch {
        return;
      }

      setDeltas((prev) => {
        const next = new Map(prev);
        const cur: MeetingLiveDelta =
          next.get(event.meeting_id) ?? {
            meeting_id: event.meeting_id,
            segmentCount: 0,
            deadTimeCount: 0,
            totalSilenceSeconds: 0,
            lastSegmentAt: null,
            lastSpeaker: null,
            lastText: null,
          };
        if (event.type === "segment") {
          next.set(event.meeting_id, {
            ...cur,
            segmentCount: cur.segmentCount + 1,
            lastSegmentAt: event.data.audio_capture_time,
            lastSpeaker: event.data.speaker_name,
            lastText: event.data.text,
          });
        } else {
          next.set(event.meeting_id, {
            ...cur,
            deadTimeCount: cur.deadTimeCount + 1,
            totalSilenceSeconds: cur.totalSilenceSeconds + event.data.duration_seconds,
          });
        }
        return next;
      });

      setRecentEvents((prev) => {
        const newEvent: RecentEvent =
          event.type === "segment"
            ? {
                key: event.data.segment_id,
                type: "segment",
                meeting_id: event.meeting_id,
                at: event.data.audio_capture_time,
                speaker: event.data.speaker_name,
                text: event.data.text,
              }
            : {
                key: `${event.data.start}|${event.meeting_id}`,
                type: "dead_time",
                meeting_id: event.meeting_id,
                at: event.data.start,
                duration: event.data.duration_seconds,
              };
        return [newEvent, ...prev].slice(0, 10);
      });

      const subs = subscribersRef.current.get(event.meeting_id);
      if (subs) for (const cb of subs) cb(event);
    };

    return () => ws.close();
  }, []);

  return (
    <EventsStreamContext.Provider value={{ connected, deltas, recentEvents, subscribe }}>
      {children}
    </EventsStreamContext.Provider>
  );
}
