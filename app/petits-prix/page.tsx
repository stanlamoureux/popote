"use client";

import { ListChecks, Minus, Plus, RefreshCw, Shuffle, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useEffect, useRef, useState } from "react";
import { DietPicker } from "@/components/Diet";
import { Btn, emojiFor, RecipeCard, Sheet } from "@/components/ui";
import { PRICES_DATE } from "@/lib/packs";
import { banList, banned, parseWish } from "@/lib/prefs";
import { pick, replacement, scaled } from "@/lib/plan";
import { useApp, type Draft } from "@/lib/store";
import { amount, basket, euro, leftText, STORES, suggest, type Store } from "@/lib/types";

const STYLES: [string, string][] = [["Équilibré", "⚖️"], ["Healthy", "🥗"], ["Protéiné", "💪"], ["Végétarien", "🥦"], ["Rapide", "⚡"], ["Réconfortant", "🍲"], ["Sans four", "🍳"]];
const CUISINES: [string, string][] = [["Française", "🇫🇷"], ["Italienne", "🇮🇹"], ["Mexicaine", "🇲🇽"], ["Indienne", "🇮🇳"], ["Chinoise", "🇨🇳"], ["Africaine", "🌍"], ["Antillaise", "🌴"], ["Américaine", "🇺🇸"]];
const WAITING = ["Je parcours les rayons…", "Je compare les prix au kilo…", "Je compose des assiettes équilibrées…", "Je vérifie que ça rentre dans le budget…", "J'écris la liste de courses…"];
function Stepper({ label, value, set, min, max }: { label: string; value: number; set: (n: number) => void; min: number; max: number }) {
  return (
    <div className="flex min-w-0 flex-1 items-center justify-between rounded-2xl bg-card py-2 pl-3.5 pr-1.5">
      <span className="text-[13px] font-bold">{label}</span>
      <div className="flex items-center">
        <button aria-label={`Moins de ${label.toLowerCase()}`} disabled={value <= min} onClick={() => set(value - 1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-paper disabled:opacity-30"><Minus size={15} /></button>
        <span className="nums w-7 text-center text-base font-extrabold">{value}</span>
        <button aria-label={`Plus de ${label.toLowerCase()}`} disabled={value >= max} onClick={() => set(value + 1)} className="flex h-8 w-8 items-center justify-center rounded-full bg-paper disabled:opacity-30"><Plus size={15} /></button>
      </div>
    </div>
  );
}

export default function BudgetPlanner() {
  const router = useRouter();
  const { api, bank, ban, prefs, menu: kept, setMenu: setPlan, setPriceEdit, setDraft, saveDraft, prices, shop, setShop, shopping, startShopping, toast } = useApp();
  const [wish, setWish] = useState("");
  const [diet, setDiet] = useState(false);
  const [maxMin, setMaxMin] = useState(0);
  // Les plats assez rapides pour le temps choisi, du plus court au plus long quand un temps est fixé.
  const asked = useMemo(() => parseWish(wish), [wish]);
  const quick = useMemo(() => {
    const extra = banList(asked);
    return bank.filter((r) => (!maxMin || (r.total_min || 999) <= maxMin) && !banned(r, extra));
  }, [bank, maxMin, asked]);
  const store = shop;
  const setStore = setShop;
  const [budget, setBudget] = useState(kept?.budget || 40);
  const [count, setCount] = useState(5);
  const [people, setPeople] = useState(2);
  const [styles, setStyles] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  // Un menu composé avant un changement d'exclusions est nettoyé à l'affichage.
  const plan = useMemo(() => (kept ? { ...kept, list: kept.list.filter((r) => !banned(r, ban)) } : kept), [kept, ban]);
  const result = useRef<HTMLElement>(null);
  const latest = useRef(kept);
  latest.current = kept;

  useEffect(() => {
    if (!busy) return setTick(0);
    const t = setInterval(() => setTick((n) => n + 1), 3200);
    return () => clearInterval(t);
  }, [busy]);

  function show(list: Draft[]) {
    setPlan({ store, budget, list });
    setTimeout(() => result.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  }
  const wanted = asked.count || count;
  function fromBank() {
    const list = pick(quick, prices, store, people, wanted, budget, styles);
    if (maxMin) list.sort((a, b) => (a.total_min || 0) - (b.total_min || 0));
    setNote(list.length < wanted ? (list.length ? `Avec ${budget} € pour ${people}, je trouve ${list.length} repas dans la banque. Monte le budget ou demande à l'IA.` : maxMin ? "Rien d'aussi rapide dans la banque pour ce budget. Allonge le temps ou demande à l'IA." : "Rien dans la banque pour ce budget. Monte-le un peu ou demande à l'IA.") : "");
    if (list.length) show(list);
  }
  async function invent() {
    setBusy(true);
    setNote("");
    try {
      const { recipes } = await api({ action: "ideas", mode: "plan", store, budget, meals: Math.min(wanted, 10), servings: people, tags: styles.join(", "), wish: [maxMin ? `chaque recette prend ${maxMin} minutes maximum, préparation et cuisson comprises` : "", wish.trim()].filter(Boolean).join(". ") || undefined, avoid: plan?.list.map((r) => r.title) });
      show(recipes);
      // Les photos arrivent une par une, sans bloquer l'affichage.
      (recipes as Draft[]).forEach((r) =>
        api({ action: "picture", title: r.title, summary: r.summary })
          .then(({ image_url }) => {
            r.image_url = image_url;
            if (latest.current) setPlan({ ...latest.current, list: [...latest.current.list] });
          })
          .catch(() => {})
      );
    } catch (e: any) {
      setNote(e.message);
    }
    setBusy(false);
  }

  // Remplace un plat par un autre de la banque, en restant dans le budget.
  function swap(i: number) {
    if (!plan) return;
    const next = replacement(plan.list, i, quick, prices, store, plan.budget, styles);
    if (!next) return toast("Plus d'autre plat dans la banque. Demande à l'IA.");
    const list = [...plan.list];
    list[i] = next;
    setPlan({ ...plan, list });
  }
  const b = plan ? basket(plan.list, prices, store) : null;
  const total = b?.total || 0;
  const more = b ? suggest(b.leftovers, bank, prices, plan!.list.map((r) => r.title)) : [];
  const join = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} et ${a[a.length - 1]}` : a[0] || "");
  const pct = (budget / 150) * 100;

  return (
    <main className="px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <h1 className="display text-[34px]">Mon menu de la semaine</h1>
      {shopping && (
        <Link href="/courses" className="mt-3 flex items-center gap-3 rounded-2xl bg-[#e6f2ea] px-4 py-3 text-[#1f4d33]">
          <ListChecks size={20} />
          <span className="flex-1 text-sm font-bold">Ma liste de courses : {shopping.done.filter((k) => shopping.lines.some((l) => l.key === k && !l.pantry)).length} sur {shopping.lines.filter((l) => !l.pantry).length} cochés</span>
          <span className="text-sm font-extrabold">Ouvrir</span>
        </Link>
      )}
      <p className="mt-2 text-muted">Ton budget, ton nombre d'assiettes, et je sors les plats avec le ticket de caisse, paquet par paquet.</p>

      <div className="mt-5 grid grid-cols-2 gap-2 rounded-3xl bg-card p-1.5" role="group" aria-label="Magasin">
        {(Object.keys(STORES) as Store[]).map((s) => (
          <button key={s} aria-pressed={store === s} onClick={() => setStore(s)} className={`display h-12 rounded-[1.1rem] text-lg transition ${store === s ? "bg-ink text-paper" : "text-muted"}`}>{STORES[s]}</button>
        ))}
      </div>

      <section className="mt-3 rounded-3xl bg-ink p-5 text-paper">
        <div className="flex items-end justify-between">
          <label htmlFor="budget" className="text-sm font-bold text-paper/70">Budget courses</label>
          <b className="nums text-[34px] font-extrabold leading-none tracking-tight text-[#8fe3ae]">{budget} €</b>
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

      <button onClick={() => setDiet(true)} className="mt-5 flex w-full items-center gap-3 rounded-2xl bg-[#e6f2ea] px-4 py-3 text-left text-[#1f4d33]">
        <span className="min-w-0 flex-1 text-sm font-bold">{ban.labels.length ? `Sans ${ban.labels.join(", ")}` : "Un ingrédient que tu ne manges pas ?"}</span>
        <span className="shrink-0 text-sm font-extrabold">{ban.labels.length ? "Modifier" : "Exclure"}</span>
      </button>
      <Sheet open={diet} onClose={() => setDiet(false)} title="Ce que je ne mange pas">
        <div className="max-h-[52dvh] overflow-y-auto pb-1"><DietPicker /></div>
        <Btn variant="mustard" className="mt-4" onClick={() => { setDiet(false); toast(ban.labels.length ? "Exclusions enregistrées" : "Aucune exclusion"); }}>Enregistrer</Btn>
      </Sheet>

      <h2 className="mb-2 mt-5 text-sm font-bold text-muted">Combien de temps en cuisine ?</h2>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Temps de cuisine maximum">
        {[0, 15, 30, 45, 60].map((m) => (
          <button key={m} aria-pressed={maxMin === m} onClick={() => setMaxMin(m)} className={`rounded-full px-3.5 py-2 text-sm font-bold transition ${maxMin === m ? "bg-ink text-white" : "bg-card"}`}>{m ? `${m} min max` : "Peu importe"}</button>
        ))}
      </div>

      <h2 className="mb-2 mt-5 text-sm font-bold text-muted">Une demande pour l'IA ?</h2>
      <textarea value={wish} onChange={(e) => setWish(e.target.value)} rows={2} maxLength={400} aria-label="Ce que tu veux de différent" placeholder="Sans porc, plus de légumes, un plat de fête le samedi, pas de poisson…" className="w-full rounded-2xl bg-card px-4 py-3 text-[15px] font-medium outline-none placeholder:text-muted/80 focus:ring-2 focus:ring-ink" />

      {wish.trim() && (
        <p className="mt-2 rounded-2xl bg-[#e6f2ea] px-4 py-2.5 text-[13px] font-bold text-[#1f4d33]">
          Compris : {[wanted !== count ? `${wanted} recettes` : "", ...banList(asked).labels.map((l) => `sans ${l}`)].filter(Boolean).join(", ") || "je transmets ta demande telle quelle à l'IA"}.
        </p>
      )}
      {wish.trim() ? (
        <>
          <Btn variant="mustard" className="mt-4" onClick={invent} disabled={busy || budget < 5}><Sparkles size={18} />{budget < 5 ? "Choisis un budget" : "Composer selon ma demande"}</Btn>
          <button onClick={fromBank} disabled={busy || budget < 5 || !bank.length} className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-2xl font-bold text-ink disabled:opacity-40">Ou piocher {wanted} plat{wanted > 1 ? "s" : ""} dans la banque, tout de suite</button>
        </>
      ) : (
        <>
          <Btn className="mt-6" onClick={fromBank} disabled={busy || budget < 5 || !bank.length}>{budget < 5 ? "Choisis un budget" : !bank.length ? "La banque se remplit…" : `Voir mes ${wanted} recette${wanted > 1 ? "s" : ""}`}</Btn>
          <button onClick={invent} disabled={busy || budget < 5} className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-2xl font-bold text-ink disabled:opacity-40">
            <Sparkles size={17} />
            En inventer de nouvelles avec l'IA
          </button>
        </>
      )}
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
                  <h2 className="display text-[22px]">Ticket {STORES[store]}</h2>
                  <p className="mt-1 text-sm font-medium text-muted">{plan.list.length} repas, budget de {plan.budget} €</p>
                </div>
                <span className="nums shrink-0 text-[26px] font-extrabold tracking-tight">{euro(total)}</span>
              </div>
              <p className={`mt-3 rounded-2xl px-3.5 py-2.5 text-sm font-bold ${total <= plan.budget ? "bg-[#e6f2ea] text-[#1f4d33]" : "bg-card text-tomato"}`}>{total <= plan.budget ? `Il te reste ${euro(plan.budget - total)} sur ton budget.` : `Dépassement de ${euro(total - plan.budget)} : retire un repas ou relance.`}</p>
              <ul className="mt-4 space-y-2.5">
                {b!.buy.map((l) => (
                  <li key={l.key}>
                    <button onClick={() => setPriceEdit(l.key)} aria-label={`Modifier le prix : ${l.label}`} className="flex w-full items-baseline gap-2 text-left text-sm">
                      <span aria-hidden>{emojiFor({ key: l.key })}</span>
                      <span className="shrink-0 font-bold">{l.label}</span>
                      <span className="min-w-0 truncate font-medium text-muted">{l.detail}</span>
                      <span className="leader" />
                      <b className={`nums shrink-0 underline decoration-dotted underline-offset-4 ${prefs.prices[l.key] > 0 ? "text-mustard" : ""}`}>{euro(l.cost)}</b>
                    </button>
                  </li>
                ))}
              </ul>
              {b!.leftovers.length > 0 && (
                <p className="mt-4 rounded-2xl bg-[#e6f2ea] px-3.5 py-3 text-[13px] font-semibold leading-snug text-[#1f4d33]">
                  À la fin il te reste {join(b!.leftovers.slice(0, 6).map(leftText))}{b!.leftovers.length > 6 ? ", et quelques fonds de paquets" : ""}.
                </p>
              )}
              <p className="mt-3 text-xs leading-relaxed text-muted">
                Un prix différent en rayon ? Touche-le pour le corriger. Paquets entiers, comme à la caisse.
                {b!.pantry.length > 0 && <> Du placard, non compté : {join(b!.pantry.map((l) => l.label.toLowerCase()))}.</>}
                {b!.extras.length > 0 && <> Non chiffrés : {b!.extras.slice(0, 10).join(", ")}.</>}
                {store === "carrefour" ? <> Prix relevés sur carrefour.fr le {PRICES_DATE}.</> : <> Lidl ne publie pas ses prix en ligne : estimation à 10 % sous Carrefour.</>}
              </p>
            </div>
          </section>

          <div className="mt-6 flex items-center justify-between">
            <h2 className="display text-2xl">Au menu</h2>
            <button onClick={fromBank} disabled={!bank.length} className="flex items-center gap-1.5 rounded-full bg-card px-3.5 py-2 text-sm font-bold disabled:opacity-40"><Shuffle size={15} />Mélanger</button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-5">
            {plan.list.map((r, i) => (
              <div key={r.title + i}>
                <RecipeCard store={store} recipe={{ ...r, folder_id: null, favorite: false, image_url: r.image_url ?? null, source_url: null, source: null, author: null }} onClick={() => { setDraft(r); router.push("/recette/apercu"); }} />
                <div className="mt-2 flex gap-1.5">
                  <button onClick={() => swap(i)} className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full bg-card text-[13px] font-bold active:scale-95"><RefreshCw size={13} strokeWidth={2.6} />Autre plat</button>
                  <button onClick={() => setPlan({ ...plan, list: plan.list.filter((_, n) => n !== i) })} aria-label={`Retirer ${r.title}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card active:scale-95"><X size={15} strokeWidth={2.6} /></button>
                </div>
              </div>
            ))}
          </div>
          <Btn variant="mustard" className="mt-5" disabled={saving} onClick={async () => {
            setSaving(true);
            try {
              for (const r of plan.list) await saveDraft(r);
              startShopping(store, plan.list.map((r) => r.title), b!);
              toast("Menu validé, recettes enregistrées");
              router.push("/courses");
            } catch {
              toast("L'enregistrement a échoué. Réessaie.");
            }
            setSaving(false);
          }}><ListChecks size={20} />{saving ? "J'enregistre…" : "Valider et faire mes courses"}</Btn>
          <p className="mt-2 text-center text-xs font-medium text-muted">Les recettes vont dans « À ranger » et la liste de courses se coche au magasin.</p>
          {more.length > 0 && (
            <section className="mt-8">
              <h2 className="display text-2xl">Avec les restes</h2>
              <p className="mt-1 text-sm font-medium text-muted">Des plats de plus, presque sans racheter.</p>
              <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-5">
                {more.map(({ recipe: r, missing }) => (
                  <RecipeCard key={r.id} recipe={r} note={missing.length ? `Il manque ${join(missing.slice(0, 3))}` : "Tu as déjà tout"} onClick={() => { setDraft(scaled(r, plan.list[0]?.servings || 2)); router.push("/recette/apercu"); }} />
                ))}
              </div>
            </section>
          )}
        </>
      ) : null}
    </main>
  );
}
