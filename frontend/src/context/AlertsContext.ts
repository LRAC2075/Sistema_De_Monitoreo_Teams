// frontend/src/context/AlertsContext.tsx
import { createContext } from "react";
import type { AlertData, AlertRecord } from "../types/alert";

export interface AlertsValue {
  liveAlerts: AlertData[];
  todayAlerts: AlertRecord[];
  connected: boolean;
  dismissLive: (id: string) => void;
  acknowledge: (id: string) => Promise<void>;
  refreshToday: () => Promise<void>;
}

export const AlertsContext = createContext<AlertsValue | null>(null);
