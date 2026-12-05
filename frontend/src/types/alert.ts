// frontend/src/types/alert.ts
export interface AlertData {
  id: string;
  meeting_id: string;
  nrc: string;
  teacher_name: string;
  silence_started_at: string;
  duration_seconds: number;
  threshold_seconds: number;
  created_at: string;
}

export interface AlertRecord extends AlertData {
  acknowledged: boolean;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
}
