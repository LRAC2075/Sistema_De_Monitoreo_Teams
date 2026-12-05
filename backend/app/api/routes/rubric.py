# backend/app/api/routes/rubric.py
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.evaluation import (
    Evaluation,
    EvaluationLevel,
    EvaluationScore,
    FinalLevel,
)
from app.models.rubric import RubricCriterion, RubricTemplate
from app.models.user import User
from app.security.deps import require_evaluator, require_user

router = APIRouter(
    prefix="/api",
    tags=["rubric"],
    dependencies=[Depends(require_user)],   # ← todos requieren auth
)


# --- Schemas ---

class CriterionOut(BaseModel):
    id: uuid.UUID
    order: int
    description: str
    max_points: float

    class Config:
        from_attributes = True


class TemplateOut(BaseModel):
    id: uuid.UUID
    name: str
    version: str
    max_score: float
    criteria: list[CriterionOut]

    class Config:
        from_attributes = True


class ScoreOut(BaseModel):
    criterion_id: uuid.UUID
    level: EvaluationLevel
    points: float
    comment: str | None


class EvaluationOut(BaseModel):
    id: uuid.UUID
    meeting_id: uuid.UUID
    template_id: uuid.UUID
    evaluator_name: str
    evaluator_id: str | None
    positives: str | None
    improvements: str | None
    observations: str | None
    final_score: float
    final_level: FinalLevel
    created_at: datetime
    updated_at: datetime
    scores: list[ScoreOut]

    class Config:
        from_attributes = True


class ScoreIn(BaseModel):
    criterion_id: uuid.UUID
    level: EvaluationLevel
    comment: str | None = None


class EvaluationIn(BaseModel):
    evaluator_name: str | None = None
    evaluator_id: str | None = None
    positives: str | None = None
    improvements: str | None = None
    observations: str | None = None
    scores: list[ScoreIn]


# --- Helpers ---

LEVEL_POINTS = {
    EvaluationLevel.DESTACA: None,       # se usa max_points
    EvaluationLevel.SATISFACTORIO: 3.0,
    EvaluationLevel.EN_PROCESO: 1.0,
    EvaluationLevel.NO_LOGRADO: 0.0,
}


def compute_points(level: EvaluationLevel, max_points: float) -> float:
    if level == EvaluationLevel.DESTACA:
        return max_points
    return LEVEL_POINTS[level]


def compute_final_level(score: float, max_score: float) -> FinalLevel:
    pct = (score / max_score) * 100 if max_score > 0 else 0
    if pct >= 96:
        return FinalLevel.EXCELENTE
    if pct >= 85:
        return FinalLevel.BUENO
    if pct >= 74:
        return FinalLevel.ACEPTABLE
    if pct >= 63:
        return FinalLevel.INSUFICIENTE
    return FinalLevel.DEFICIENTE


# --- Endpoints ---

@router.get("/rubric/templates/active", response_model=TemplateOut)
async def active_template(db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(RubricTemplate)
        .where(RubricTemplate.is_active == True)
        .order_by(RubricTemplate.created_at.desc())
    )
    template = result.scalar_one_or_none()
    if not template:
        raise HTTPException(status_code=404, detail="No active rubric template")
    return template


@router.put("/meetings/{meeting_id}/evaluation", response_model=EvaluationOut)
async def upsert_evaluation(
    meeting_id: uuid.UUID,
    payload: EvaluationIn,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(require_evaluator),
):
    """Crea o actualiza la evaluación de una reunión (idempotente)."""
    # 1. Template activo
    tpl_result = await db.execute(
        select(RubricTemplate)
        .where(RubricTemplate.is_active == True)
        .order_by(RubricTemplate.created_at.desc())
    )
    template = tpl_result.scalar_one_or_none()
    if not template:
        raise HTTPException(status_code=400, detail="No active rubric template")

    # 2. Mapa de criterios para validar y calcular puntos
    crit_result = await db.execute(
        select(RubricCriterion).where(RubricCriterion.template_id == template.id)
    )
    criteria_map = {c.id: c for c in crit_result.scalars()}

    # 3. Validar que vengan TODOS los criterios
    provided_ids = {s.criterion_id for s in payload.scores}
    if provided_ids != set(criteria_map.keys()):
        missing = set(criteria_map.keys()) - provided_ids
        extra = provided_ids - set(criteria_map.keys())
        raise HTTPException(
            status_code=422,
            detail=f"Scores mismatch. Missing: {len(missing)}, Extra: {len(extra)}",
        )

    # 4. Calcular puntos y total
    total = 0.0
    score_rows: list[EvaluationScore] = []
    for s in payload.scores:
        crit = criteria_map[s.criterion_id]
        pts = compute_points(s.level, crit.max_points)
        total += pts
        score_rows.append(
            EvaluationScore(
                criterion_id=s.criterion_id,
                level=s.level,
                points=pts,
                comment=s.comment,
            )
        )

    final_level = compute_final_level(total, template.max_score)
    evaluator_name = payload.evaluator_name or getattr(user, "full_name", None) or getattr(user, "email", "Evaluador")

    # 5. ¿Existe ya una evaluación? Actualizar o crear
    existing_result = await db.execute(
        select(Evaluation).where(Evaluation.meeting_id == meeting_id)
    )
    evaluation = existing_result.scalar_one_or_none()

    if evaluation is None:
        evaluation = Evaluation(
            meeting_id=meeting_id,
            template_id=template.id,
            evaluator_name=evaluator_name,
            evaluator_id=payload.evaluator_id or str(getattr(user, "id", "")),
            positives=payload.positives,
            improvements=payload.improvements,
            observations=payload.observations,
            final_score=total,
            final_level=final_level,
            scores=score_rows,
        )
        db.add(evaluation)
    else:
        evaluation.evaluator_name = evaluator_name
        evaluation.evaluator_id = payload.evaluator_id or evaluation.evaluator_id
        evaluation.positives = payload.positives
        evaluation.improvements = payload.improvements
        evaluation.observations = payload.observations
        evaluation.final_score = total
        evaluation.final_level = final_level
        # Reemplazar scores
        for old in list(evaluation.scores):
            await db.delete(old)
        evaluation.scores = score_rows

    await db.commit()
    await db.refresh(evaluation)
    return evaluation

@router.get("/meetings/{meeting_id}/evaluation", response_model=EvaluationOut)
async def get_evaluation(
    meeting_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(require_evaluator),
):
    result = await db.execute(
        select(Evaluation).where(Evaluation.meeting_id == meeting_id)
    )
    evaluation = result.scalar_one_or_none()
    if not evaluation:
        raise HTTPException(status_code=404, detail="Evaluation not found")
    return evaluation
