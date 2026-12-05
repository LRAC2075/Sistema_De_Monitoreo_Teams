// frontend/src/components/alerts/AlertToast.tsx
import { useEffect } from "react";
import { useAlerts } from "../../context/useAlerts";
import type { AlertData } from "../../types/alert";

function AlertItem({ alert, onAck, onDismiss }: {
  alert: AlertData;
  onAck: () => void;
  onDismiss: () => void;
}) {
  useEffect(() => {
    const t = setTimeout(onDismiss, 30000);  // auto-cerrar tras 30s
    return () => clearTimeout(t);
  }, [onDismiss]);

  return (
    <div className="alert-toast">
      <div className="alert-toast-icon">⚠️</div>
      <div className="alert-toast-body">
        <div className="alert-toast-title">Silencio crítico</div>
        <div className="alert-toast-detail">
          <strong>{alert.nrc}</strong> · {alert.teacher_name}
        </div>
        <div className="alert-toast-duration">
          {Math.round(alert.duration_seconds)}s sin transcripción
          (umbral: {Math.round(alert.threshold_seconds)}s)
        </div>
      </div>
      <div className="alert-toast-actions">
        <button className="alert-toast-btn primary" onClick={onAck}>Atender</button>
        <button className="alert-toast-btn" onClick={onDismiss}>✕</button>
      </div>
    </div>
  );
}

export function AlertToast() {
  const { liveAlerts, acknowledge, dismissLive } = useAlerts();

  if (liveAlerts.length === 0) return null;

  return (
    <div className="alert-toast-container">
      {liveAlerts.map((a) => (
        <AlertItem
          key={a.id}
          alert={a}
          onAck={() => acknowledge(a.id)}
          onDismiss={() => dismissLive(a.id)}
        />
      ))}
    </div>
  );
}
