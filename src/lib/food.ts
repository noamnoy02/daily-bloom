import type { AppData, FoodItem, ISODate, MealEntry } from './types';
import { mealsForDay } from './selectors';

/** One searchable food, with nutrition per 100 g. */
export interface FoodHit {
  key: string;
  name: string;
  brand?: string;
  code?: string;
  kcal100: number;
  protein100: number;
  carbs100: number;
  fat100: number;
  portionGrams?: number;
  portionLabel?: string;
  source: 'common' | 'off';
}

// Approximate values per 100 g for everyday foods, so the most common searches work instantly and offline.
// [name, kcal, protein, carbs, fat, portion grams, portion label]
const COMMON: [string, number, number, number, number, number, string][] = [
  ['Apple', 52, 0.3, 14, 0.2, 180, '1 medium'],
  ['Banana', 89, 1.1, 23, 0.3, 120, '1 medium'],
  ['Orange', 47, 0.9, 12, 0.1, 150, '1 medium'],
  ['Strawberries', 32, 0.7, 8, 0.3, 150, '1 cup'],
  ['Blueberries', 57, 0.7, 14, 0.3, 150, '1 cup'],
  ['Avocado', 160, 2, 9, 15, 100, 'half'],
  ['Tomato', 18, 0.9, 3.9, 0.2, 120, '1 medium'],
  ['Cucumber', 15, 0.7, 3.6, 0.1, 150, 'half'],
  ['Carrot', 41, 0.9, 10, 0.2, 60, '1 medium'],
  ['Broccoli', 34, 2.8, 7, 0.4, 90, '1 cup'],
  ['Mixed salad greens', 17, 1.4, 3, 0.2, 60, '2 cups'],
  ['Sweet potato, baked', 90, 2, 21, 0.2, 150, '1 medium'],
  ['Potato, boiled', 87, 1.9, 20, 0.1, 170, '1 medium'],
  ['Egg', 143, 13, 0.7, 10, 50, '1 large'],
  ['Chicken breast, cooked', 165, 31, 0, 3.6, 120, '1 fillet'],
  ['Turkey breast, cooked', 135, 30, 0, 1, 100, '1 serving'],
  ['Salmon, cooked', 206, 22, 0, 12, 120, '1 fillet'],
  ['Tuna, canned in water', 116, 26, 0, 1, 100, '1 can drained'],
  ['Beef mince, cooked', 250, 26, 0, 15, 100, '1 serving'],
  ['Tofu', 76, 8, 1.9, 4.8, 100, '1 serving'],
  ['Lentils, cooked', 116, 9, 20, 0.4, 150, '3/4 cup'],
  ['Chickpeas, cooked', 164, 8.9, 27, 2.6, 150, '3/4 cup'],
  ['Hummus', 166, 7.9, 14, 9.6, 30, '2 tbsp'],
  ['White rice, cooked', 130, 2.7, 28, 0.3, 160, '1 cup'],
  ['Brown rice, cooked', 123, 2.7, 26, 1, 160, '1 cup'],
  ['Quinoa, cooked', 120, 4.4, 21, 1.9, 160, '1 cup'],
  ['Pasta, cooked', 158, 5.8, 31, 0.9, 180, '1 cup'],
  ['Oats, dry', 389, 17, 66, 6.9, 40, '1/2 cup'],
  ['Granola', 471, 10, 64, 20, 45, '1/2 cup'],
  ['Bread, whole wheat', 247, 13, 41, 3.4, 35, '1 slice'],
  ['Bread, white', 265, 9, 49, 3.2, 30, '1 slice'],
  ['Pita', 275, 9, 56, 1.2, 60, '1 pita'],
  ['Milk, 2%', 50, 3.3, 4.8, 2, 240, '1 cup'],
  ['Greek yogurt, plain 2%', 73, 10, 3.9, 2, 170, '1 pot'],
  ['Cottage cheese', 98, 11, 3.4, 4.3, 110, '1/2 cup'],
  ['Cheddar cheese', 403, 25, 1.3, 33, 30, '1 slice'],
  ['Almonds', 579, 21, 22, 50, 28, '1 handful'],
  ['Peanut butter', 588, 25, 20, 50, 32, '2 tbsp'],
  ['Olive oil', 884, 0, 0, 100, 14, '1 tbsp'],
  ['Dark chocolate 70%', 598, 7.8, 46, 43, 20, '2 squares'],
  ['Protein shake (whey, water)', 120, 24, 3, 1.5, 300, '1 shake'],
  ['Latte, whole milk', 54, 3, 4.5, 2.8, 350, '1 medium'],
];

const COMMON_HITS: FoodHit[] = COMMON.map(([name, kcal, p, c, f, g, label]) => ({
  key: `common:${name}`,
  name,
  kcal100: kcal,
  protein100: p,
  carbs100: c,
  fat100: f,
  portionGrams: g,
  portionLabel: label,
  source: 'common',
}));

