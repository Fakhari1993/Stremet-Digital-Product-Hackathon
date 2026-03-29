/**
 * SimulationContext — single source of truth for the entire dashboard.
 *
 * Architecture:
 *  • 5 handcrafted snapshots model realistic industrial behavior
 *    (gap widens → improves → worsens → recovers → stressed again)
 *  • A single setInterval at TICK_MS advances the snapshot index
 *  • ALL consuming components re-render together, so every chart,
 *    metric, and alert reflects the same system moment
 *
 * Consistency guarantees baked into the snapshot data:
 *  - lineEfficiency ≈ mean of physical completion scores
 *  - packagingThroughput scales with packaging physical completion
 *  - twinSyncHealth inversely correlates with welding gap
 *  - cloudSync values move in the same direction as overall health
 *  - weldingGapPct = Math.round((physical − virtual) / virtual × 100)
 */
import { createContext, useContext, useState, useEffect } from 'react';

/* ══════════════════════════════════════════════
   Types
══════════════════════════════════════════════ */
export interface StageValues {
  virtual:  number;  // completion %
  physical: number;  // completion %
}

export interface WeldingData {
  virtualThroughput:  number;   // units / hr (sim)
  physicalThroughput: number;   // units / hr
  gapPct:             number;   // negative %
  temperature:        number;   // °C at station 3
  failedUnits:        number;
  qualityScore:       number;   // %
  /** History for the mini trend chart inside the alert panel */
  trendData: Array<{ time: string; virtual: number; physical: number }>;
}

export interface KPIData {
  storageAccuracy:     number;  // %
  lineEfficiency:      number;  // %
  packagingThroughput: number;  // units/hr
  twinSyncHealth:      number;  // %
}

export interface CloudSyncData {
  data:        number;  // %
  cloud:       number;  // %
  information: number;  // %
  operation:   number;  // %
}

export interface SimSnapshot {
  stages: {
    cutting:   StageValues;
    bending:   StageValues;
    welding:   StageValues;
    assembly:  StageValues;
    packaging: StageValues;
  };
  welding:   WeldingData;
  kpi:       KPIData;
  cloudSync: CloudSyncData;
}

