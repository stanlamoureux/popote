export type Ingredient = {
  group: string;
  name: string;
  qty: number | null;
  unit: string;
  key: string | null;
  base: number | null;
};

export type Recipe = {
  id: string;
  folder_id: string | null;
  title: string;
  summary: string;
  image_url: string | null;
  source_url: string | null;
  source: string | null;
  author: string | null;
  total_min: number | null;
  servings: number;
  difficulty: string | null;
  ingredients: Ingredient[];
  steps: string[];
  favorite: boolean;
  tags?: string[];
  created_at?: string;
};

export type Folder = { id: string; name: string; created_at: string };
export type PriceItem = { key: string; label: string; unit: "kg" | "l" | "piece"; carrefour: number; lidl: number };
export type Store = "carrefour" | "lidl";
export const STORES: Record<Store, string> = { carrefour: "Carrefour", lidl: "Lidl" };

export function recipeCost(r: Pick<Recipe, "ingredients" | "servings">, prices: Map<string, PriceItem>, store: Store) {
  let total = 0;
  let matched = 0;
  for (const ing of r.ingredients) {
    const p = ing.key ? prices.get(ing.key) : undefined;
    if (!p || !ing.base) continue;
    total += p.unit === "piece" ? ing.base * p[store] : (ing.base / 1000) * p[store];
    matched++;
  }
  if (!matched) return null;
  return { total, perServing: total / Math.max(1, r.servings), matched, count: r.ingredients.length };
}

export const euro = (n: number) => n.toFixed(2).replace(".", ",") + " €";

export function qtyLabel(ing: Ingredient, factor = 1) {
  if (ing.qty == null) return ing.unit || "";
  const v = ing.qty * factor;
  const rounded = v >= 20 ? Math.round(v / 5) * 5 : Math.round(v * 4) / 4;
  const s = String(rounded).replace(".", ",");
  return ing.unit ? `${s} ${ing.unit}` : s;
}

export const firstUrl = (s: string) => (s.match(/https?:\/\/[^\s"'<>]+/) || [null])[0];
