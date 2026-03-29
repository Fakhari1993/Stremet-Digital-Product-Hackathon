import { useState } from "react";
import { v4 as uuidv4 } from "uuid";
import type { ClassificationResult, MaterialCategory, MaterialRecord } from "../lib/types";
import { runDigitalTwinSimulation } from "../lib/digitalTwin";
import { saveMaterial } from "../lib/storage";

type Props = {
  previewUrl: string | null;
  classification: ClassificationResult | null;
  category: MaterialCategory | null;
  onSaved: (record: MaterialRecord) => void;
};

export function CommitPanel({ previewUrl, classification, category, onSaved }: Props) {
  const [qty, setQty] = useState("1");
  const [unit, setUnit] = useState("kg");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const canSave = Boolean(previewUrl && classification && category);

  const handleSave = async () => {
    if (!previewUrl || !classification || !category) return;
    setBusy(true);
    setErr(null);
    try {
      const id = uuidv4();
      const qtyNum = Math.max(0.0001, Number.parseFloat(qty) || 1);
      const twinResult = await runDigitalTwinSimulation({
        materialId: id,
        materialCategory: category,
        quantity: qtyNum,
        unit,
      });
      const record: MaterialRecord = {
        id,
        materialType: category,
        confidence: classification.confidence,
        topLabel: classification.topLabel,
        thumbnailDataUrl: previewUrl,
        quantity: qtyNum,
        unit,
        createdAt: new Date().toISOString(),
        twinResult,
      };
      await saveMaterial(record);
      onSaved(record);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card">
      <h2>3. Store & Digital Twin</h2>
      <p className="muted">
        Each lot gets a UUID, persists in IndexedDB, and triggers a twin run for line-time and stage loads.
      </p>
      <div className="commit-row">
        <label className="field">
          <span>Quantity</span>
          <input
            type="number"
            min={0.0001}
            step="any"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            disabled={!canSave || busy}
          />
        </label>
        <label className="field">
          <span>Unit</span>
          <select value={unit} onChange={(e) => setUnit(e.target.value)} disabled={!canSave || busy}>
            <option value="kg">kg</option>
            <option value="lb">lb</option>
            <option value="m">m</option>
            <option value="pcs">pcs</option>
            <option value="L">L</option>
          </select>
        </label>
        <button type="button" className="btn primary" disabled={!canSave || busy} onClick={handleSave}>
          {busy ? "Saving…" : "Save lot & run twin"}
        </button>
      </div>
      {classification && category && (
        <p className="id-preview muted small">A new unique ID (UUID v4) is generated when you save.</p>
      )}
      {err && <p className="error-text">{err}</p>}
    </section>
  );
}
