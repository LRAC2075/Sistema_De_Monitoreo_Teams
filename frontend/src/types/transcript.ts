// frontend/src/types/transcript.ts
export interface TranscriptSegment {
  meeting_id: string;
  segment_id: string;
  speaker_id: string;
  speaker_name: string;
  text: string;
  audio_capture_time: string;
  received_at: string;
  language: string;
}

export interface DeadTimeEvent {
  meeting_id: string;
  start: string;
  end: string;
  duration_seconds: number;
  threshold_seconds: number;
}

export type StreamEvent =
  | { type: "segment"; data: TranscriptSegment }
  | { type: "dead_time"; data: DeadTimeEvent };
