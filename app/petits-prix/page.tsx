"use client";

import { Minus, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Btn, Chip, emojiFor, PriceTag, RecipeCard, Simmer } from "@/components/ui";
import { useApp, type Draft } from "@/lib/store";
import { euro, recipeCost, STORES, type Store } from "@/lib/types";

const STYLES = ["Équilibré", "Healthy", "Protéiné", "Végétarien", "Rapide", "Réconfortant", "Sans four"];
const FORMULAS = [10, 15, 20];
let memo: { store: Store; budget: number; list: Draft[] } | null = null;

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
  const [store, setStore] = useState<Store>(memo?.store || "lidl");
  const [budget, setBudget] = useState(memo?.budget || 50);
  const [meals, setMeals] = useState(5);
  const [people, setPeople] = useState(2);
  const [styles, setStyles] = useState<string[]>(["Équilibré"]);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [plan, setPlan] = useState(memo);
  const perMeal = budget / meals;
  const result = useRef<HTMLElement>(null);
  const fresh = useRef(false);
  useEffect(() => {
    if (fresh.current && plan) result.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    fresh.current = false;
  }, [plan]);

  async function compose() {
    setBusy(true);
    setError("");
    try {
      const { recipes } = await api({ action: "ideas", mode: "plan", store, budget, meals, servings: people, tags: styles.join(", ") });
      memo = { store, budget, list: recipes };
      fresh.current = true;
      setPlan(memo);
    } catch (e: any) {
      setError(e.message);
    }
    setBusy(false);
  }

  const costs = plan ? plan.list.map((r) => recipeCost(r, prices, plan.store)?.total || 0) : [];
  const total = costs.reduce((a, b) => a + b, 0);
  const basket = new Map<string, number>();
  const extras = new Set<string>();
  plan?.list.forEach((r) => r.ingredients.forEach((i) => (i.key && i.base && prices.has(i.key) ? basket.set(i.key, (basket.get(i.key) || 0) + i.base) : extras.add(i.name))));
  const lines = [...basket].map(([key, qty]) => {
    const p = prices.get(key)!;
    const cost = p.unit === "piece" ? qty * p[plan!.store] : (qty / 1000) * p[plan!.store];
    const amount = p.unit === "piece" ? `${Math.ceil(qty)}` : qty >= 1000 ? `${(qty / 1000).toFixed(1).replace(".", ",")} ${p.unit}` : `${Math.round(qty)} ${p.unit === "kg" ? "g" : "ml"}`;
    return { key, label: p.label, amount, cost };
  }).sort((a, b) => b.cost - a.cost);

  return (
    <main className="px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <h1 className="display text-[40px]">Menus à petit prix</h1>
      <p className="mt-2 text-muted">Donne ton budget courses, je compose la semaine et la liste à acheter.</p>

      <div className="mt-5 grid grid-cols-2 gap-2 rounded-3xl bg-card p-1.5" role="group" aria-label="Magasin">
        {(Object.keys(STORES) as Store[]).map((s) => (
          <button key={s} aria-pressed={store === s} onClick={() => setStore(s)} className={`display h-12 rounded-[1.1rem] text-lg transition ${store === s ? "bg-ink text-paper" : "text-muted"}`}>{STORES[s]}</button>
        ))}
      </div>

      <section className="mt-3 rounded-3xl bg-ink p-5 text-paper">
        <div className="flex items-end justify-between">
          <label htmlFor="budget" className="text-sm font-bold text-paper/70">Budget de la semaine</label>
          <span className="tag"><b className="display nums text-3xl">{budget} €</b></span>
        </div>
        <input id="budget" type="range" min={10} max={150} step={5} value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="mt-5 h-2 w-full cursor-pointer appearance-none rounded-full [&::-moz-range-thumb]:h-7 [&::-moz-range-thumb]:w-7 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-mustard [&::-webkit-slider-thumb]:h-7 [&::-webkit-slider-thumb]:w-7 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-mustard [&::-webkit-slider-thumb]:shadow-lg" style={{ background: `linear-gradient(90deg, #ffce2e ${((budget - 10) / 140) * 100}%, rgba(241,238,246,0.2) ${((budget - 10) / 140) * 100}%)` }} />
        <div className="mt-1 flex justify-between text-xs font-semibold text-paper/50"><span>10 €</span><span>150 €</span></div>
        <p className="mt-3 text-sm text-paper/80">Soit <b className="nums text-paper">{euro(perMeal)}</b> par repas et <b className="nums text-paper">{euro(perMeal / people)}</b> par personne.</p>
      </section>

      <div className="mt-3 flex gap-2">
        <Stepper label="Repas" value={meals} set={setMeals} min={2} max={10} />
        <Stepper label="Personnes" value={people} set={setPeople} min={1} max={6} />
      </div>

      <h2 className="mb-2 mt-5 text-sm font-bold text-muted">Formules pour 2</h2>
      <div className="flex gap-2">
        {FORMULAS.map((f) => {
          const on = people === 2 && Math.abs(perMeal - f) < 0.01;
          return (
            <button key={f} aria-pressed={on} onClick={() => { setPeople(2); setBudget(Math.min(150, f * meals)); if (f * meals > 150) setMeals(Math.floor(150 / f)); }} className={`flex-1 rounded-2xl px-2 py-3 text-center transition ${on ? "bg-mustard" : "bg-card"}`}>
              <span className="display nums block text-xl">{f} €</span>
              <span className="text-xs font-semibold text-muted">le repas</span>
            </button>
          );
        })}
      </div>

      <h2 className="mb-2 mt-5 text-sm font-bold text-muted">Plutôt quoi ?</h2>
      <div className="flex flex-wrap gap-2">
        {STYLES.map((m) => <Chip key={m} on={styles.includes(m)} onClick={() => setStyles((l) => (l.includes(m) ? l.filter((x) => x !== m) : [...l, m]))}>{m}</Chip>)}
      </div>

      <Btn className="mt-6" onClick={compose} disabled={busy}>Composer mes {meals} repas</Btn>
      {error && <p className="mt-3 rounded-2xl bg-card px-4 py-3 text-sm font-semibold text-tomato" role="alert">{error}</p>}

      {busy ? (
        <Simmer label={`Je fais les comptes chez ${STORES[store]}…`} />
      ) : plan && plan.list.length ? (
        <>
          <section ref={result} className="ticket-wrap mt-8 scroll-mt-4" aria-label="Résumé du panier">
            <div className="ticket">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <h2 className="display text-2xl">Ta semaine chez {STORES[plan.store]}</h2>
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
              <p className="mt-2 text-xs text-muted">Prix estimés au prorata des quantités utilisées, pas des relevés en rayon.</p>
            </div>
          </section>

          <div className="mt-6 grid grid-cols-2 gap-3">
            {plan.list.map((r, i) => (
              <RecipeCard key={i} store={plan.store} recipe={{ ...r, folder_id: null, favorite: false, image_url: null, source_url: null, source: null, author: null }} onClick={() => { setDraft(r); router.push("/recette/apercu"); }} />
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
          }}>{saving ? "J'enregistre…" : "Enregistrer toute la semaine"}</Btn>
        </>
      ) : null}
    </main>
  );
}
