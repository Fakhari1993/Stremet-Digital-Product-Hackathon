import { v4 as uuidv4 } from "uuid";
import type { MaterialCategory, ProductionStage, TwinSimulationResult } from "./types";

/** Optional remote twin base URL — set VITE_DIGITAL_TWIN_URL in .env for a real backend */
const TWIN_BASE =
  typeof import.meta.env.VITE_DIGITAL_TWIN_URL === "string"
    ? import.meta.env.VITE_DIGITAL_TWIN_URL.replace(/\/$/, "")
    : "";

const STAGE_BLUEPRINTS: Record<
  MaterialCategory,
  Omit<ProductionStage, "order" | "id">[]
> = {
  metal: [
    {
      name: "Inbound receiving & weigh-in",
      durationMinutes: 25,
      description: "Lot verification, weight capture, certificate check.",
      resources: [
        { label: "Dock", value: "Bay A" },
        { label: "Scale", value: "5000 kg" },
      ],
    },
    {
      name: "Surface prep & cutting",
      durationMinutes: 90,
      description: "Deburr, cut to blank dimensions per BOM.",
      resources: [
        { label: "Laser", value: "6 kW" },
        { label: "Coolant", value: "Closed loop" },
      ],
    },
    {
      name: "Forming & welding",
      durationMinutes: 120,
      description: "Press/brake and weld per routing.",
      resources: [
        { label: "Welding", value: "TIG" },
        { label: "Fixture", value: "Auto-index" },
      ],
    },
    {
      name: "Heat treat / finish",
      durationMinutes: 180,
      description: "Anneal or harden; coating if specified.",
      resources: [
        { label: "Furnace", value: "Batch" },
        { label: "Coating", value: "Powder" },
      ],
    },
    {
      name: "Dimensional QA",
      durationMinutes: 45,
      description: "CMM sampling and hardness spot checks.",
      resources: [
        { label: "CMM", value: "3-axis" },
        { label: "AQL", value: "II 1.0" },
      ],
    },
  ],
  plastic: [
    {
      name: "Dryer & hopper load",
      durationMinutes: 40,
      description: "Moisture removal and gravimetric feed setup.",
      resources: [
        { label: "Dryer", value: "-40°C dew" },
        { label: "Feeder", value: "Loss-in-weight" },
      ],
    },
    {
      name: "Injection molding",
      durationMinutes: 200,
      description: "Cycle optimization, cavity balance tuning.",
      resources: [
        { label: "Press", value: "350 T" },
        { label: "Mold", value: "H13" },
      ],
    },
    {
      name: "Trim & post-mold ops",
      durationMinutes: 60,
      description: "Degate, trim, flame or plasma treat.",
      resources: [
        { label: "Robot", value: "6-axis" },
        { label: "Vision", value: "2D" },
      ],
    },
    {
      name: "Assembly & decoration",
      durationMinutes: 75,
      description: "Snap-fit assembly, pad print or labels.",
      resources: [
        { label: "Line", value: "U-cell" },
        { label: "Ink", value: "UV" },
      ],
    },
    {
      name: "Release QA",
      durationMinutes: 30,
      description: "Visual, dimensions, and functional leak test.",
      resources: [
        { label: "Gauge", value: "Go/no-go" },
        { label: "Leak", value: "Pressure decay" },
      ],
    },
  ],
  wood: [
    {
      name: "Kiln & moisture check",
      durationMinutes: 35,
      description: "MC% verification before machining.",
      resources: [
        { label: "Moisture", value: "Pinless" },
        { label: "Target MC", value: "8–10%" },
      ],
    },
    {
      name: "Rough mill",
      durationMinutes: 70,
      description: "Rip, plane, and dimension lumber.",
      resources: [
        { label: "Planer", value: "630 mm" },
        { label: "Dust", value: "NFPA 664" },
      ],
    },
    {
      name: "CNC & joinery",
      durationMinutes: 110,
      description: "Profiling, dados, mortise/tenon as designed.",
      resources: [
        { label: "CNC", value: "5×10" },
        { label: "Clamp", value: "Vacuum" },
      ],
    },
    {
      name: "Sand & finish",
      durationMinutes: 95,
      description: "Progressive grit, stain, clear coat.",
      resources: [
        { label: "Booth", value: "Cross-draft" },
        { label: "Coat", value: "2K PU" },
      ],
    },
    {
      name: "Final inspection",
      durationMinutes: 25,
      description: "Fit, finish, and packaging readiness.",
      resources: [
        { label: "Light", value: "D65" },
        { label: "Pack", value: "Corner protect" },
      ],
    },
  ],
  textile: [
    {
      name: "Fabric inspection",
      durationMinutes: 30,
      description: "Roll inspection, shade grouping.",
      resources: [
        { label: "Light box", value: "D65" },
        { label: "Defect map", value: "4-point" },
      ],
    },
    {
      name: "Spread & cut",
      durationMinutes: 55,
      description: "Marker nesting and automated cutting.",
      resources: [
        { label: "Cutter", value: "Conveyor" },
        { label: "Yield", value: "Maximize" },
      ],
    },
    {
      name: "Sew & assemble",
      durationMinutes: 140,
      description: "Stitch sequence per tech pack.",
      resources: [
        { label: "Machines", value: "Overlock + flat" },
        { label: "Thread", value: "Matched" },
      ],
    },
    {
      name: "Wash / finish",
      durationMinutes: 80,
      description: "Garment wash, softener, tumble.",
      resources: [
        { label: "Washer", value: "Batch" },
        { label: "Dryer", value: "Gas" },
      ],
    },
    {
      name: "QC & press",
      durationMinutes: 40,
      description: "Measure, press, fold, polybag.",
      resources: [
        { label: "Steam", value: "Boiler" },
        { label: "AQL", value: "2.5" },
      ],
    },
  ],
  chemical: [
    {
      name: "Lot release & sampling",
      durationMinutes: 20,
      description: "COA match, retain samples.",
      resources: [
        { label: "Hazmat", value: "Class review" },
        { label: "Retain", value: "2× lot" },
      ],
    },
    {
      name: "Compounding / blend",
      durationMinutes: 150,
      description: "Weigh, mix under SOP; inert where needed.",
      resources: [
        { label: "Mixer", value: "Jacketed" },
        { label: "N2", value: "Blanket" },
      ],
    },
    {
      name: "Reaction / cure",
      durationMinutes: 240,
      description: "Temperature ramps, pH control, vent scrubber.",
      resources: [
        { label: "Reactor", value: "Glass-lined" },
        { label: "Scrubber", value: "Caustic" },
      ],
    },
    {
      name: "Filtration & drying",
      durationMinutes: 180,
      description: "Isolate product; tray or fluid bed dry.",
      resources: [
        { label: "Filter", value: "Nutsche" },
        { label: "Dryer", value: "Vacuum" },
      ],
    },
    {
      name: "QC release",
      durationMinutes: 60,
      description: "Assay, identity, residual solvents.",
      resources: [
        { label: "HPLC", value: "Validated" },
        { label: "NMR", value: "Spot" },
      ],
    },
  ],
  electronic: [
    {
      name: "Incoming ESD & bake",
      durationMinutes: 45,
      description: "MSL handling, low-humidity storage path.",
      resources: [
        { label: "ESD", value: "Ionizer" },
        { label: "Bake", value: "125°C" },
      ],
    },
    {
      name: "SMT placement",
      durationMinutes: 95,
      description: "Stencil print, SPI, pick-and-place, reflow.",
      resources: [
        { label: "Reflow", value: "10-zone" },
        { label: "SPI", value: "3D" },
      ],
    },
    {
      name: "AOI & selective solder",
      durationMinutes: 70,
      description: "Post-reflow AOI; through-hole or wave as needed.",
      resources: [
        { label: "AOI", value: "2D+3D" },
        { label: "Selective", value: "Mini-wave" },
      ],
    },
    {
      name: "ICT / functional test",
      durationMinutes: 55,
      description: "Bed-of-nails ICT, firmware load, burn-in sample.",
      resources: [
        { label: "ICT", value: "Flying probe" },
        { label: "Burn-in", value: "4 h" },
      ],
    },
    {
      name: "Conformal coat & pack",
      durationMinutes: 40,
      description: "Selective coat, final visual, anti-static pack.",
      resources: [
        { label: "Coat", value: "Acrylic" },
        { label: "ESD bag", value: "Shielding" },
      ],
    },
  ],
  glass: [
    {
      name: "Incoming crack check",
      durationMinutes: 15,
      description: "Visual and polarized stress screen.",
      resources: [
        { label: "Polarizer", value: "Bench" },
        { label: "Reject", value: "<0.5%" },
      ],
    },
    {
      name: "Cut & edge polish",
      durationMinutes: 85,
      description: "Score/break or waterjet; arris and polish.",
      resources: [
        { label: "Edger", value: "CNC" },
        { label: "Coolant", value: "DI water" },
      ],
    },
    {
      name: "Tempering / lamination",
      durationMinutes: 200,
      description: "Heat soak or PVB lamination per spec.",
      resources: [
        { label: "Furnace", value: "Convection" },
        { label: "Autoclave", value: "12 bar" },
      ],
    },
    {
      name: "Optical QA",
      durationMinutes: 35,
      description: "Distortion, haze, dimension checks.",
      resources: [
        { label: "Haze meter", value: "ASTM" },
        { label: "CMM", value: "Optical" },
      ],
    },
  ],
  other: [
    {
      name: "Generic receiving",
      durationMinutes: 30,
      description: "Identify, label, route to engineering for classification.",
      resources: [
        { label: "Hold", value: "Quarantine" },
        { label: "ID", value: "Vision + manual" },
      ],
    },
    {
      name: "Engineering disposition",
      durationMinutes: 60,
      description: "Define process route and risk controls.",
      resources: [
        { label: "DFM", value: "Review" },
        { label: "Risk", value: "FMEA lite" },
      ],
    },
    {
      name: "Pilot line run",
      durationMinutes: 120,
      description: "Small-batch validation before scale.",
      resources: [
        { label: "Pilot", value: "Flexible cell" },
        { label: "Metrics", value: "First-pass yield" },
      ],
    },
    {
      name: "Release QA",
      durationMinutes: 45,
      description: "Dimensional and functional checks vs. pilot criteria.",
      resources: [
        { label: "Sampling", value: "n=13" },
        { label: "Sign-off", value: "QE" },
      ],
    },
  ],
};

