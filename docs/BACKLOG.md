# Backlog — Sistema de Monitoreo de Reuniones Teams

Guía viva de lo planificado. Cada bloque es un hito cerrable. Los checkboxes
se marcan al hacer commit del hito completo.

Última actualización: 2026-12-04

---

## ✅ Completado

### Fase 0 — Entorno base
- [x] Podman + podman-compose con driver vfs
- [x] Backend FastAPI + Redis + PostgreSQL
- [x] Frontend Vite + React + TypeScript (pnpm)
- [x] CORS, healthcheck, redes internas

### Fase 1 — Pipeline en tiempo real
- [x] Modelos Pydantic (`TranscriptSegment`, `DeadTimeEvent`)
- [x] `SilenceDetector` con 6 tests unitarios
- [x] Generador mock de transcripciones
- [x] Orquestador: Redis Pub/Sub → detector → WebSocket
- [x] WebSocket por reunión `/ws/meetings/{id}`
- [x] Dashboard de una reunión (histórico de primera iteración)

### Fase 2 — Persistencia y multi-reunión
- [x] SQLAlchemy async + Alembic + PostgreSQL
- [x] Modelos ORM: `Meeting`, `TranscriptSegmentDB`, `DeadTimeEventDB`
- [x] Seed idempotente de reuniones
- [x] Orquestador persiste segmentos y silencios (best-effort)
- [x] Endpoints REST: `/api/meetings`, `/summary`, `/{id}/segments`, `/{id}/dead-times`, `/{id}/history`
- [x] WebSocket multiplexado `/ws/events/all`
- [x] Grid de tarjetas multi-reunión
- [x] Panel de detalle con timeline cronológico
- [x] WebSocket único compartido vía Context (evita duplicados)
- [x] Estado "EXPIRADA" para sesiones fuera de ventana
- [x] Filtro de sesión (ventana programada) en el timeline

### Fase 3 — Rúbrica de evaluación
- [x] Modelos: `RubricTemplate`, `RubricCriterion`, `Evaluation`, `EvaluationScore`
- [x] Seed del template v1 (18 criterios, 76 pts: 14×4 + 4×5)
- [x] Endpoints: `GET /api/rubric/templates/active`, `GET/PUT /api/meetings/{id}/evaluation`
- [x] Cálculo de score y nivel final (excelente/bueno/aceptable/insuficiente/deficiente)
- [x] Pestaña "Rúbrica" en el panel con formulario interactivo y preview en vivo

### Fase 4 — Autenticación y autorización
**Objetivo**: proteger todos los endpoints y WebSockets con JWT. Preparar la
transición a Entra ID sin rehacer el frontend.

- [x] Modelo `User` (id, email, hashed_password, role, is_active, created_at)
- [x] Migración Alembic
- [x] `app/security/jwt.py` (crear/validar tokens, HS256 con `SECRET_KEY`)
- [x] `app/security/deps.py` (`require_user`, `require_role`)
- [x] `app/api/routes/auth.py`:
  - [x] `POST /api/auth/login` (email + password → JWT)
  - [x] `GET /api/auth/me` (usuario actual)
  - [x] `POST /api/auth/register` (solo admin)
- [x] Seed de admin inicial (`admin@senati.local` / password temporal)
- [x] Proteger endpoints REST con `Depends(require_user)`
- [x] Proteger WebSockets: validar `?token=` antes del `accept()`
- [x] Roles: `admin`, `monitor`, `evaluador`
  - `admin`: gestiona usuarios + todo
  - `monitor`: lectura de todo
  - `evaluador`: lectura + crear/editar evaluaciones
- [x] Frontend:
  - [x] Página `/login`
  - [x] `AuthContext` (token en `sessionStorage`, user, login/logout)
  - [x] `<ProtectedRoute>` que redirige a `/login`
  - [x] Header con nombre de usuario y "Cerrar sesión"
  - [x] `Authorization: Bearer` en todos los fetch
  - [x] `?token=` en URLs de WebSocket

**Criterio de cierre**: acceder a `http://localhost:5173` sin sesión redirige a
`/login`; tras login, todo funciona como antes; sin token, los endpoints
devuelven 401.

### Fase 5 — Dashboard ejecutivo
Vista de resumen que se muestra al inicio, antes del grid de reuniones.

- [x] Endpoint `GET /api/dashboard/overview`:
  - [x] Reuniones activas ahora, finalizadas hoy, programadas
  - [x] Top 5 docentes por tiempo de silencio acumulado hoy
  - [x] Promedio de score de rúbricas por docente (últimos 30 días)
  - [x] Alertas: clases con silencio > umbral crítico (ej. 2 min)
- [x] Endpoint `GET /api/dashboard/timeseries?date=YYYY-MM-DD`:
  - [x] Silencios por hora del día (para gráfico de barras)
