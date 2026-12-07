"use client";

import { Minus, Plus, Shuffle, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Btn, emojiFor, PriceTag, RecipeCard } from "@/components/ui";
import { useApp, type Draft } from "@/lib/store";
import { BANK, dbFor } from "@/lib/supabase";
import { euro, recipeCost, STORES, type PriceItem, type Recipe, type Store } from "@/lib/types";

const STYLES: [string, string][] = [["Équilibré", "⚖️"], ["Healthy", "🥗"], ["Protéiné", "💪"], ["Végétarien", "🥦"], ["Rapide", "⚡"], ["Réconfortant", "🍲"], ["Sans four", "🍳"]];
const CUISINES: [string, string][] = [["Française", "🇫🇷"], ["Italienne", "🇮🇹"], ["Mexicaine", "🇲🇽"], ["Indienne", "🇮🇳"], ["Chinoise", "🇨🇳"], ["Africaine", "🌍"], ["Antillaise", "🌴"], ["Américaine", "🇺🇸"]];
const WAITING = ["Je parcours les rayons…", "Je compare les prix au kilo…", "Je compose des assiettes équilibrées…", "Je vérifie que ça rentre dans le budget…", "J'écris la liste de courses…"];
let memo: { store: Store; budget: number; list: Draft[] } | null = null;
let bankCache: Recipe[] | null = null;

// Choisit n recettes de la banque qui tiennent dans le budget, mises à l'échelle pour le nombre de personnes.
function pick(bank: Recipe[], prices: Map<string, PriceItem>, store: Store, people: number, n: number, budget: number, styles: string[]) {
  const pool = bank
    .map((r) => {
      const f = people / r.servings;
      const draft: Draft = { title: r.title, summary: r.summary, total_min: r.total_min, servings: people, difficulty: r.difficulty, steps: r.steps, image_url: r.image_url, ingredients: r.ingredients.map((i) => ({ ...i, qty: i.qty == null ? null : i.qty * f, base: i.base == null ? null : i.base * f })) };
      return { draft, cost: recipeCost(draft, prices, store)?.total || 0, fit: styles.filter((s) => r.tags?.includes(s)).length * 2 + Math.random() };
    })
    .filter((x) => x.cost > 0)
    .sort((a, b) => b.fit - a.fit);
  const out: typeof pool = [];
  let left = budget;
  const take = (x: (typeof pool)[number]) => {
    out.push(x);
    left -= x.cost;
  };
  for (const x of pool) if (out.length < n && x.cost <= (budget / n) * 1.3 && x.cost <= left) take(x);
  for (const x of [...pool].sort((a, b) => a.cost - b.cost)) if (out.length < n && !out.includes(x) && x.cost <= left) take(x);
  return out.map((x) => x.draft);
}

function Stepper({ label, value, set, min, max }: { label: string; value: number; set: (n: number) => void; min: number; max: number }) {
  return (
    <div className="flex flex-1 items-center justify-between rounded-2xl bg-card py-2 pl-4 pr-2">
      <span className="text-sm font-bold">{label}</span>
      <div className="flex items-center">
        <button aria-label={`Moins de ${label.toLowerCase()}`} disabled={value <= min} onClick={() => set(value - 1)} className="flex h-9 w-9 items-center justify-center rounded-full bg-paper disabled:opacity-30"><Minus size={15} /></button>
        <span className="display nums w-9 text-center text-lg">{value}</span>
        <button aria-label={`Plus de ${label.toLowerCase()}`} disabled={value >= max} onClick={() => set(value + 1)} className="flex h-9 w-9 items-center justify-center rounded-full bg-paper disabled:opacity-30"><Plus size={15} /></button>
      </div>
    </div>
  );
}

