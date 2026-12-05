// frontend/src/context/AlertsProvider.tsx
import { useCallback, useEffect, useRef, useState } from "react";
import type { AlertData, AlertRecord } from "../types/alert";
import { AlertsContext } from "./AlertsContext";

const API = "http://localhost:8000";
const WS_URL = "ws://localhost:8000/api/alerts/ws";

type AudioContextWindow = Window & {
  webkitAudioContext?: typeof AudioContext;
};

function authHeaders(): Record<string, string> {
  const token = sessionStorage.getItem("smt_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

function beep() {
  try {
    const win = window as AudioContextWindow;
    const AudioCtx = window.AudioContext ?? win.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.3);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    /* ignorar */
  }
}

export function AlertsProvider({ children }: { children: React.ReactNode }) {
  const [liveAlerts, setLiveAlerts] = useState<AlertData[]>([]);
  const [todayAlerts, setTodayAlerts] = useState<AlertRecord[]>([]);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  const refreshToday = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/alerts/today`, { headers: authHeaders() });
      if (!res.ok) return;
      setTodayAlerts(await res.json());
    } catch {
      /* ignorar */
    }
  }, []);

  const dismissLive = useCallback((id: string) => {
    setLiveAlerts((prev) => prev.filter((a) => a.id !== id));
  }, []);

  const acknowledge = useCallback(async (id: string) => {
    try {
      const res = await fetch(`${API}/api/alerts/${id}/ack`, {
        method: "POST",
        headers: authHeaders(),
      });
      if (res.ok) {
        await refreshToday();
        dismissLive(id);
      }
    } catch {
      /* ignorar */
    }
  }, [refreshToday, dismissLive]);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialAlerts() {
      try {
        const res = await fetch(`${API}/api/alerts/today`, { headers: authHeaders() });
        if (!res.ok || cancelled) return;
        const data: AlertRecord[] = await res.json();
        if (!cancelled) {
          setTodayAlerts(data);
        }
      } catch {
        /* ignorar */
      }
    }

    void loadInitialAlerts();

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      if (cancelled) return;
      const token = sessionStorage.getItem("smt_token") ?? "";
      ws.send(JSON.stringify({ type: "authenticate", token }));
      setConnected(true);
    };
    ws.onclose = () => {
      if (!cancelled) setConnected(false);
    };
    ws.onerror = () => {
      if (!cancelled) setConnected(false);
    };
    ws.onmessage = (e) => {
      if (cancelled) return;
      try {
        const event = JSON.parse(e.data);
        if (event.type !== "alert") return;
        const data = event.data as AlertData;
        setLiveAlerts((prev) => [data, ...prev].slice(0, 3));
        beep();
        void refreshToday();
      } catch {
        /* ignorar */
      }
    };

    return () => {
      cancelled = true;
      ws.close();
      wsRef.current = null;
      setConnected(false);
    };
  }, [refreshToday]);

  return (
    <AlertsContext.Provider
      value={{ liveAlerts, todayAlerts, connected, dismissLive, acknowledge, refreshToday }}
    >
      {children}
    </AlertsContext.Provider>
  );
}
