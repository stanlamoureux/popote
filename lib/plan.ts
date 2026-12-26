import type { Draft } from "./store";
import { basket, type PriceItem, type Recipe, type Store } from "./types";

// Une recette de la banque, mise à l'échelle pour le nombre de personnes.
export function scaled(r: Recipe, people = r.servings): Draft {
  const f = people / r.servings;
  return { title: r.title, summary: r.summary, total_min: r.total_min, servings: people, difficulty: r.difficulty, steps: r.steps, image_url: r.image_url, ingredients: r.ingredients.map((i) => ({ ...i, qty: i.qty == null ? null : i.qty * f, base: i.base == null ? null : i.base * f })) };
}

// Choisit n recettes de la banque dont le ticket de caisse commun tient dans le budget.
// Les paquets entamés servent à plusieurs plats : c'est ce qui fait baisser la note.
export function pick(bank: Recipe[], prices: Map<string, PriceItem>, store: Store, people: number, n: number, budget: number, styles: string[], rand = Math.random) {
  const pool = bank
    .map((r) => ({ draft: scaled(r, people), fit: styles.filter((s) => r.tags?.includes(s)).length * 2 + rand() }))
    .filter((x) => x.draft.ingredients.some((i) => i.key && i.base))
    .sort((a, b) => b.fit - a.fit);
  const out: Draft[] = [];
  let total = 0;
  const tryAdd = (d: Draft, cap: number) => {
    if (out.length >= n || out.includes(d)) return;
    const t = basket([...out, d], prices, store).total;
    if (t <= budget && t - total <= cap) {
      out.push(d);
      total = t;
    }
  };
  for (const x of pool) tryAdd(x.draft, (budget / n) * 1.5);
  for (const x of pool) tryAdd(x.draft, Infinity);
  return out;
}

// Un autre plat de la banque à la place du numéro i, en restant dans le budget.
export function replacement(list: Draft[], i: number, bank: Recipe[], prices: Map<string, PriceItem>, store: Store, budget: number, styles: string[] = []) {
  const rest = list.filter((_, n) => n !== i);
  const pool = bank
    .filter((r) => !list.some((x) => x.title === r.title))
    .map((r) => ({ d: scaled(r, list[i]?.servings || 2), fit: styles.filter((t) => r.tags?.includes(t)).length * 2 + Math.random() }))
    .sort((x, y) => y.fit - x.fit);
  return (pool.find((x) => basket([...rest, x.d], prices, store).total <= budget) || pool[0])?.d || null;
}
