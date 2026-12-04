// frontend/src/types/meeting.ts
export type MeetingStatus = "scheduled" | "active" | "finished" | "cancelled";

export interface MeetingSummary {
  id: string;
  workiq_meeting_id: string | null;
  nrc: string;
  teacher_name: string;
  course_name: string | null;
  status: MeetingStatus;
  scheduled_start: string;
  scheduled_end: string;
  segment_count: number;
  dead_time_count: number;
  total_silence_seconds: number;
  last_segment_at: string | null;
  last_speaker: string | null;
  last_text: string | null;
  seconds_since_last_segment: number | null;
  is_silent_now: boolean;
  is_expired: boolean;
}

/** Delta acumulado de eventos WS recibidos desde que se abrió la conexión. */
export interface MeetingLiveDelta {
  meeting_id: string;
  segmentCount: number;
  deadTimeCount: number;
  totalSilenceSeconds: number;
  lastSegmentAt: string | null;
  lastSpeaker: string | null;
  lastText: string | null;
}
