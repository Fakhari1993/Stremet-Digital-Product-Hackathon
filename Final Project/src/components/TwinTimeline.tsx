import type { MaterialRecord } from "../lib/types";

type Props = {
  record: MaterialRecord | null;
};

function formatDuration(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function TwinTimeline({ record }: Props) {
  const twin = record?.twinResult;

  if (!record) {
    return (
      <section className="card twin-card">
        <h2>Digital Twin output</h2>
        <p className="muted">Select a stored lot to view simulated production stages.</p>
      </section>
    );
  }

  if (!twin) {
    return (
      <section className="card twin-card">
        <h2>Digital Twin output</h2>
        <p className="muted">This record has no twin data.</p>
      </section>
    );
  }

  const max = Math.max(1, ...twin.stages.map((s) => s.durationMinutes));
  let acc = 0;

  return (
    <section className="card twin-card">
      <div className="twin-head">
        <h2>Digital Twin output</h2>
        <span className="muted small mono">Run {twin.twinRunId.slice(0, 8)}…</span>
      </div>
      <div className="twin-kpis">
        <div className="kpi">
          <span className="kpi-label">Lead time</span>
          <span className="kpi-value">{formatDuration(twin.totalLeadTimeMinutes)}</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Energy (est.)</span>
          <span className="kpi-value">{twin.energyKwhEstimate} kWh</span>
        </div>
        <div className="kpi">
          <span className="kpi-label">Waste (est.)</span>
          <span className="kpi-value">{twin.wasteKgEstimate} kg</span>
        </div>
      </div>
      <ol className="twin-stages">
        {twin.stages.map((s) => {
          const start = acc;
          acc += s.durationMinutes;
          const widthPct = (s.durationMinutes / max) * 100;
          return (
            <li key={s.id} className="twin-stage">
              <div className="stage-head">
                <span className="stage-order">{s.order}</span>
                <div>
                  <strong>{s.name}</strong>
                  <p className="muted small stage-desc">{s.description}</p>
                </div>
                <span className="stage-dur">{formatDuration(s.durationMinutes)}</span>
              </div>
              <div className="stage-bar-track" title={`Start +${start} min`}>
                <div className="stage-bar" style={{ width: `${widthPct}%` }} />
              </div>
              <ul className="resource-chips">
                {s.resources.map((r) => (
                  <li key={r.label}>
                    <span className="chip">{r.label}</span>
                    <span className="muted small">{r.value}</span>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
      <p className="muted small twin-foot">
        Local twin engine. Set <code className="mono">VITE_DIGITAL_TWIN_URL</code> to POST{" "}
        <code className="mono">/simulate</code> for a remote Digital Twin service.
      </p>
    </section>
  );
}