/* ══════════════════════════════════════════════
   The 5 synchronized system snapshots
══════════════════════════════════════════════ */
export const SNAPSHOTS: SimSnapshot[] = [
  /* ── 0: Baseline — welding gap −8% ──────── */
  {
    stages: {
      cutting:   { virtual: 95, physical: 92 },
      bending:   { virtual: 88, physical: 84 },
      welding:   { virtual: 92, physical: 85 },
      assembly:  { virtual: 78, physical: 74 },
      packaging: { virtual: 85, physical: 81 },
    },
    welding: {
      virtualThroughput:  75,
      physicalThroughput: 65,
      gapPct:             -8,
      temperature:        1847,
      failedUnits:        7,
      qualityScore:       92.1,
      trendData: [
        { time: '09:00', virtual: 90, physical: 90 },
        { time: '10:00', virtual: 91, physical: 89 },
        { time: '11:00', virtual: 92, physical: 88 },
        { time: '12:00', virtual: 91, physical: 86 },
        { time: '13:00', virtual: 93, physical: 82 },
        { time: '14:00', virtual: 92, physical: 85 },
      ],
    },
    kpi: {
      storageAccuracy:     98.5,
      lineEfficiency:      87.2,
      packagingThroughput: 142,
      twinSyncHealth:      99.1,
    },
    cloudSync: { data: 98, cloud: 97, information: 99, operation: 96 },
  },

  /* ── 1: Slight improvement — welding gap −5% */
  {
    stages: {
      cutting:   { virtual: 96, physical: 93 },
      bending:   { virtual: 89, physical: 85 },
      welding:   { virtual: 93, physical: 88 },
      assembly:  { virtual: 79, physical: 75 },
      packaging: { virtual: 86, physical: 82 },
    },
    welding: {
      virtualThroughput:  76,
      physicalThroughput: 68,
      gapPct:             -5,
      temperature:        1803,
      failedUnits:        5,
      qualityScore:       93.4,
      trendData: [
        { time: '09:00', virtual: 90, physical: 90 },
        { time: '10:00', virtual: 91, physical: 90 },
        { time: '11:00', virtual: 92, physical: 89 },
        { time: '12:00', virtual: 92, physical: 87 },
        { time: '13:00', virtual: 93, physical: 86 },
        { time: '14:00', virtual: 93, physical: 88 },
      ],
    },
    kpi: {
      storageAccuracy:     98.7,
      lineEfficiency:      88.1,
      packagingThroughput: 143,
      twinSyncHealth:      99.3,
    },
    cloudSync: { data: 99, cloud: 98, information: 99, operation: 97 },
  },

  /* ── 2: Slight worsening — welding gap −7% ─ */
  {
    stages: {
      cutting:   { virtual: 94, physical: 91 },
      bending:   { virtual: 87, physical: 83 },
      welding:   { virtual: 91, physical: 85 },
      assembly:  { virtual: 77, physical: 73 },
      packaging: { virtual: 84, physical: 80 },
    },
    welding: {
      virtualThroughput:  74,
      physicalThroughput: 66,
      gapPct:             -7,
      temperature:        1831,
      failedUnits:        6,
      qualityScore:       92.8,
      trendData: [
        { time: '09:00', virtual: 90, physical: 90 },
        { time: '10:00', virtual: 91, physical: 89 },
        { time: '11:00', virtual: 91, physical: 88 },
        { time: '12:00', virtual: 92, physical: 86 },
        { time: '13:00', virtual: 92, physical: 83 },
        { time: '14:00', virtual: 91, physical: 85 },
      ],
    },
    kpi: {
      storageAccuracy:     98.3,
      lineEfficiency:      86.8,
      packagingThroughput: 141,
      twinSyncHealth:      98.9,
    },
    cloudSync: { data: 97, cloud: 96, information: 98, operation: 95 },
  },

  /* ── 3: Recovery — welding gap −4% (best) ── */
  {
    stages: {
      cutting:   { virtual: 96, physical: 94 },
      bending:   { virtual: 90, physical: 86 },
      welding:   { virtual: 94, physical: 90 },
      assembly:  { virtual: 81, physical: 77 },
      packaging: { virtual: 87, physical: 83 },
    },
    welding: {
      virtualThroughput:  77,
      physicalThroughput: 70,
      gapPct:             -4,
      temperature:        1762,
      failedUnits:        3,
      qualityScore:       95.1,
      trendData: [
        { time: '09:00', virtual: 90, physical: 90 },
        { time: '10:00', virtual: 91, physical: 91 },
        { time: '11:00', virtual: 92, physical: 90 },
        { time: '12:00', virtual: 93, physical: 89 },
        { time: '13:00', virtual: 94, physical: 89 },
        { time: '14:00', virtual: 94, physical: 90 },
      ],
    },
    kpi: {
      storageAccuracy:     98.9,
      lineEfficiency:      89.3,
      packagingThroughput: 145,
      twinSyncHealth:      99.5,
    },
    cloudSync: { data: 99, cloud: 99, information: 99, operation: 98 },
  },

  /* ── 4: Stressed — welding gap −9% (worst) ─ */
  {
    stages: {
      cutting:   { virtual: 93, physical: 90 },
      bending:   { virtual: 86, physical: 82 },
      welding:   { virtual: 90, physical: 82 },
      assembly:  { virtual: 76, physical: 72 },
      packaging: { virtual: 83, physical: 79 },
    },
    welding: {
      virtualThroughput:  73,
      physicalThroughput: 64,
      gapPct:             -9,
      temperature:        1894,
      failedUnits:        9,
      qualityScore:       91.2,
      trendData: [
        { time: '09:00', virtual: 90, physical: 90 },
        { time: '10:00', virtual: 91, physical: 89 },
        { time: '11:00', virtual: 91, physical: 87 },
        { time: '12:00', virtual: 91, physical: 85 },
        { time: '13:00', virtual: 92, physical: 81 },
        { time: '14:00', virtual: 90, physical: 82 },
      ],
    },
    kpi: {
      storageAccuracy:     98.1,
      lineEfficiency:      86.0,
      packagingThroughput: 139,
      twinSyncHealth:      98.6,
    },
    cloudSync: { data: 96, cloud: 95, information: 97, operation: 94 },
  },
];

/* ══════════════════════════════════════════════
   Context
══════════════════════════════════════════════ */
interface SimContextValue {
  snapshot:   SimSnapshot;
  stateIndex: number;
}

const SimulationContext = createContext<SimContextValue>({
  snapshot:   SNAPSHOTS[0],
  stateIndex: 0,
});

/** How long each state is shown before advancing (ms) */
const TICK_MS = 1800;

export function SimulationProvider({ children }: { children: React.ReactNode }) {
  const [stateIndex, setStateIndex] = useState(0);

  useEffect(() => {
    const t = setInterval(() => {
      setStateIndex(i => (i + 1) % SNAPSHOTS.length);
    }, TICK_MS);
    return () => clearInterval(t);
  }, []);

  return (
    <SimulationContext.Provider
      value={{ snapshot: SNAPSHOTS[stateIndex], stateIndex }}
    >
      {children}
    </SimulationContext.Provider>
  );
}

/** Hook for consuming the simulation state */
export function useSimulation(): SimContextValue {
  return useContext(SimulationContext);
}