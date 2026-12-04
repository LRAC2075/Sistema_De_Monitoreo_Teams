// frontend/src/hooks/useMeetingsSummary.ts
import { useEffect, useState } from "react";
import type { MeetingSummary } from "../types/meeting";

const API = "http://localhost:8000";

export function useMeetingsSummary() {
  const [summary, setSummary] = useState<MeetingSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const token = sessionStorage.getItem("smt_token");
        const res = await fetch(`${API}/api/meetings/summary`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as MeetingSummary[];
        if (!cancelled) setSummary(data);
      } catch (e) {
        if (!cancelled) setError(String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return { summary, loading, error };
}
