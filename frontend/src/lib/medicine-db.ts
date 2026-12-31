import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

export type IndianMedicine = {
  slug: string;
  name: string;
  composition: string;
  uses: string;
  sideEffects: string;
};

type RawMed = {
  s: string;
  n: string;
  c: string;
  u: string;
  e: string;
};

type IndexedMed = IndianMedicine & {
  nameLower: string;
  compLower: string;
  usesLower: string;
  brandStem: string; // e.g. "azithral 500", "pan-d", "dolo 650"
  firstToken: string;
};

const FORM_WORDS = new Set([
  "tablet",
  "tablets",
  "capsule",
  "capsules",
  "syrup",
  "injection",
  "suspension",
  "drops",
  "drop",
  "cream",
  "ointment",
  "gel",
  "lotion",
  "solution",
  "powder",
  "inhaler",
  "spray",
  "strip",
  "sr",
  "er",
  "xr",
  "cr",
  "mr",
  "dr",
  "dt",
  "md",
  "od",
  "bd",
  "pr",
  "tr",
  "ds",
  "plus",
  "forte",
  "duo",
]);

const STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "this",
  "that",
  "what",
  "does",
  "mean",
  "explain",
  "report",
  "blood",
  "test",
  "sugar",
  "normal",
  "high",
  "low",
  "doctor",
  "please",
  "kya",
  "hai",
  "hain",
  "mein",
  "kaise",
  "hindi",
  "hinglish",
  "english",
  "daily",
  "once",
  "twice",
  "after",
  "before",
  "food",
  "breakfast",
  "lunch",
  "dinner",
  "night",
  "morning",
  "days",
  "week",
  "month",
  "patient",
  "sample",
  "reference",
  "range",
  "vitamin",
  "calcium",
  "iron",
  "thyroid",
  "fever",
  "pain",
  "cough",
  "cold",
  "infection",
  "acidity",
  "tablet",
  "capsule",
  "syrup",
  "injection",
  "tab",
  "cap",
  "syp",
  "inj",
]);

let cachedList: IndexedMed[] | null = null;
let cachedBySlug: Map<string, IndexedMed> | null = null;
let cachedByFirstToken: Map<string, IndexedMed[]> | null = null;

