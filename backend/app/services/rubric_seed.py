# backend/app/services/rubric_seed.py
import logging

from sqlalchemy import select

from app.db.session import AsyncSessionLocal
from app.models.rubric import RubricCriterion, RubricTemplate

logger = logging.getLogger(__name__)

# Ítems del PDF. Los marcados con (5) son los "pesados".
CRITERIA = [
    ("Gestiona el ambiente psicológico de aprendizaje: saluda, estableciendo un diálogo con los estudiantes y genera un clima de confianza y respeto.", 4),
    ("Plan de sesión: El instructor elabora planes de sesión estructurados, alineados los objetivos de aprendizaje con las tareas y evaluaciones de acuerdo a los contenidos curriculares vigente.", 5),
    ("Realiza la recuperación de saberes previos (sesión anterior) y autoestudio a través de preguntas, prueba de entrada, diálogo de los estudiantes, relacionadas al tema calificándolas en un registro auxiliar.", 4),
    ("Plantea el objetivo de la sesión conteniendo 3 componentes (Comportamiento, condición y criterio), lo presenta y explica. El objetivo debe estar alineado a las operaciones y contenidos temáticos a desarrollar.", 4),
    ("Elabora ATS con la participación de los estudiantes y conserva los registros correspondientes, utilizando estrategias para garantizar un ambiente de aprendizaje seguro y saludable, promoviendo la cultura de prevención de riesgos y aplicando normativas de seguridad, verificando el cumplimiento de protocolos de emergencia.", 5),
    ("Aplica técnicas o estrategias para mantener el interés y motivación de los estudiantes, hace uso de herramientas y material de aprendizaje y/o herramientas digitales.", 4),
    ("Desarrolla actividad colaborativa como estrategia de enseñanza aprendizaje durante la sesión, así mismo, permite verificar, extraer y reforzar saberes adquiridos y conclusiones finales, haciendo uso del pensamiento crítico y creativo.", 4),
    ("Aplica adecuadamente diversos medios, materiales y recursos didácticos para presentar la clase (diapositiva, pizarra, videos, diagramas, software y otras herramientas digitales).", 4),
    ("Presenta ejemplos, casos prácticos, ejercicios de aplicación, tareas y operaciones que promuevan la comprensión de la sesión, recreando situaciones reales para lograr el aprendizaje esperado relacionado al tema.", 4),
    ("Aplica la retroalimentación al inicio, durante el desarrollo y al cierre del proceso de enseñanza-aprendizaje.", 4),
    ("El instructor realiza una explicación clara del tema, usando vocabulario técnico y ejecutando la demostración y verificando que el estudiante lo replique orientando el proceso a desarrollar.", 5),
    ("Mantiene una adecuada conducción de estudiantes y muestra cordialidad en el trato hacia ellos, generando un clima de confianza y respeto en la sesión.", 4),
    ("Promueve el autoestudio y plantea el tema de la próxima sesión, mencionando fuentes bibliográficas.", 4),
    ("Realiza una evaluación formativa a través de la participación, debate y diálogo a través de actividades que promuevan el pensamiento crítico y creativo, durante toda la sesión, calificándolas en un registro auxiliar.", 5),
    ("Calendariza, revisa, califica, retroalimenta y publica las Tareas y/o cuaderno de Informes Semanal programados dentro de los plazos establecidos (aplicable de acuerdo al semestre).", 4),
    ("Registra asistencia de los estudiantes al inicio de la sesión en la plataforma BB y en cualquier otro momento de la sesión, manteniendo actualizado este registro.", 4),
    ("El instructor cumple puntualmente con el horario establecido para el desarrollo de la clase síncrona, respetando la programación oficial y garantizando el tiempo efectivo de formación.", 4),
    ("El instructor utiliza y promueve activamente el uso de la indumentaria adecuada de taller o laboratorio, incluyendo los Equipos de Protección Personal (EPP), conforme a las normas de seguridad y salud en el trabajo, y en función de las actividades prácticas que se desarrollan.", 4),
]


async def seed_rubric_template() -> None:
    """Crea el template activo si no existe (idempotente)."""
    async with AsyncSessionLocal() as session:
        result = await session.execute(
            select(RubricTemplate).where(
                RubricTemplate.name == "Rúbrica de Observación de Sesión",
                RubricTemplate.version == "v1",
            )
        )
        if result.scalar_one_or_none() is not None:
            return

        template = RubricTemplate(
            name="Rúbrica de Observación de Sesión",
            version="v1",
            description="Rúbrica oficial de evaluación de sesiones SENATI",
            max_score=sum(p for _, p in CRITERIA),
            is_active=True,
        )
        session.add(template)
        await session.flush()

        for idx, (desc, pts) in enumerate(CRITERIA, start=1):
            session.add(
                RubricCriterion(
                    template_id=template.id,
                    order=idx,
                    description=desc,
                    max_points=float(pts),
                )
            )

        await session.commit()
        logger.info("Rubric template seeded (v1, %d criteria, max %.0f)", len(CRITERIA), template.max_score)
