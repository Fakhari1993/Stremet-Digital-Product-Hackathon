import type { MaterialCategory, ClassificationResult } from "./types";

const CATEGORY_RULES: { category: MaterialCategory; patterns: RegExp[] }[] = [
  {
    category: "metal",
    patterns: [
      /\b(steel|iron|aluminum|aluminium|brass|copper|metal|chainmail|shield|armor|knife|sword|gun|nail|screw|bolt|can opener|pot|pan|kettle|spoon|fork|chain|lock|key|hammer|drill|engine|locomotive|tank|ship|submarine|missile|rocket)\b/i,
    ],
  },
  {
    category: "plastic",
    patterns: [
      /\b(plastic|rubber|latex|polymer|ballpoint|comic book|plastic bag|bucket|tub|tray|bottle|cup|straw|toy)\b/i,
    ],
  },
  {
    category: "wood",
    patterns: [
      /\b(wood|timber|log|carpentry|crate|pallet|broom|matchstick|organ|flute|violin|cello|guitar|drumstick|spatula|rolling pin|crate|crate)\b/i,
    ],
  },
  {
    category: "textile",
    patterns: [
      /\b(fabric|textile|wool|silk|cotton|linen|jersey|sock|shirt|sweater|cloak|abaya|kimono|mitten|bonnet|handkerchief|towel|quilt|pillow|rug|carpet|velvet|fur coat|stole|poncho|cloak)\b/i,
    ],
  },
  {
    category: "chemical",
    patterns: [
      /\b(chemical|soap|lotion|perfume|medicine|pill|capsule|syringe|paint|ink|dye|powder|salt|sugar|spice|vinegar|wine|beer|whiskey|coffee|tea|juice|milk)\b/i,
    ],
  },
  {
    category: "electronic",
    patterns: [
      /\b(computer|laptop|keyboard|mouse|monitor|screen|television|radio|iphone|ipod|cellular|modem|router|camera|projector|microphone|printer|scanner|hard disc|disk drive|battery|circuit|oscilloscope|abacus|calculator)\b/i,
    ],
  },
  {
    category: "glass",
    patterns: [
      /\b(glass|window|mirror|vase|goblet|wine bottle|beer bottle|hourglass|lens|spectacles|sunglasses|spotlight|lampshade|chandelier)\b/i,
    ],
  },
];

function scoreLabel(label: string): MaterialCategory {
  const lower = label.toLowerCase();
  for (const { category, patterns } of CATEGORY_RULES) {
    for (const re of patterns) {
      if (re.test(lower)) return category;
    }
  }
  return "other";
}

export function mapImageNetToMaterial(
  predictions: { className: string; probability: number }[],
): ClassificationResult {
  const sorted = [...predictions].sort((a, b) => b.probability - a.probability);
  const top = sorted[0];
  if (!top) {
    return {
      category: "other",
      confidence: 0,
      topLabel: "unknown",
      topLabels: [],
    };
  }

  const categoryVotes = new Map<MaterialCategory, number>();
  for (const p of sorted.slice(0, 5)) {
    const cat = scoreLabel(p.className);
    categoryVotes.set(cat, (categoryVotes.get(cat) ?? 0) + p.probability);
  }

  let bestCat: MaterialCategory = scoreLabel(top.className);
  let bestScore = categoryVotes.get(bestCat) ?? 0;
  for (const [cat, score] of categoryVotes) {
    if (score > bestScore) {
      bestScore = score;
      bestCat = cat;
    }
  }

  return {
    category: bestCat,
    confidence: Math.min(1, top.probability + bestScore * 0.25),
    topLabel: top.className,
    topLabels: sorted.slice(0, 5).map((p) => ({
      label: p.className,
      probability: p.probability,
    })),
  };
}