export function searchCommon(q: string): FoodHit[] {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return COMMON_HITS.filter((h) => terms.every((t) => h.name.toLowerCase().includes(t))).slice(0, 8);
}

interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  serving_quantity?: number | string;
  nutriments?: Record<string, number | string | undefined>;
}

const OFF_FIELDS = 'code,product_name,product_name_en,brands,serving_quantity,nutriments';

function num(v: unknown): number | undefined {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : undefined;
}

function fromOff(p: OffProduct): FoodHit | null {
  const n = p.nutriments || {};
  const kcal = num(n['energy-kcal_100g']) ?? (num(n['energy_100g']) !== undefined ? num(n['energy_100g'])! / 4.184 : undefined);
  const name = (p.product_name_en || p.product_name || '').trim();
  if (kcal === undefined || !name) return null;
  const serving = num(p.serving_quantity);
  return {
    key: `off:${p.code || name}`,
    name,
    brand: p.brands?.split(',')[0]?.trim() || undefined,
    code: p.code,
    kcal100: Math.round(kcal),
    protein100: num(n['proteins_100g']) ?? 0,
    carbs100: num(n['carbohydrates_100g']) ?? 0,
    fat100: num(n['fat_100g']) ?? 0,
    portionGrams: serving && serving > 0 && serving < 2000 ? serving : undefined,
    portionLabel: serving ? '1 serving' : undefined,
    source: 'off',
  };
}

/** Search Open Food Facts (free, open data, no account). Throws on network failure. */
export async function searchOpenFoodFacts(q: string, signal?: AbortSignal): Promise<FoodHit[]> {
  const url =
    'https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&action=process&json=1&page_size=20' +
    `&fields=${OFF_FIELDS}&search_terms=${encodeURIComponent(q)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Food search failed (${res.status})`);
  const json = (await res.json()) as { products?: OffProduct[] };
  const seen = new Set<string>();
  return (json.products || [])
    .map(fromOff)
    .filter((h): h is FoodHit => !!h && !seen.has(h.key) && !!seen.add(h.key))
    .slice(0, 15);
}

/** Look up one packaged food by its barcode. Returns null when Open Food Facts does not know it. */
export async function lookupBarcode(code: string, signal?: AbortSignal): Promise<FoodHit | null> {
  const clean = code.replace(/\D/g, '');
  if (clean.length < 6) return null;
  const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${clean}.json?fields=${OFF_FIELDS}`, { signal });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Barcode lookup failed (${res.status})`);
  const json = (await res.json()) as { status?: number; product?: OffProduct };
  if (!json.product || json.status === 0) return null;
  return fromOff({ ...json.product, code: clean });
}

/** Reads a barcode from a photo where the browser supports it (Chrome on Android). */
export async function readBarcodeFromImage(file: File): Promise<string | null> {
  const Detector = (window as unknown as { BarcodeDetector?: new (o?: unknown) => { detect: (s: ImageBitmapSource) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
  if (!Detector) return null;
  const bitmap = await createImageBitmap(file);
  const found = await new Detector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] }).detect(bitmap);
  return found[0]?.rawValue || null;
}

export const barcodeScanSupported = () => typeof window !== 'undefined' && 'BarcodeDetector' in window;

export function itemFrom(hit: FoodHit, grams: number): FoodItem {
  const f = grams / 100;
  const r1 = (n: number) => Math.round(n * 10) / 10;
  return {
    name: hit.name,
    brand: hit.brand,
    code: hit.code,
    grams,
    kcal: Math.round(hit.kcal100 * f),
    protein: r1(hit.protein100 * f),
    carbs: r1(hit.carbs100 * f),
    fat: r1(hit.fat100 * f),
  };
}

export interface Totals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export function mealTotals(meal: Pick<MealEntry, 'foods' | 'manualKcal'>): Totals | null {
  if (meal.foods?.length) {
    const t = meal.foods.reduce(
      (a, f) => ({ kcal: a.kcal + f.kcal, protein: a.protein + f.protein, carbs: a.carbs + f.carbs, fat: a.fat + f.fat }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0 },
    );
    return { kcal: Math.round(t.kcal), protein: Math.round(t.protein), carbs: Math.round(t.carbs), fat: Math.round(t.fat) };
  }
  if (meal.manualKcal) return { kcal: meal.manualKcal, protein: 0, carbs: 0, fat: 0 };
  return null;
}

/** Totals for a day, plus how many of its meals carried nutrition. */
export function dayTotals(data: AppData, day: ISODate): Totals & { counted: number; meals: number } {
  const meals = mealsForDay(data, day);
  const out = { kcal: 0, protein: 0, carbs: 0, fat: 0, counted: 0, meals: meals.length };
  for (const m of meals) {
    const t = mealTotals(m);
    if (!t) continue;
    out.kcal += t.kcal;
    out.protein += t.protein;
    out.carbs += t.carbs;
    out.fat += t.fat;
    out.counted++;
  }
  return out;
}
