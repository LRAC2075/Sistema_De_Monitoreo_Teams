// frontend/src/types/history.ts
export interface SegmentView {
  key: string;              // id (DB) o segment_id (WS) para deduplicar
  speaker_name: string;
  text: string;
  audio_capture_time: string;
}

export interface DeadTimeView {
  key: string;              // start|duration para deduplicar
  start: string;
  end: string;
  duration_seconds: number;
  threshold_seconds: number;
}

export type TimelineItem =
  | { kind: "segment"; at: string; data: SegmentView }
  | { kind: "dead_time"; at: string; data: DeadTimeView };
