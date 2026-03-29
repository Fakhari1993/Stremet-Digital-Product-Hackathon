export type MaterialCategory =
  | "metal"
  | "plastic"
  | "wood"
  | "textile"
  | "chemical"
  | "electronic"
  | "glass"
  | "other";

export interface ClassificationResult {
  category: MaterialCategory;
  confidence: number;
  topLabel: string;
  topLabels: { label: string; probability: number }[];
}

export interface ProductionStage {
  id: string;
  name: string;
  order: number;
  durationMinutes: number;
  description: string;
  resources: { label: string; value: string }[];
}

export interface TwinSimulationResult {
  materialId: string;
  materialCategory: MaterialCategory;
  totalLeadTimeMinutes: number;
  stages: ProductionStage[];
  energyKwhEstimate: number;
  wasteKgEstimate: number;
  twinRunId: string;
  computedAt: string;
}

export interface MaterialRecord {
  id: string;
  materialType: MaterialCategory;
  confidence: number;
  topLabel: string;
  thumbnailDataUrl: string | null;
  quantity: number;
  unit: string;
  createdAt: string;
  twinResult: TwinSimulationResult | null;
}
