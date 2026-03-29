import { useCallback, useRef, useState } from "react";
import * as mobilenet from "@tensorflow-models/mobilenet";
import { mapImageNetToMaterial } from "../lib/materialClassifier";
import type { ClassificationResult } from "../lib/types";

export function useClassifier() {
  const modelRef = useRef<Awaited<ReturnType<typeof mobilenet.load>> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ensureModel = useCallback(async () => {
    if (!modelRef.current) {
      setLoading(true);
      setError(null);
      try {
        modelRef.current = await mobilenet.load({ version: 2, alpha: 1 });
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Failed to load vision model";
        setError(msg);
        throw e;
      } finally {
        setLoading(false);
      }
    }
    return modelRef.current;
  }, []);

  const classifyImageElement = useCallback(
    async (img: HTMLImageElement): Promise<ClassificationResult> => {
      const model = await ensureModel();
      const raw = await model.classify(img);
      const predictions = raw.map((r) => ({
        className: r.className,
        probability: r.probability,
      }));
      return mapImageNetToMaterial(predictions);
    },
    [ensureModel],
  );

  return { classifyImageElement, ensureModel, loading, error };
}
