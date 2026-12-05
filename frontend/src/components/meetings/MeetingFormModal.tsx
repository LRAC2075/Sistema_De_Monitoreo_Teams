// frontend/src/components/meetings/MeetingFormModal.tsx
import { useState } from "react";

const API = "http://localhost:8000";

export interface MeetingFormData {
  id?: string;
  nrc: string;
  teacher_name: string;
  course_name: string;
  scheduled_start: string;  // ISO
  scheduled_end: string;    // ISO
  workiq_meeting_id: string;
}

interface Props {
  initial?: MeetingFormData;
  onClose: () => void;
  onSaved: () => void;
}

function toLocalInput(iso: string): string {
  // Convierte ISO a "YYYY-MM-DDTHH:MM" para <input type="datetime-local">
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(local: string): string {
  if (!local) return "";
  return new Date(local).toISOString();
}

function getDefaultSchedule() {
  const now = new Date();
  const inOneHour = new Date(now.getTime() + 60 * 60 * 1000);
  return {
    start: toLocalInput(now.toISOString()),
    end: toLocalInput(inOneHour.toISOString()),
  };
}

export function MeetingFormModal({ initial, onClose, onSaved }: Props) {
  const isEdit = Boolean(initial?.id);
  const [defaultSchedule] = useState(getDefaultSchedule);

  const [nrc, setNrc] = useState(initial?.nrc ?? "");
  const [teacher, setTeacher] = useState(initial?.teacher_name ?? "");
  const [course, setCourse] = useState(initial?.course_name ?? "");
  const [start, setStart] = useState(
    initial?.scheduled_start ? toLocalInput(initial.scheduled_start) : defaultSchedule.start
  );
  const [end, setEnd] = useState(
    initial?.scheduled_end ? toLocalInput(initial.scheduled_end) : defaultSchedule.end
  );
  const [workiq, setWorkiq] = useState(initial?.workiq_meeting_id ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setSaving(true);
    setError(null);
    try {
      const token = sessionStorage.getItem("smt_token") ?? "";
      const body = {
        nrc: nrc.trim(),
        teacher_name: teacher.trim(),
        course_name: course.trim() || null,
        scheduled_start: fromLocalInput(start),
        scheduled_end: fromLocalInput(end),
        workiq_meeting_id: workiq.trim() || null,
      };
      const url = isEdit ? `${API}/api/meetings/${initial!.id}` : `${API}/api/meetings`;
      const method = isEdit ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      onSaved();
      onClose();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="modal-overlay" onClick={onClose} />
      <div className="modal-panel">
        <button className="close-btn" onClick={onClose}>✕</button>
        <h2 style={{ marginTop: 0 }}>{isEdit ? "Editar reunión" : "Nueva reunión"}</h2>

        <div className="form-grid">
          <label>
            NRC *
            <input value={nrc} onChange={(e) => setNrc(e.target.value)} placeholder="NRC-001" />
          </label>
          <label>
            Docente *
            <input value={teacher} onChange={(e) => setTeacher(e.target.value)} placeholder="Prof. Demo" />
          </label>
          <label style={{ gridColumn: "1 / -1" }}>
            Curso
            <input value={course} onChange={(e) => setCourse(e.target.value)} placeholder="Programación IOT" />
          </label>
          <label>
            Inicio *
            <input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label>
            Fin *
            <input type="datetime-local" value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
          <label style={{ gridColumn: "1 / -1" }}>
            Work IQ Meeting ID (opcional)
            <input value={workiq} onChange={(e) => setWorkiq(e.target.value)} placeholder="meetingId de Teams" />
          </label>
        </div>

        {error && <div className="login-error" style={{ marginTop: 12 }}>{error}</div>}

        <div className="modal-actions">
          <button onClick={onClose}>Cancelar</button>
          <button
            className="primary"
            onClick={submit}
            disabled={saving || !nrc.trim() || !teacher.trim() || !start || !end}
          >
            {saving ? "Guardando..." : isEdit ? "Actualizar" : "Crear"}
          </button>
        </div>
      </div>
    </>
  );
}
