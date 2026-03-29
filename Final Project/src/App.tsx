import { useCallback, useEffect, useMemo, useState } from "react";
import { CapturePanel } from "./components/CapturePanel";
import { ClassifyPanel } from "./components/ClassifyPanel";
import { CommitPanel } from "./components/CommitPanel";
import { InventoryPanel } from "./components/InventoryPanel";
import { TwinTimeline } from "./components/TwinTimeline";
import { useClassifier } from "./hooks/useClassifier";
import type { ClassificationResult, MaterialCategory, MaterialRecord } from "./lib/types";
import { getMaterial } from "./lib/storage";
import "./App.css";

export default function App() {
  const { classifyImageElement, loading: modelLoading, error: modelError } = useClassifier();
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageEl, setImageEl] = useState<HTMLImageElement | null>(null);
  const [classification, setClassification] = useState<ClassificationResult | null>(null);
  const [category, setCategory] = useState<MaterialCategory | null>(null);
  const [classifyBusy, setClassifyBusy] = useState(false);
  const [inventoryKey, setInventoryKey] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<MaterialRecord | null>(null);

  useEffect(() => {
    if (classification) setCategory(classification.category);
  }, [classification]);

  useEffect(() => {
    if (!selectedId) {
      setSelectedRecord(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const r = await getMaterial(selectedId);
      if (!cancelled) setSelectedRecord(r ?? null);
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedId, inventoryKey]);

  const onImageReady = useCallback((img: HTMLImageElement, dataUrl: string | null) => {
    setImageEl(img);
    setPreviewUrl(dataUrl);
    setClassification(null);
    setCategory(null);
  }, []);

  const runClassify = useCallback(async () => {
    if (!imageEl) return;
    setClassifyBusy(true);
    try {
      const result = await classifyImageElement(imageEl);
      setClassification(result);
      setCategory(result.category);
    } finally {
      setClassifyBusy(false);
    }
  }, [imageEl, classifyImageElement]);

  const onOverride = useCallback((c: MaterialCategory) => {
    setCategory(c);
    setClassification((prev) =>
      prev ? { ...prev, category: c } : prev,
    );
  }, []);

  const onSaved = useCallback((record: MaterialRecord) => {
    setInventoryKey((k) => k + 1);
    setSelectedId(record.id);
    setSelectedRecord(record);
  }, []);

  const busy = modelLoading || classifyBusy;

  const selectedForTwin = useMemo(() => {
    if (selectedRecord && selectedRecord.id === selectedId) return selectedRecord;
    return null;
  }, [selectedRecord, selectedId]);

  return (
    <div className="app">
      <header className="hero">
        <div className="hero-text">
          <p className="eyebrow">Moon · Raw material intelligence</p>
          <h1>Vision classification, IDs, and a production Digital Twin</h1>
          <p className="lede">
            Capture incoming stock, classify it in the browser, assign a persistent ID, and simulate
            line stages before you commit capacity.
          </p>
        </div>
      </header>

      {modelError && (
        <div className="banner error">
          Model error: {modelError}
        </div>
      )}

      <main className="layout">
        <div className="col main-col">
          <CapturePanel onImageReady={onImageReady} disabled={busy} />
          <ClassifyPanel
            previewUrl={previewUrl}
            result={classification}
            busy={classifyBusy || modelLoading}
            onClassify={runClassify}
            onOverride={onOverride}
            disabled={!imageEl}
          />
          <CommitPanel
            previewUrl={previewUrl}
            classification={classification}
            category={category}
            onSaved={onSaved}
          />
        </div>
        <div className="col side-col">
          <InventoryPanel
            refreshKey={inventoryKey}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
          <TwinTimeline record={selectedForTwin} />
        </div>
      </main>

      <footer className="footer">
        <span>PWA · Local IndexedDB · TensorFlow.js MobileNet</span>
      </footer>
    </div>
  );
}