export default function BudgetPlanner() {
  const router = useRouter();
  const { api, setDraft, saveDraft, prices, toast } = useApp();
  const [bank, setBank] = useState<Recipe[]>(bankCache || []);
  const [store, setStore] = useState<Store>(memo?.store || "lidl");
  const [budget, setBudget] = useState(memo?.budget || 40);
  const [count, setCount] = useState(5);
  const [people, setPeople] = useState(2);
  const [styles, setStyles] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const [plan, setPlan] = useState(memo);
  const result = useRef<HTMLElement>(null);

  useEffect(() => {
    if (bankCache) return;
    dbFor(BANK).from("popote_recipes").select("*").then(({ data }) => {
      bankCache = (data as Recipe[]) || [];
      setBank(bankCache);
    });
  }, []);
  useEffect(() => {
    if (!busy) return setTick(0);
    const t = setInterval(() => setTick((n) => n + 1), 3200);
    return () => clearInterval(t);
  }, [busy]);

  function show(list: Draft[]) {
    memo = { store, budget, list };
    setPlan(memo);
    setTimeout(() => result.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }
  function fromBank() {
    const list = pick(bank, prices, store, people, count, budget, styles);
    setNote(list.length < count ? (list.length ? `Avec ${budget} € pour ${people}, je trouve ${list.length} repas dans la banque. Monte le budget ou demande à l'IA.` : "Rien dans la banque pour ce budget. Monte-le un peu ou demande à l'IA.") : "");
    if (list.length) show(list);
  }
  async function invent() {
    setBusy(true);
    setNote("");
    try {
      const { recipes } = await api({ action: "ideas", mode: "plan", store, budget, meals: Math.min(count, 10), servings: people, tags: styles.join(", ") });
      show(recipes);
      // Les photos arrivent une par une, sans bloquer l'affichage.
      (recipes as Draft[]).forEach((r) =>
        api({ action: "picture", title: r.title, summary: r.summary })
          .then(({ image_url }) => {
            r.image_url = image_url;
            setPlan((p) => (p ? { ...p, list: [...p.list] } : p));
          })
          .catch(() => {})
      );
    } catch (e: any) {
      setNote(e.message);
    }
    setBusy(false);
  }

  const total = plan ? plan.list.reduce((a, r) => a + (recipeCost(r, prices, plan.store)?.total || 0), 0) : 0;
  const basket = new Map<string, number>();
  const extras = new Set<string>();
  plan?.list.forEach((r) => r.ingredients.forEach((i) => (i.key && i.base && prices.has(i.key) ? basket.set(i.key, (basket.get(i.key) || 0) + i.base) : extras.add(i.name))));
  const lines = [...basket].map(([key, qty]) => {
    const p = prices.get(key)!;
    const cost = p.unit === "piece" ? qty * p[plan!.store] : (qty / 1000) * p[plan!.store];
    const amount = p.unit === "piece" ? `${Math.ceil(qty)}` : qty >= 1000 ? `${(qty / 1000).toFixed(1).replace(".", ",")} ${p.unit}` : `${Math.round(qty)} ${p.unit === "kg" ? "g" : "ml"}`;
    return { key, label: p.label, amount, cost };
  }).sort((a, b) => b.cost - a.cost);
  const pct = (budget / 150) * 100;

  return (
    <main className="px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <h1 className="display text-[40px]">Menus à petit prix</h1>
      <p className="mt-2 text-muted">Ton budget, ton nombre d'assiettes, et je sors les plats avec la liste de courses.</p>

      <div className="mt-5 grid grid-cols-2 gap-2 rounded-3xl bg-card p-1.5" role="group" aria-label="Magasin">
        {(Object.keys(STORES) as Store[]).map((s) => (
          <button key={s} aria-pressed={store === s} onClick={() => setStore(s)} className={`display h-12 rounded-[1.1rem] text-lg transition ${store === s ? "bg-ink text-paper" : "text-muted"}`}>{STORES[s]}</button>
        ))}
      </div>

      <section className="mt-3 rounded-3xl bg-ink p-5 text-paper">
        <div className="flex items-end justify-between">
          <label htmlFor="budget" className="text-sm font-bold text-paper/70">Budget courses</label>
          <span className="tag"><b className="display nums text-3xl">{budget} €</b></span>
        </div>
        <input id="budget" type="range" min={0} max={150} step={5} value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="mt-5 h-2 w-full cursor-pointer appearance-none rounded-full [&::-moz-range-thumb]:h-7 [&::-moz-range-thumb]:w-7 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-mustard [&::-webkit-slider-thumb]:h-7 [&::-webkit-slider-thumb]:w-7 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-mustard [&::-webkit-slider-thumb]:shadow-lg" style={{ background: `linear-gradient(90deg, #8fe3ae ${pct}%, rgba(255,255,255,0.18) ${pct}%)` }} />
        <div className="mt-1 flex justify-between text-xs font-semibold text-paper/50"><span>0 €</span><span>150 €</span></div>
        <p className="mt-3 text-sm text-paper/80">{budget ? <>Soit <b className="nums text-paper">{euro(budget / count)}</b> par repas et <b className="nums text-paper">{euro(budget / count / people)}</b> par assiette.</> : "Fais glisser pour choisir ton budget."}</p>
      </section>

      <div className="mt-3 flex gap-2">
        <Stepper label="Personnes" value={people} set={setPeople} min={1} max={6} />
        <Stepper label="Recettes" value={count} set={setCount} min={1} max={15} />
      </div>

      <h2 className="mb-2 mt-5 text-sm font-bold text-muted">Plutôt quoi ?</h2>
      <div className="flex flex-wrap gap-2">
        {STYLES.map(([name, emoji]) => {
          const on = styles.includes(name);
          return (
            <button key={name} aria-pressed={on} onClick={() => setStyles((l) => (on ? l.filter((x) => x !== name) : [...l, name]))} className={`chip flex items-center gap-1.5 rounded-full py-2 pl-2.5 pr-3.5 text-sm font-semibold transition ${on ? "bg-ink text-paper" : "bg-card"}`}>
              <span className="text-base leading-none" aria-hidden>{emoji}</span>
              {name}
            </button>
          );
        })}
      </div>

      <h2 className="mb-2 mt-5 text-sm font-bold text-muted">Quelle cuisine ?</h2>
      <div className="flex flex-wrap gap-2">
        {CUISINES.map(([name, emoji]) => {
          const on = styles.includes(name);
          return (
            <button key={name} aria-pressed={on} onClick={() => setStyles((l) => (on ? l.filter((x) => x !== name) : [...l, name]))} className={`chip flex items-center gap-1.5 rounded-full py-2 pl-2.5 pr-3.5 text-sm font-semibold transition ${on ? "bg-ink text-paper" : "bg-card"}`}>
              <span className="text-base leading-none" aria-hidden>{emoji}</span>
              {name}
            </button>
          );
        })}
      </div>

      <Btn className="mt-6" onClick={fromBank} disabled={busy || budget < 5 || !bank.length}>{budget < 5 ? "Choisis un budget" : !bank.length ? "La banque se remplit…" : `Voir mes ${count} recette${count > 1 ? "s" : ""}`}</Btn>
      <button onClick={invent} disabled={busy || budget < 5} className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-2xl font-bold text-ink disabled:opacity-40">
        <Sparkles size={17} />
        En inventer de nouvelles avec l'IA
      </button>
      {note && <p className="mt-2 rounded-2xl bg-card px-4 py-3 text-sm font-semibold text-tomato" role="alert">{note}</p>}

      {busy ? (
        <section className="mt-6" role="status">
          <p className="display pop text-xl" key={tick}>{WAITING[tick % WAITING.length]}</p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line"><div className="progress h-full w-1/3 rounded-full bg-mustard" /></div>
          <div className="mt-4 grid grid-cols-2 gap-3" aria-hidden>
            {[0, 1, 2, 3].map((i) => <div key={i} className="shimmer aspect-[4/5] rounded-[1.75rem]" />)}
          </div>
        </section>
      ) : plan && plan.list.length ? (
        <>
          <section ref={result} className="ticket-wrap mt-8 scroll-mt-4" aria-label="Résumé du panier">
            <div className="ticket">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h2 className="display text-2xl">Tes courses chez {STORES[plan.store]}</h2>
                  <p className="mt-1 text-sm text-muted">{plan.list.length} repas, budget de {plan.budget} €</p>
                </div>
                <PriceTag amount={total} big />
              </div>
              <p className={`mt-3 text-sm font-bold ${total <= plan.budget ? "text-parsley" : "text-tomato"}`}>{total <= plan.budget ? `Il te reste ${euro(plan.budget - total)}.` : `Dépassement de ${euro(total - plan.budget)} : retire un repas ou relance.`}</p>
              <ul className="mt-4 space-y-2.5">
                {lines.map((l) => (
                  <li key={l.key} className="flex items-end gap-2 text-sm">
                    <span aria-hidden>{emojiFor({ key: l.key })}</span>
                    <span className="font-semibold">{l.label}</span>
                    <span className="leader" />
                    <span className="nums text-muted">{l.amount}</span>
                    <b className="nums w-14 text-right">{euro(l.cost)}</b>
                  </li>
                ))}
              </ul>
              {extras.size > 0 && <p className="mt-3 text-xs text-muted">Non chiffrés : {[...extras].slice(0, 12).join(", ")}.</p>}
              <p className="mt-2 text-xs text-muted">Coût des quantités réellement utilisées (200 g de pâtes sur un paquet de 500 g, par exemple). À la caisse tu paies les paquets entiers, et le reste sert aux repas suivants.</p>
            </div>
          </section>

          <div className="mt-6 flex items-center justify-between">
            <h2 className="display text-2xl">Au menu</h2>
            <button onClick={fromBank} disabled={!bank.length} className="flex items-center gap-1.5 rounded-full bg-card px-3.5 py-2 text-sm font-bold disabled:opacity-40"><Shuffle size={15} />Mélanger</button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {plan.list.map((r, i) => (
              <RecipeCard key={r.title + i} store={plan.store} recipe={{ ...r, folder_id: null, favorite: false, image_url: r.image_url ?? null, source_url: null, source: null, author: null }} onClick={() => { setDraft(r); router.push("/recette/apercu"); }} />
            ))}
          </div>
          <Btn variant="mustard" className="mt-4" disabled={saving} onClick={async () => {
            setSaving(true);
            try {
              for (const r of plan.list) await saveDraft(r);
              toast(`${plan.list.length} recettes enregistrées dans « À ranger »`);
            } catch {
              toast("L'enregistrement a échoué. Réessaie.");
            }
            setSaving(false);
          }}>{saving ? "J'enregistre…" : "Enregistrer ces recettes"}</Btn>
        </>
      ) : null}
    </main>
  );
}