- [x] Frontend:
  - [x] Componente `<DashboardOverview>` con tarjetas KPI
  - [x] Gráfico de barras (usar `recharts` o SVG puro)
  - [x] Tabla de ranking de docentes
  - [x] Navegación entre Dashboard ↔ Grid

---

## 🚧 En curso

### Fase 6 — CRUD de reuniones + carga CSV
- [ ] Endpoints `POST/PUT/DELETE /api/meetings` (rol admin)
- [ ] Endpoint `POST /api/meetings/import` (CSV con columnas: NRC, docente, curso, inicio, fin)
- [ ] Frontend: modal "Nueva reunión" y "Importar CSV"
- [ ] Validación: solapamiento de horarios por docente

---

## 🗺️ Planificado

### Fase 7 — Alertas en vivo
- [ ] Sistema de notificaciones en el backend:
  - [ ] Detectar silencio > umbral crítico por reunión
  - [ ] Publicar en canal `alerts:all` de Redis
  - [ ] WebSocket `/ws/alerts` (solo monitor/admin)
- [ ] Frontend:
  - [ ] Toast/banner cuando llega una alerta
  - [ ] Sonido opcional (configurable)
  - [ ] Historial de alertas del día

### Fase 8 — Despliegue Cloudflare
- [ ] Repo remoto (GitHub/GitLab) con `.gitignore` auditado
- [ ] Frontend en Cloudflare Pages:
  - [ ] Build command: `pnpm install && pnpm run build`
  - [ ] Output: `dist`
  - [ ] `_redirects` para SPA routing
  - [ ] Variables de entorno `VITE_API_URL` y `VITE_WS_URL`
- [ ] Backend vía Cloudflare Tunnel:
  - [ ] `cloudflared tunnel create`
  - [ ] `config.yml` con `keepAliveTimeout: 300s` para WebSockets
  - [ ] DNS: `api.tudominio.com`, `ws.tudominio.com`
  - [ ] **Access Policy** en Zero Trust (Google/GitHub login) para el piloto
- [ ] Verificación: login, WebSocket persistente, carga de rúbrica

### Fase 9 — Integración Work IQ real (bloqueada externamente)
Requiere que TI de SENATI habilite `EnableWorkIQTranscriptAccess` y
proporcione la app autorizada con permiso delegado `WorkIQAgent.Ask`.

- [ ] Cliente MCP de Work IQ (`https://workiq.svc.cloud.microsoft/mcp`)
- [ ] Flujo OAuth con MSAL (On-Behalf-Of)
- [ ] Suscripción a transcripción por reunión
- [ ] Parser SSE → `TranscriptSegment` (mismo contrato que el mock)
- [ ] Toggle `TRANSCRIPT_SOURCE=mock|workiq` en settings
- [ ] **Reemplaza** `mock_generator.py`, sin tocar orquestador ni frontend

---

## 🧪 Deuda técnica / mejoras pendientes

- [ ] Cifrado a nivel de columna para `transcript_segments.text` (`pgcrypto` o `SQLAlchemy-Utils.EncryptedType`)
- [ ] TLS en PostgreSQL y Redis (compose)
- [ ] Rotación de `SECRET_KEY` de JWT
- [ ] Refresh tokens (JWT de corta vida + refresh de larga vida)
- [ ] Rate limiting en `/api/auth/login` (evitar fuerza bruta)
- [ ] Logs estructurados (JSON) + retención
- [ ] Métricas Prometheus (latencia, suscripciones activas, silencios por minuto)
- [ ] Tests de integración del orquestador (con `fakeredis`)
- [ ] Tests E2E con Playwright (login → grid → rúbrica)
- [ ] Renombrar `dead_time_events.start/end` → `started_at/ended_at` (evitar keywords SQL)
- [ ] Paginación en `/api/meetings/{id}/history` para reuniones largas
- [ ] Validar que el CSV de importación no inyecte fórmulas (sanitizar celdas)
- [ ] Auditoría: tabla `audit_log` para acciones críticas (crear usuario, borrar reunión)

---

## 🐛 Bugs conocidos

Ninguno en este momento. (Si aparece uno, mover aquí y crear issue).

---

## 🔮 Ideas futuras (no comprometidas)

- Transcripción con traducción automática (Work IQ soporta idiomas)
- Análisis de sentimiento por segmento (positivo/neutro/negativo)
- Detección de "monólogos" (un docente habla >80% del tiempo sin interacción)
- Exportación de reportes PDF por docente / por NRC / por período
- Integración con Blackboard para leer asistencia y tareas
- App móvil (React Native) para que el monitor vea el grid desde el celular
- Modo "sala de guerra" con pantalla grande (grid de 5×10 tarjetas con auto-rotación)
