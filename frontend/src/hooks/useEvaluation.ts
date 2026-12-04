// frontend/src/hooks/useEvaluation.ts
import { useCallback, useEffect, useState } from "react";
import type { Evaluation, RubricTemplate } from "../types/rubric";

const API = "http://localhost:8000";

function authHeaders(): Record<string, string> {
  const token = sessionStorage.getItem("smt_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function useEvaluation(meetingUuid: string) {
  const [template, setTemplate] = useState<RubricTemplate | null>(null);
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [tplRes, evRes] = await Promise.all([
          fetch(`${API}/api/rubric/templates/active`, { headers: authHeaders() }),
          fetch(`${API}/api/meetings/${meetingUuid}/evaluation`, { headers: authHeaders() }),
        ]);
        if (!tplRes.ok) throw new Error(`Template HTTP ${tplRes.status}`);
        const tpl = (await tplRes.json()) as RubricTemplate;
        let ev: Evaluation | null = null;
        if (evRes.ok) ev = (await evRes.json()) as Evaluation;
        if (cancelled) return;
        setTemplate(tpl);
        setEvaluation(ev);
      } catch (e) {
        if (!cancelled) setError(String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [meetingUuid]);

  const save = useCallback(
    async (payload: {
      evaluator_name: string;
      positives: string | null;
      improvements: string | null;
      observations: string | null;
      scores: Array<{ criterion_id: string; level: string; comment: string | null }>;
    }) => {
      setSaving(true);
      setError(null);
      try {
        const res = await fetch(`${API}/api/meetings/${meetingUuid}/evaluation`, {
          method: "PUT",
          headers: { "Content-Type": "application/json", ...authHeaders() },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error(`Save HTTP ${res.status}: ${await res.text()}`);
        const ev = (await res.json()) as Evaluation;
        setEvaluation(ev);
        return ev;
      } catch (e) {
        setError(String(e));
        throw e;
      } finally {
        setSaving(false);
      }
    },
    [meetingUuid],
  );

  return { template, evaluation, loading, saving, error, save };
}
