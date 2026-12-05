// frontend/src/components/MeetingGrid.tsx
import { useState } from "react";
import { useAuth } from "../context/useAuth";
import { useEventsStream } from "../context/useEventsStream";
import { useMeetingsSummary } from "../hooks/useMeetingsSummary";
import type { MeetingSummary } from "../types/meeting";
import { MeetingCard } from "./MeetingCard";
import { MeetingDetailPanel } from "./MeetingDetailPanel";
import { ImportCsvModal } from "./meetings/ImportCsvModal";
import { MeetingFormModal, type MeetingFormData } from "./meetings/MeetingFormModal";

const API = "http://localhost:8000";

export function MeetingGrid() {
  const { summary, loading, error, refetch } = useMeetingsSummary();
  const { deltas, connected } = useEventsStream();
  const { user } = useAuth();
  const [selected, setSelected] = useState<MeetingSummary | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [formInitial, setFormInitial] = useState<MeetingFormData | undefined>(undefined);
  const [showForm, setShowForm] = useState(false);

  const isAdmin = user?.role === "admin";

  const handleEdit = (m: MeetingSummary) => {
    setFormInitial({
      id: m.id,
      nrc: m.nrc,
      teacher_name: m.teacher_name,
      course_name: m.course_name ?? "",
      scheduled_start: m.scheduled_start,
      scheduled_end: m.scheduled_end,
      workiq_meeting_id: m.workiq_meeting_id ?? "",
    });
    setShowForm(true);
  };

  const handleNew = () => {
    setFormInitial(undefined);
    setShowForm(true);
  };

  const handleDelete = async (m: MeetingSummary) => {
    if (!confirm(`¿Eliminar la reunión ${m.nrc}? Se borrarán sus segmentos, silencios y evaluación.`)) {
      return;
    }
    try {
      const token = sessionStorage.getItem("smt_token") ?? "";
      const res = await fetch(`${API}/api/meetings/${m.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok && res.status !== 204) throw new Error(`HTTP ${res.status}`);
      refetch();
    } catch (e) {
      alert(`Error al eliminar: ${e}`);
    }
  };

  const handleTransition = async (m: MeetingSummary, newStatus: "active" | "finished") => {
    try {
      const token = sessionStorage.getItem("smt_token") ?? "";
      const res = await fetch(`${API}/api/meetings/${m.id}/status`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: newStatus }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
      refetch();
    } catch (e) {
      alert(`Error al cambiar estado: ${e}`);
    }
  };

  if (loading) {
    return <div style={{ textAlign: "center", padding: 48, color: "#64748b" }}>Cargando reuniones...</div>;
  }
  if (error) {
    return <div style={{ textAlign: "center", padding: 48, color: "#b91c1c" }}>Error: {error}</div>;
  }

  const activeCount = summary.filter((m) => m.status === "active" && !m.is_expired).length;

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 24 }}>Monitoreo de reuniones</h1>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <div style={{ fontSize: 13, color: "#64748b" }}>
            {activeCount} activas ·{" "}
            <span style={{ color: connected ? "#166534" : "#b91c1c" }}>
              ● {connected ? "En vivo" : "Desconectado"}
            </span>
          </div>
          {isAdmin && (
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setShowImport(true)}>📥 Importar CSV</button>
              <button className="primary" onClick={handleNew}>+ Nueva reunión</button>
            </div>
          )}
        </div>
      </div>

      {summary.length === 0 ? (
        <div style={{ textAlign: "center", padding: 48, color: "#64748b" }}>
          No hay reuniones registradas. {isAdmin && "Usa \"Nueva reunión\" o importa un CSV."}
        </div>
      ) : (
        <div className="meeting-grid">
          {summary.map((m) => (
            <MeetingCard
              key={m.id}
              summary={m}
              live={deltas.get(m.workiq_meeting_id ?? "")}
              onClick={() => setSelected(m)}
              canManage={isAdmin}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onTransition={handleTransition}
            />
          ))}
        </div>
      )}

      {selected && (
        <MeetingDetailPanel
          key={selected.id}
          meeting={selected}
          onClose={() => setSelected(null)}
        />
      )}

      {showImport && (
        <ImportCsvModal
          onClose={() => setShowImport(false)}
          onImported={refetch}
        />
      )}

      {showForm && (
        <MeetingFormModal
          initial={formInitial}
          onClose={() => setShowForm(false)}
          onSaved={refetch}
        />
      )}
    </>
  );
}
