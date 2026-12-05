// frontend/src/hooks/useMeetingsSummary.ts
import { useCallback, useEffect, useState } from "react";
import type { MeetingSummary } from "../types/meeting";

const API = "http://localhost:8000";

function authHeaders(): Record<string, string> {
  const token = sessionStorage.getItem("smt_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function useMeetingsSummary() {
  const [summary, setSummary] = useState<MeetingSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const refetch = useCallback(() => {
    setLoading(true);
    setError(null);
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      try {
        const res = await fetch(`${API}/api/meetings/summary`, {
          headers: authHeaders(),
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as MeetingSummary[];
        if (!controller.signal.aborted) {
          setSummary(data);
          setError(null);
        }
      } catch (e) {
        if (!controller.signal.aborted) {
          setError(e instanceof Error ? e.message : String(e));
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => {
      controller.abort();
    };
  }, [reloadKey]);

  return { summary, loading, error, refetch };
}
