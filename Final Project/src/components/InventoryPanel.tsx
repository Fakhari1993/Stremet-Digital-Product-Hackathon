import { useEffect, useState } from "react";
import type { MaterialRecord } from "../lib/types";
import { deleteMaterial, listMaterials } from "../lib/storage";

type Props = {
  refreshKey: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
};

const CAT_LABEL: Record<string, string> = {
  metal: "Metal",
  plastic: "Plastic",
  wood: "Wood",
  textile: "Textile",
  chemical: "Chemical",
  electronic: "Electronic",
  glass: "Glass",
  other: "Other",
};

export function InventoryPanel({ refreshKey, selectedId, onSelect }: Props) {
  const [rows, setRows] = useState<MaterialRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      const list = await listMaterials();
      if (!cancelled) {
        setRows(list);
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshKey]);

  const remove = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await deleteMaterial(id);
    onSelect(selectedId === id ? null : selectedId);
    setRows((prev) => prev.filter((r) => r.id !== id));
  };

  return (
    <section className="card inventory">
      <div className="inventory-head">
        <h2>Stored lots</h2>
        <span className="muted small">{loading ? "Loading…" : `${rows.length} records`}</span>
      </div>
      {rows.length === 0 && !loading ? (
        <p className="muted">No materials stored yet.</p>
      ) : (
        <ul className="lot-list">
          {rows.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                className={`lot-item ${selectedId === r.id ? "active" : ""}`}
                onClick={() => onSelect(r.id === selectedId ? null : r.id)}
              >
                {r.thumbnailDataUrl ? (
                  <img src={r.thumbnailDataUrl} alt="" className="lot-thumb" />
                ) : (
                  <div className="lot-thumb placeholder" />
                )}
                <div className="lot-meta">
                  <code className="mono small">{r.id.slice(0, 8)}…</code>
                  <span className="lot-cat">{CAT_LABEL[r.materialType] ?? r.materialType}</span>
                  <span className="muted small">
                    {r.quantity} {r.unit} · {(r.confidence * 100).toFixed(0)}% conf.
                  </span>
                </div>
                <span
                  className="lot-delete"
                  role="button"
                  tabIndex={0}
                  onClick={(e) => remove(r.id, e)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") remove(r.id, e as unknown as React.MouseEvent);
                  }}
                >
                  ×
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
