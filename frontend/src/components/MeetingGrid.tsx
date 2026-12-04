// frontend/src/components/MeetingGrid.tsx
import { useState } from "react";
import { useEventsStream } from "../context/useEventsStream";
import { useMeetingsSummary } from "../hooks/useMeetingsSummary";
import type { MeetingSummary } from "../types/meeting";
import { MeetingCard } from "./MeetingCard";
import { MeetingDetailPanel } from "./MeetingDetailPanel";

export function MeetingGrid() {
  const { summary, loading, error } = useMeetingsSummary();
  const { deltas, connected } = useEventsStream();
  const [selected, setSelected] = useState<MeetingSummary | null>(null);

  if (loading) {
    return <div style={{ textAlign: "center", padding: 48, color: "#64748b" }}>Cargando reuniones...</div>;
  }
  if (error) {
    return <div style={{ textAlign: "center", padding: 48, color: "#b91c1c" }}>Error: {error}</div>;
  }

  const activeCount = summary.filter((m) => m.status === "active").length;

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <h1 style={{ margin: 0, fontSize: 24 }}>Monitoreo de reuniones</h1>
        <div style={{ fontSize: 13, color: "#64748b" }}>
          {activeCount} activas ·{" "}
          <span style={{ color: connected ? "#166534" : "#b91c1c" }}>
            ● {connected ? "En vivo" : "Desconectado"}
          </span>
        </div>
      </div>

      {summary.length === 0 ? (
        <div style={{ textAlign: "center", padding: 48, color: "#64748b" }}>
          No hay reuniones registradas. Ejecuta el seed o crea una reunión.
        </div>
      ) : (
        <div className="meeting-grid">
          {summary.map((m) => (
            <MeetingCard
              key={m.id}
              summary={m}
              live={deltas.get(m.workiq_meeting_id ?? "")}
              onClick={() => setSelected(m)}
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
    </>
  );
}
