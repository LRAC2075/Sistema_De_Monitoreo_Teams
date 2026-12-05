// frontend/src/context/useAlerts.ts
import { useContext } from "react";
import { AlertsContext, type AlertsValue } from "./AlertsContext";

export function useAlerts(): AlertsValue {
  const ctx = useContext(AlertsContext);
  if (!ctx) throw new Error("useAlerts must be used within AlertsProvider");
  return ctx;
}
