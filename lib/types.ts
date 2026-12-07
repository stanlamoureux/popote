import { LIDL_RATIO, PACKS, PANTRY } from "./packs";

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
export type Store = "carrefour" | "lidl";
export const STORES: Record<Store, string> = { carrefour: "Carrefour", lidl: "Lidl" };
// carrefour / lidl : prix au kilo, au litre ou à la pièce. pack : taille du paquet vendu en rayon (g, ml ou pièces), null si vendu au poids.
export type PriceItem = { key: string; label: string; unit: "kg" | "l" | "piece"; carrefour: number; lidl: number; pack: number | null; packLabel: string; packPrice: Record<Store, number>; pantry: boolean; product: string };

// Fusionne le catalogue de la base avec les paquets relevés en magasin.
export function withPacks(rows: { key: string; label: string; unit: PriceItem["unit"]; carrefour: number | string; lidl: number | string }[]): PriceItem[] {
  return rows.map((r) => {
    const found = PACKS[r.key];
    if (!found) return { key: r.key, label: r.label, unit: r.unit, carrefour: Number(r.carrefour), lidl: Number(r.lidl), pack: null, packLabel: r.unit === "piece" ? "à la pièce" : "au poids", packPrice: { carrefour: 0, lidl: 0 }, pantry: PANTRY.has(r.key), product: "" };
    const [pack, packLabel, price, product] = found;
    const per = pack == null ? price : r.unit === "piece" ? price / pack : (price / pack) * 1000;
    const cents = (n: number) => Math.round(n * 100) / 100;
    return { key: r.key, label: r.label, unit: r.unit, carrefour: per, lidl: per * LIDL_RATIO, pack, packLabel, packPrice: { carrefour: price, lidl: cents(price * LIDL_RATIO) }, pantry: PANTRY.has(r.key), product };
  });
}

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

export const euro = (n: number) => n.toFixed(2).replace(".", ",") + "\u00a0€";

export function qtyLabel(ing: Ingredient, factor = 1) {
  if (ing.qty == null) return ing.unit || "";
  const v = ing.qty * factor;
  const rounded = v >= 20 ? Math.round(v / 5) * 5 : Math.round(v * 4) / 4;
  const s = String(rounded).replace(".", ",");
  return ing.unit ? `${s} ${ing.unit}` : s;
}

export const firstUrl = (s: string) => (s.match(/https?:\/\/[^\s"'<>]+/) || [null])[0];

// Quantité lisible : 300 g, 1,2 kg, 20 cl, 3.
export function amount(q: number, unit: PriceItem["unit"]) {
  const f = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
  if (unit === "piece") return f(Math.round(q * 2) / 2);
  if (unit === "kg") return q >= 1000 ? `${f(q / 1000)} kg` : `${q >= 20 ? Math.round(q / 5) * 5 : Math.round(q)} g`;
  return q >= 1000 ? `${f(q / 1000)} L` : q >= 100 ? `${Math.round(q / 10)} cl` : `${Math.round(q)} ml`;
}
export const shortName = (label: string) => label.split(",")[0].replace(/ \(.*\)/, "").trim();

export type Line = { key: string; label: string; unit: PriceItem["unit"]; need: number; packs: number; packLabel: string; detail: string; cost: number; used: number; left: number; pantry: boolean };

// Le ticket de caisse : on achète des paquets entiers, et on note ce qu'il reste.
// Les produits du placard (sel, huile, épices...) ne sont pas rachetés à chaque recette.
export function basket(list: Pick<Recipe, "ingredients">[], prices: Map<string, PriceItem>, store: Store) {
  const need = new Map<string, number>();
  const extras = new Set<string>();
  for (const r of list)
    for (const i of r.ingredients) {
      if (i.key && i.base && prices.has(i.key)) need.set(i.key, (need.get(i.key) || 0) + i.base);
      else if (i.name) extras.add(i.name);
    }
  const lines: Line[] = [...need].map(([key, n]) => {
    const p = prices.get(key)!;
    const each = p.unit === "piece" ? p[store] : p[store] / 1000;
    const base = { key, label: shortName(p.label), unit: p.unit, need: n, used: n * each, pantry: p.pantry };
    if (p.pack) {
      const packs = Math.max(1, Math.ceil(n / p.pack - 1e-6));
      const detail = packs === 1 ? p.packLabel : p.pack === 1 ? `${packs} ${p.packLabel.replace(/^1 /, "")}s` : `${packs} × ${p.packLabel}`;
      return { ...base, packs, packLabel: p.packLabel, detail, cost: packs * p.packPrice[store], left: Math.max(0, packs * p.pack - n) };
    }
    const q = p.unit === "piece" ? Math.ceil(n - 1e-6) : n;
    return { ...base, packs: 0, packLabel: p.packLabel, detail: p.unit === "piece" ? `${q} pièce${q > 1 ? "s" : ""}` : `${amount(q, p.unit)}, au poids`, cost: q * each, left: 0 };
  });
  const buy = lines.filter((l) => !l.pantry).sort((a, b) => b.cost - a.cost);
  const pantry = lines.filter((l) => l.pantry);
  const sum = (l: Line[], k: "cost" | "used") => l.reduce((a, x) => a + x[k], 0);
  return {
    buy,
    pantry,
    total: sum(buy, "cost"),
    used: sum(lines, "used"),
    pantryUsed: sum(pantry, "used"),
    leftovers: buy.filter((l) => l.packs > 0 && l.left >= (prices.get(l.key)!.pack || 0) * 0.15),
    extras: [...extras],
    priced: lines.length,
  };
}
export type Basket = ReturnType<typeof basket>;

// Prix à la caisse d'une seule recette, ramené à l'assiette.
export function checkout(r: Pick<Recipe, "ingredients" | "servings">, prices: Map<string, PriceItem>, store: Store) {
  const b = basket([r], prices, store);
  if (!b.buy.length || b.priced < r.ingredients.length / 2) return null;
  return { ...b, perServing: b.total / Math.max(1, r.servings) };
}

// Les plats de la banque que les restes permettent presque de faire.
export function suggest(leftovers: Line[], bank: Recipe[], prices: Map<string, PriceItem>, skip: string[] = []) {
  const left = new Map(leftovers.map((l) => [l.key, l.left]));
  return bank
    .filter((r) => !skip.includes(r.title))
    .map((r) => {
      const main = r.ingredients.filter((i) => i.key && i.base && prices.has(i.key) && !prices.get(i.key)!.pantry);
      const hit = main.filter((i) => (left.get(i.key!) || 0) >= i.base! * 0.8);
      const miss = main.filter((i) => !hit.includes(i));
      return { recipe: r, hit: hit.length, missing: miss.map((i) => shortName(prices.get(i.key!)!.label).toLowerCase()) };
    })
    .filter((x) => x.hit >= 2 || (x.hit >= 1 && x.missing.length <= 2))
    .sort((a, b) => b.hit - a.hit || a.missing.length - b.missing.length)
    .slice(0, 3);
}

// "350 g de riz", "4 oeufs" : un reste en toutes lettres.
export function leftText(l: Line) {
  const name = l.label.toLowerCase();
  if (l.unit !== "piece") return `${amount(l.left, l.unit)} ${/^[aeiouyhéèœ]/.test(name) ? "d'" : "de "}${name}`;
  return `${amount(l.left, l.unit)} ${name}${l.left >= 2 && !/[sx]$/.test(name) && !name.includes(" ") ? "s" : ""}`;
}
