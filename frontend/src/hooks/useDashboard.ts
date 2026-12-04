// frontend/src/hooks/useDashboard.ts
import { useEffect, useState } from "react";

const API = "http://localhost:8000";

function authHeaders(): Record<string, string> {
  const token = sessionStorage.getItem("smt_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export interface Overview {
  active_meetings: number;
  finished_today: number;
  dead_times_today: number;
  total_silence_today_seconds: number;
  evaluations_30d: number;
  avg_score_pct: number;
  rubric_distribution: Record<string, number>;
}

export interface HourBucket { hour: number; count: number; total_seconds: number; }
export interface RankingRow {
  teacher_name: string;
  evaluations: number;
  avg_score_pct: number;
  total_silence_seconds: number;
}

export function useDashboard() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [timeseries, setTimeseries] = useState<HourBucket[]>([]);
  const [ranking, setRanking] = useState<RankingRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [oRes, tRes, rRes] = await Promise.all([
          fetch(`${API}/api/dashboard/overview`, { headers: authHeaders() }),
          fetch(`${API}/api/dashboard/timeseries`, { headers: authHeaders() }),
          fetch(`${API}/api/dashboard/ranking`, { headers: authHeaders() }),
        ]);
        if (!cancelled && oRes.ok) setOverview(await oRes.json());
        if (!cancelled && tRes.ok) setTimeseries(await tRes.json());
        if (!cancelled && rRes.ok) setRanking(await rRes.json());
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return { overview, timeseries, ranking, loading };
}
