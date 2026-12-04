// frontend/src/components/RubricTab.tsx
import { useMemo, useState } from "react";
import { useEvaluation } from "../hooks/useEvaluation";
import {
  LEVEL_COLORS,
  LEVEL_LABELS,
  type EvaluationLevel,
} from "../types/rubric";

const LEVELS: EvaluationLevel[] = ["destaca", "satisfactorio", "en_proceso", "no_logrado"];

interface Props {
  meetingUuid: string;
}

interface Draft {
  evaluatorName: string;
  positives: string;
  improvements: string;
  observations: string;
  scores: Record<string, EvaluationLevel>;
}

export function RubricTab({ meetingUuid }: Props) {
  const { template, evaluation, loading, saving, error, save } = useEvaluation(meetingUuid);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);

  // Valores derivados: si hay draft (edición en curso), úsalo;
  // si no, deriva de la evaluación del backend (o vacío si no existe).
  const value: Draft = useMemo(() => {
    if (draft) return draft;
    if (evaluation) {
      const scores: Record<string, EvaluationLevel> = {};
      evaluation.scores.forEach((s) => {
        scores[s.criterion_id] = s.level;
      });
      return {
        evaluatorName: evaluation.evaluator_name,
        positives: evaluation.positives ?? "",
        improvements: evaluation.improvements ?? "",
        observations: evaluation.observations ?? "",
        scores,
      };
    }
    return {
      evaluatorName: "",
      positives: "",
      improvements: "",
      observations: "",
      scores: {},
    };
  }, [draft, evaluation]);

  const setField = <K extends keyof Omit<Draft, "scores">>(field: K, v: string) => {
    setDraft({ ...value, [field]: v });
  };

  const setScore = (criterionId: string, level: EvaluationLevel) => {
    setDraft({ ...value, scores: { ...value.scores, [criterionId]: level } });
  };

  const computedPreview = useMemo(() => {
    if (!template) return { total: 0, level: "—" };
    let total = 0;
    for (const c of template.criteria) {
      const lvl = value.scores[c.id];
      if (!lvl) continue;
      total += lvl === "destaca" ? c.max_points : lvl === "satisfactorio" ? 3 : lvl === "en_proceso" ? 1 : 0;
    }
    const pct = (total / template.max_score) * 100;
    const level =
      pct >= 96 ? "excelente" : pct >= 85 ? "bueno" : pct >= 74 ? "aceptable" : pct >= 63 ? "insuficiente" : "deficiente";
    return { total, level };
  }, [template, value.scores]);

  const handleSave = async () => {
    if (!template) return;
    const missing = template.criteria.filter((c) => !value.scores[c.id]);
    if (missing.length > 0) {
      alert(`Faltan ${missing.length} criterios por evaluar`);
      return;
    }
    try {
      await save({
        evaluator_name: value.evaluatorName || "Evaluador anónimo",
        positives: value.positives || null,
        improvements: value.improvements || null,
        observations: value.observations || null,
        scores: template.criteria.map((c) => ({
          criterion_id: c.id,
          level: value.scores[c.id],
          comment: null,
        })),
      });
      setDraft(null);      // Limpia el draft: el formulario vuelve a leer de `evaluation`
      setEditing(false);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCancel = () => {
    setDraft(null);
    setEditing(false);
  };

  if (loading) return <div className="timeline-empty">Cargando rúbrica...</div>;
  if (error) return <div className="timeline-empty" style={{ color: "#b91c1c" }}>Error: {error}</div>;
  if (!template) return <div className="timeline-empty">No hay rúbrica activa</div>;

  const isReadOnly = evaluation !== null && !editing;

  return (
    <div className="rubric-container">
      <div className="rubric-header">
        <div>
          <div className="rubric-title">
            {template.name} <span className="rubric-version">{template.version}</span>
          </div>
          <div className="rubric-subtitle">Evaluador: {value.evaluatorName || "—"}</div>
        </div>
        <div className="rubric-score-badge">
          <div className="rubric-score-value">
            {computedPreview.total.toFixed(1)}<span>/{template.max_score}</span>
          </div>
          <div className={`rubric-score-level level-${computedPreview.level}`}>
            {computedPreview.level.toUpperCase()}
          </div>
        </div>
      </div>

      {isReadOnly && (
        <button className="rubric-edit-btn" onClick={() => setEditing(true)}>
          ✎ Editar evaluación
        </button>
      )}

      {/* Nombre del evaluador (solo editable) */}
      {!isReadOnly && (
        <div className="rubric-qualitative" style={{ marginBottom: 8 }}>
          <label>
            Nombre del evaluador
            <input
              type="text"
              value={value.evaluatorName}
              onChange={(e) => setField("evaluatorName", e.target.value)}
              placeholder="Ej. Víctor Hugo Soto Díaz"
            />
          </label>
        </div>
      )}

      <div className="rubric-criteria">
        {template.criteria.map((c) => (
          <div key={c.id} className="rubric-criterion">
            <div className="rubric-criterion-header">
              <span className="rubric-criterion-order">{c.order}</span>
              <span className="rubric-criterion-desc">{c.description}</span>
              <span className="rubric-criterion-points">{c.max_points} pts</span>
            </div>
            <div className="rubric-levels">
              {LEVELS.map((lvl) => {
                const selected = value.scores[c.id] === lvl;
                return (
                  <button
                    key={lvl}
                    disabled={isReadOnly}
                    className={`rubric-level-btn ${selected ? "selected" : ""}`}
                    style={selected ? { background: LEVEL_COLORS[lvl], borderColor: LEVEL_COLORS[lvl] } : undefined}
                    onClick={() => setScore(c.id, lvl)}
                  >
                    {LEVEL_LABELS[lvl]}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="rubric-qualitative">
        <label>
          Aspectos positivos
          <textarea
            value={value.positives}
            onChange={(e) => setField("positives", e.target.value)}
            disabled={isReadOnly}
            rows={3}
          />
        </label>
        <label>
          Oportunidades de mejora
          <textarea
            value={value.improvements}
            onChange={(e) => setField("improvements", e.target.value)}
            disabled={isReadOnly}
            rows={3}
          />
        </label>
        <label>
          Observaciones e incidentes
          <textarea
            value={value.observations}
            onChange={(e) => setField("observations", e.target.value)}
            disabled={isReadOnly}
            rows={3}
          />
        </label>
      </div>

      {!isReadOnly && (
        <div className="rubric-actions">
          <button className="primary" onClick={handleSave} disabled={saving}>
            {saving ? "Guardando..." : evaluation ? "Actualizar evaluación" : "Guardar evaluación"}
          </button>
          {evaluation && (
            <button onClick={handleCancel}>Cancelar</button>
          )}
        </div>
      )}
    </div>
  );
}