function scaleMinutes(base: number, quantity: number, category: MaterialCategory): number {
  const q = Math.max(0.01, quantity);
  const curve = Math.log10(1 + q) / Math.log10(2);
  const catFactor =
    category === "chemical" ? 1.15 : category === "electronic" ? 1.05 : 1;
  return Math.round(base * (0.65 + curve * 0.35) * catFactor);
}

export async function runDigitalTwinSimulation(input: {
  materialId: string;
  materialCategory: MaterialCategory;
  quantity: number;
  unit: string;
}): Promise<TwinSimulationResult> {
  if (TWIN_BASE) {
    const res = await fetch(`${TWIN_BASE}/simulate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(`Digital Twin API error: ${res.status}`);
    return res.json() as Promise<TwinSimulationResult>;
  }

  const blueprint = STAGE_BLUEPRINTS[input.materialCategory];
  const twinRunId = uuidv4();
  const stages: ProductionStage[] = blueprint.map((b, i) => ({
    id: uuidv4(),
    name: b.name,
    order: i + 1,
    durationMinutes: scaleMinutes(b.durationMinutes, input.quantity, input.materialCategory),
    description: b.description,
    resources: b.resources.map((r) => ({ ...r })),
  }));

  const totalLeadTimeMinutes = stages.reduce((s, x) => s + x.durationMinutes, 0);
  const energyKwhEstimate = Math.round(
    totalLeadTimeMinutes * 0.08 * (input.materialCategory === "metal" ? 1.4 : 1),
  );
  const wasteKgEstimate = Math.round(input.quantity * 0.03 * 100) / 100;

  return {
    materialId: input.materialId,
    materialCategory: input.materialCategory,
    totalLeadTimeMinutes,
    stages,
    energyKwhEstimate,
    wasteKgEstimate,
    twinRunId,
    computedAt: new Date().toISOString(),
  };
}
