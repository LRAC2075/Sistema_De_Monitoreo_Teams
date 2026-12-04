// frontend/src/context/EventsStreamContext.ts
import { createContext } from "react";
import type { MeetingLiveDelta } from "../types/meeting";

export type WireEvent =
  | {
      type: "segment";
      meeting_id: string;
      data: {
        segment_id: string;
        speaker_name: string;
        text: string;
        audio_capture_time: string;
      };
    }
  | {
      type: "dead_time";
      meeting_id: string;
      data: {
        start: string;
        end: string;
        duration_seconds: number;
        threshold_seconds: number;
      };
    };

export interface RecentEvent {
  key: string;
  type: "segment" | "dead_time";
  meeting_id: string;
  at: string;
  speaker?: string;
  text?: string;
  duration?: number;
}

export interface EventsStreamValue {
  connected: boolean;
  deltas: Map<string, MeetingLiveDelta>;
  recentEvents: RecentEvent[];
  subscribe: (meetingId: string, cb: (e: WireEvent) => void) => () => void;
}

export const EventsStreamContext = createContext<EventsStreamValue | null>(null);
