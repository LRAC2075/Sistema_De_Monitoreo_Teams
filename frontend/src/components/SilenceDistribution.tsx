// frontend/src/components/SilenceDistribution.tsx
interface Props {
  totalSilenceSeconds: number;
  totalDurationSeconds: number;
}

export function SilenceDistribution({ totalSilenceSeconds, totalDurationSeconds }: Props) {
  const hasData = totalDurationSeconds > 0 && totalSilenceSeconds >= 0;

  if (!hasData) {
    return (
      <div>
        <div className="distribution-header">
          <span>Uso del tiempo</span>
          <span className="distribution-pct" style={{ color: "var(--text-muted)" }}>Sin datos</span>
        </div>
        <div className="distribution-bar" style={{ background: "var(--border)" }} />
        <div className="distribution-legend">
          <span><span className="dot dot-speaking" /> Habla</span>
          <span><span className="dot dot-silence" /> Silencio</span>
        </div>
      </div>
    );
  }

  const silencePct = Math.min(100, (totalSilenceSeconds / totalDurationSeconds) * 100);
  const speakingPct = 100 - silencePct;

  return (
    <div>
      <div className="distribution-header">
        <span>Uso del tiempo</span>
        <span className="distribution-pct">{silencePct.toFixed(1)}% silencio</span>
      </div>
      <div className="distribution-bar">
        <div className="distribution-speaking" style={{ width: `${speakingPct}%` }} />
        <div className="distribution-silence" style={{ width: `${silencePct}%` }} />
      </div>
      <div className="distribution-legend">
        <span><span className="dot dot-speaking" /> Habla</span>
        <span><span className="dot dot-silence" /> Silencio</span>
      </div>
    </div>
  );
}
