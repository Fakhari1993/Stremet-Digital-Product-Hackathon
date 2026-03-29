import type { ClassificationResult, MaterialCategory } from "../lib/types";

const LABELS: Record<MaterialCategory, string> = {
  metal: "Metal & alloys",
  plastic: "Plastic & polymer",
  wood: "Wood & fiber",
  textile: "Textile & fabric",
  chemical: "Chemical & bulk",
  electronic: "Electronic",
  glass: "Glass & ceramic",
  other: "Other / verify manually",
};

type Props = {
  previewUrl: string | null;
  result: ClassificationResult | null;
  busy: boolean;
  onClassify: () => void;
  onOverride: (c: MaterialCategory) => void;
  disabled?: boolean;
};

export function ClassifyPanel({
  previewUrl,
  result,
  busy,
  onClassify,
  onOverride,
  disabled,
}: Props) {
  return (
    <section className="card">
      <h2>2. Classify & ID</h2>
      <p className="muted">
        MobileNet maps ImageNet labels to your material taxonomy. Override if the lot does not match.
      </p>
      <div className="classify-grid">
        <div className="preview-box">
          {previewUrl ? (
            <img src={previewUrl} alt="Material preview" className="preview-img" />
          ) : (
            <div className="preview-placeholder">No image yet</div>
          )}
        </div>
        <div className="classify-actions">
          <button type="button" className="btn" onClick={onClassify} disabled={disabled || !previewUrl || busy}>
            {busy ? "Analyzing…" : "Run classification"}
          </button>
          {result && (
            <div className="result-block">
              <div className="badge-row">
                <span className="badge">{LABELS[result.category]}</span>
                <span className="muted small">
                  Confidence {(result.confidence * 100).toFixed(1)}%
                </span>
              </div>
              <p className="top-label">
                Top signal: <strong>{result.topLabel}</strong>
              </p>
              <label className="override-label" htmlFor="override-cat">
                Override category
              </label>
              <select
                id="override-cat"
                className="select"
                value={result.category}
                onChange={(e) => onOverride(e.target.value as MaterialCategory)}
              >
                {(Object.keys(LABELS) as MaterialCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {LABELS[k]}
                  </option>
                ))}
              </select>
              <details className="raw-details">
                <summary>Top model labels</summary>
                <ul className="label-list">
                  {result.topLabels.map((l) => (
                    <li key={l.label}>
                      <span>{l.label}</span>
                      <span className="muted">{(l.probability * 100).toFixed(1)}%</span>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
