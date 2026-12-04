// frontend/src/types/rubric.ts
export type EvaluationLevel = "destaca" | "satisfactorio" | "en_proceso" | "no_logrado";
export type FinalLevel = "excelente" | "bueno" | "aceptable" | "insuficiente" | "deficiente";

export interface RubricCriterion {
  id: string;
  order: number;
  description: string;
  max_points: number;
}

export interface RubricTemplate {
  id: string;
  name: string;
  version: string;
  max_score: number;
  criteria: RubricCriterion[];
}

export interface ScoreEntry {
  criterion_id: string;
  level: EvaluationLevel;
  points: number;
  comment: string | null;
}

export interface Evaluation {
  id: string;
  meeting_id: string;
  template_id: string;
  evaluator_name: string;
  evaluator_id: string | null;
  positives: string | null;
  improvements: string | null;
  observations: string | null;
  final_score: number;
  final_level: FinalLevel;
  created_at: string;
  updated_at: string;
  scores: ScoreEntry[];
}

export const LEVEL_LABELS: Record<EvaluationLevel, string> = {
  destaca: "Destaca",
  satisfactorio: "Satisfactorio",
  en_proceso: "En proceso",
  no_logrado: "No logrado",
};

export const LEVEL_COLORS: Record<EvaluationLevel, string> = {
  destaca: "#10b981",
  satisfactorio: "#3b82f6",
  en_proceso: "#f59e0b",
  no_logrado: "#ef4444",
};