function resolveDataPath(): string {
  const candidates = [
    path.join(process.cwd(), "src", "data", "indian-medicines.json.gz"),
    path.join(process.cwd(), "frontend", "src", "data", "indian-medicines.json.gz"),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return candidates[0];
}

function buildBrandStem(nameLower: string): string {
  const tokens = nameLower
    .replace(/[^a-z0-9+.\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  while (tokens.length > 1 && FORM_WORDS.has(tokens[tokens.length - 1])) {
    tokens.pop();
  }
  return tokens.join(" ");
}

const HOUSEHOLD_STAPLES: RawMed[] = [
  {
    s: "dolo-650-tablet",
    n: "Dolo 650 Tablet",
    c: "Paracetamol (650mg)",
    u: "Pain relief Treatment of Fever",
    e: "Stomach pain Nausea Vomiting",
  },
  {
    s: "shelcal-500-tablet",
    n: "Shelcal 500 Tablet",
    c: "Elemental Calcium (500mg) + Vitamin D3 (250IU)",
    u: "Treatment of Calcium deficiency Bone health support",
    e: "Constipation Upset stomach Bloating",
  },
  {
    s: "combiflam-tablet",
    n: "Combiflam Tablet",
    c: "Ibuprofen (400mg) + Paracetamol (325mg)",
    u: "Pain relief Treatment of Fever",
    e: "Heartburn Indigestion Nausea Stomach pain",
  },
  {
    s: "limcee-500mg-chewable-tablet",
    n: "Limcee 500mg Chewable Tablet",
    c: "Vitamin C / Ascorbic Acid (500mg)",
    u: "Treatment of Vitamin C deficiency Immunity support",
    e: "Mild stomach upset Heartburn",
  },
];

function loadIndex(): {
  list: IndexedMed[];
  bySlug: Map<string, IndexedMed>;
  byFirstToken: Map<string, IndexedMed[]>;
} {
  if (cachedList && cachedBySlug && cachedByFirstToken) {
    return { list: cachedList, bySlug: cachedBySlug, byFirstToken: cachedByFirstToken };
  }

  const filePath = resolveDataPath();
  const gz = fs.readFileSync(filePath);
  const rawFromFile = JSON.parse(zlib.gunzipSync(gz).toString("utf8")) as RawMed[];
  const existingSlugs = new Set(rawFromFile.map((r) => r.s));
  const raw = [...HOUSEHOLD_STAPLES.filter((m) => !existingSlugs.has(m.s)), ...rawFromFile];

  const list: IndexedMed[] = [];
  const bySlug = new Map<string, IndexedMed>();
  const byFirstToken = new Map<string, IndexedMed[]>();

  for (const r of raw) {
    const nameLower = r.n.toLowerCase();
    const brandStem = buildBrandStem(nameLower);
    const firstToken = brandStem.split(/\s+/)[0] || "";
    const item: IndexedMed = {
      slug: r.s,
      name: r.n,
      composition: r.c,
      uses: r.u,
      sideEffects: r.e,
      nameLower,
      compLower: r.c.toLowerCase(),
      usesLower: r.u.toLowerCase(),
      brandStem,
      firstToken,
    };
    list.push(item);
    bySlug.set(item.slug, item);

    if (firstToken.length >= 3 && !STOPWORDS.has(firstToken)) {
      const bucket = byFirstToken.get(firstToken);
      if (bucket) bucket.push(item);
      else byFirstToken.set(firstToken, [item]);
    }
  }

  cachedList = list;
  cachedBySlug = bySlug;
  cachedByFirstToken = byFirstToken;
  return { list, bySlug, byFirstToken };
}

function stripInternal(m: IndexedMed): IndianMedicine {
  return {
    slug: m.slug,
    name: m.name,
    composition: m.composition,
    uses: m.uses,
    sideEffects: m.sideEffects,
  };
}

export function getMedicineCount(): number {
  return loadIndex().list.length;
}

export function getMedicineBySlug(slug: string): IndianMedicine | null {
  const found = loadIndex().bySlug.get(slug.trim().toLowerCase());
  return found ? stripInternal(found) : null;
}

/**
 * Fast ranked search across all ~11,500 Indian medicines by brand name, salt composition, or uses.
 */
export function searchMedicines(query: string, limit = 15): IndianMedicine[] {
  const q = query.trim().toLowerCase();
  if (!q) return getPopularIndianMedicines().slice(0, limit);
  const qFlat = q.replace(/[^a-z0-9+.\s]/g, " ").replace(/\s+/g, " ").trim();

  const { list } = loadIndex();
  const terms = qFlat.split(/\s+/).filter(Boolean);
  const scored: Array<{ score: number; med: IndexedMed }> = [];

  for (const med of list) {
    let score = 0;
    if (med.nameLower === q || med.brandStem === qFlat) {
      score = 1000;
    } else if (med.nameLower.startsWith(q) || med.brandStem.startsWith(qFlat)) {
      score = 500 - Math.min(med.name.length, 60);
    } else if (med.nameLower.includes(q) || med.brandStem.includes(qFlat)) {
      score = 320 - Math.min(med.name.length, 60);
    } else if (med.compLower.startsWith(q)) {
      score = 260;
    } else if (med.compLower.includes(q)) {
      score = 200;
    } else if (terms.length > 1 && terms.every((t) => med.brandStem.includes(t) || med.compLower.includes(t))) {
      score = 160;
    } else if (med.usesLower.includes(q)) {
      score = 80;
    }

    if (score > 0) {
      scored.push({ score, med });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.med.name.localeCompare(b.med.name));
  return scored.slice(0, Math.min(limit, 50)).map((x) => stripInternal(x.med));
}

/**
 * Finds other Indian brands with the exact same active salt composition.
 */
export function findSubstitutesBySalt(medicine: IndianMedicine, limit = 6): IndianMedicine[] {
  const { list } = loadIndex();
  const targetComp = medicine.composition.trim().toLowerCase();
  if (!targetComp) return [];
  const out: IndianMedicine[] = [];
  for (const item of list) {
    if (item.slug === medicine.slug) continue;
    if (item.compLower === targetComp) {
      out.push(stripInternal(item));
      if (out.length >= limit) break;
    }
  }
  return out;
}

const POPULAR_QUERIES = [
  "Dolo 650",
  "Pan-D",
  "Azithral 500",
  "Augmentin 625 Duo",
  "Shelcal 500",
  "Ascoril LS",
  "Montair LC",
  "Allegra 120",
  "Crocin Advance",
  "Combiflam",
  "Aciloc 150",
  "Glycomet",
  "Telma 40",
  "Ecosprin 75",
  "Thyronorm 50",
  "Neurobion Forte",
  "Limcee",
  "Zerodol-SP",
];

let cachedPopular: IndianMedicine[] | null = null;

export function getPopularIndianMedicines(): IndianMedicine[] {
  if (cachedPopular) return cachedPopular;
  const seen = new Set<string>();
  const results: IndianMedicine[] = [];
  for (const q of POPULAR_QUERIES) {
    const [top] = searchMedicines(q, 1);
    if (top && !seen.has(top.slug)) {
      seen.add(top.slug);
      results.push(top);
    }
  }
  cachedPopular = results;
  return results;
}

/**
 * Detects Indian medicine brand names mentioned in a user question or prescription text
 * so ClarioAI can ground Groq with verified salt composition, uses, and side effects.
 */
export function findMedicinesMentionedInText(text: string, maxMatches = 5): IndianMedicine[] {
  if (!text || text.trim().length < 3) return [];
  const { byFirstToken } = loadIndex();

  const normalized = text.toLowerCase().replace(/[^a-z0-9+.\s]/g, " ").replace(/\s+/g, " ").trim();
  const words = Array.from(new Set(normalized.split(/\s+/).filter((w) => w.length >= 3 && !STOPWORDS.has(w))));

  const matches: Array<{ score: number; med: IndexedMed }> = [];
  const matchedStems = new Set<string>();

  for (const word of words) {
    const candidates = byFirstToken.get(word);
    if (!candidates) continue;

    // Find best matching variant (e.g. "azithral 500" beats generic "azithral")
    let best: { score: number; med: IndexedMed } | null = null;
    for (const med of candidates) {
      // Require exact stem match with word boundaries to avoid false positives on normal English words
      const escapedStem = med.brandStem.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const stemRegex = new RegExp(`(?:^|\\s)${escapedStem}(?:$|\\s)`, "i");
      if (stemRegex.test(normalized)) {
        const score = 100 + med.brandStem.length * 4;
        if (!best || score > best.score) best = { score, med };
      } else if (word.length >= 5 && med.firstToken === word && med.brandStem.split(/\s+/).length === 1) {
        const score = 60 + word.length;
        if (!best || score > best.score) best = { score, med };
      }
    }

    if (best && !matchedStems.has(best.med.firstToken)) {
      matchedStems.add(best.med.firstToken);
      matches.push(best);
    }
  }

  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, maxMatches).map((m) => stripInternal(m.med));
}

export function formatMedicineGroundingBlock(medicines: IndianMedicine[]): string {
  if (!medicines.length) return "";
  const lines = medicines.map(
    (m) =>
      `- ${m.name} | Salt/Composition: ${m.composition} | Uses: ${m.uses || "Not listed"} | Common side effects: ${m.sideEffects || "Not listed"}`,
  );
  return [
    "[VERIFIED INDIAN MEDICINE REFERENCE — use these exact salt compositions, uses, and side effects when explaining these medicines; never invent a different composition and never prescribe or change dosages:]",
    ...lines,
  ].join("\n");
}
