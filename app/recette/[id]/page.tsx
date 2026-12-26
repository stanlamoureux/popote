"use client";

import { Check, ChevronLeft, ChevronRight, Ellipsis, ExternalLink, FolderInput, Heart, ImagePlus, Minus, Play, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Btn, Cover, emojiFor, Sheet, Simmer } from "@/components/ui";
import { PRICES_DATE } from "@/lib/packs";
import { banned } from "@/lib/prefs";
import { scaled } from "@/lib/plan";
import { useApp } from "@/lib/store";
import { amount, basket, euro, leftText, qtyLabel, STORES, suggest, type Ingredient, type Recipe, type Store } from "@/lib/types";

const round = "flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-[0_14px_30px_-16px_rgba(22,24,29,0.5)] active:scale-95";
const TABS = ["Ticket", "Ingrédients", "Étapes"] as const;
const list = (a: string[]) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} et ${a[a.length - 1]}` : a[0] || "");

// Repère une durée dans une étape ("20 minutes", "1 h", "30 secondes") pour proposer un minuteur.
function duration(step: string) {
  const m = step.match(/(\d+)\s*(heures?|h|minutes?|min|secondes?|sec)\b/i);
  if (!m) return 0;
  const n = parseInt(m[1]);
  return /^h/i.test(m[2]) ? n * 3600 : /^m/i.test(m[2]) ? n * 60 : n;
}
const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
function ring() {
  navigator.vibrate?.([300, 150, 300, 150, 300]);
  try {
    const a = new AudioContext();
    const o = a.createOscillator();
    o.connect(a.destination);
    o.frequency.value = 880;
    o.start();
    o.stop(a.currentTime + 0.8);
  } catch {}
}

type Brief = { recipe: Pick<Recipe, "title" | "image_url" | "ingredients" | "total_min" | "difficulty">; factor: number; servings: number };

function Cook({ steps, title, brief, onClose }: { steps: string[]; title: string; brief: Brief; onClose: () => void }) {
  const [i, setI] = useState(-1);
  const [ready, setReady] = useState<Set<number>>(new Set());
  const [timers, setTimers] = useState<Record<number, { left: number; on: boolean }>>({});
  useEffect(() => {
    let lock: { release: () => void } | undefined;
    (navigator as any).wakeLock?.request("screen").then((l: any) => (lock = l)).catch(() => {});
    document.body.style.overflow = "hidden";
    const tick = setInterval(
      () =>
        setTimers((m) => {
          const next = { ...m };
          let moved = false;
          for (const k in next)
            if (next[k].on && next[k].left > 0) {
              next[k] = { ...next[k], left: next[k].left - 1 };
              moved = true;
              if (next[k].left === 0) ring();
            }
          return moved ? next : m;
        }),
      1000
    );
    return () => {
      lock?.release();
      clearInterval(tick);
      document.body.style.overflow = "";
    };
  }, []);
  const waits = steps.filter((x) => duration(x) > 0).length;
  if (i < 0)
    return (
      <div className="fade fixed inset-0 z-[60] mx-auto flex w-full max-w-[480px] flex-col bg-ink text-white">
        <div className="relative h-[34%] shrink-0">
          <Cover recipe={brief.recipe} className="h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-transparent" />
          <button onClick={onClose} aria-label="Fermer" className="absolute right-5 top-[max(1.25rem,env(safe-area-inset-top))] flex h-10 w-10 items-center justify-center rounded-full bg-white text-ink"><X size={18} /></button>
          <div className="absolute inset-x-6 bottom-3">
            <p className="text-sm font-bold text-[#8fe3ae]">👨‍🍳 Le chef est prêt</p>
            <h2 className="display mt-1 text-[26px] leading-tight">{title}</h2>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-6 pb-4 pt-3">
          <div className="flex flex-wrap gap-2 text-[13px] font-bold">
            {brief.recipe.total_min ? <span className="rounded-full bg-white/10 px-3 py-1.5">{brief.recipe.total_min} min</span> : null}
            <span className="rounded-full bg-white/10 px-3 py-1.5">{steps.length} étapes</span>
            {waits > 0 && <span className="rounded-full bg-white/10 px-3 py-1.5">{waits} minuteur{waits > 1 ? "s" : ""}</span>}
            <span className="rounded-full bg-white/10 px-3 py-1.5">{brief.servings} pers.</span>
          </div>
          <h3 className="mt-5 text-sm font-bold text-white/60">Sors tout sur le plan de travail</h3>
          <ul className="mt-2 space-y-1.5">
            {brief.recipe.ingredients.map((ing, n) => {
              const on = ready.has(n);
              return (
                <li key={n}>
                  <button aria-pressed={on} onClick={() => setReady((d) => { const s = new Set(d); on ? s.delete(n) : s.add(n); return s; })} className={`flex w-full items-center gap-3 rounded-2xl bg-white/[0.07] px-3 py-2.5 text-left transition ${on ? "opacity-50" : ""}`}>
                    <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-[#8fe3ae] bg-[#8fe3ae] text-ink" : "border-white/30"}`}>{on && <Check size={14} strokeWidth={3} />}</span>
                    <span className="text-lg" aria-hidden>{emojiFor(ing)}</span>
                    <span className={`min-w-0 flex-1 truncate font-semibold ${on ? "line-through" : ""}`}>{ing.name}</span>
                    <span className="nums shrink-0 text-sm text-white/60">{qtyLabel(ing, brief.factor)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-sm text-white/60">L'écran reste allumé pendant que tu cuisines. Tu avances étape par étape, et les minuteurs se lancent d'un doigt.</p>
        </div>
        <div className="px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-2">
          <Btn variant="mustard" className="h-16" onClick={() => setI(0)}><Play size={18} strokeWidth={2.6} className="fill-white" />{ready.size >= brief.recipe.ingredients.length ? "Tout est prêt, c'est parti" : "C'est parti"}</Btn>
        </div>
      </div>
    );
  const last = i === steps.length - 1;
  const total = duration(steps[i]);
  const t = timers[i] || { left: total, on: false };
  const others = Object.entries(timers).filter(([k, v]) => Number(k) !== i && v.on && v.left > 0);
  return (
    <div className="fade fixed inset-0 z-[60] mx-auto flex w-full max-w-[480px] flex-col bg-ink px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] text-paper">
      <div className="flex items-center justify-between gap-4">
        <p className="truncate text-sm font-semibold text-paper/60">{title}</p>
        <button onClick={onClose} aria-label="Quitter le mode cuisine" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-paper/10"><X size={18} /></button>
      </div>
      <div className="mt-4 flex gap-1.5">
        {steps.map((_, n) => <button key={n} aria-label={`Aller à l'étape ${n + 1}`} onClick={() => setI(n)} className={`h-2 flex-1 rounded-full ${n <= i ? "bg-mustard" : "bg-paper/15"}`} />)}
      </div>
      {others.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {others.map(([k, v]) => <button key={k} onClick={() => setI(Number(k))} className="nums rounded-full bg-paper/10 px-3 py-1.5 text-sm font-bold">Étape {Number(k) + 1} : {clock(v.left)}</button>)}
        </div>
      )}
      <div className="flex flex-1 flex-col justify-center overflow-y-auto py-6" key={i}>
        <p className="display nums text-mustard">Étape {i + 1} sur {steps.length}</p>
        <p className="pop mt-4 text-[26px] font-semibold leading-snug">{steps[i]}</p>
        {total > 0 && (
          <div className="mt-6 rounded-3xl bg-paper/10 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="display nums text-5xl">{clock(t.left)}</span>
              {t.left > 0 ? (
                <button onClick={() => setTimers((m) => ({ ...m, [i]: { left: t.left, on: !t.on } }))} className="display rounded-2xl bg-mustard px-4 py-3 text-ink">{t.on ? "Pause" : t.left === total ? "Lancer le minuteur" : "Reprendre"}</button>
              ) : (
                <span className="display text-xl text-mustard">C'est prêt</span>
              )}
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-paper/15"><div className="h-full rounded-full bg-mustard transition-all" style={{ width: `${(1 - t.left / total) * 100}%` }} /></div>
            <div className="mt-3 flex justify-between text-sm text-paper/70">
              <span>Tu peux passer à la suite sans attendre, il continue.</span>
              {t.left < total && <button className="font-bold underline" onClick={() => setTimers((m) => ({ ...m, [i]: { left: total, on: false } }))}>Remettre à zéro</button>}
            </div>
          </div>
        )}
      </div>
      <div className="flex gap-3">
        <button onClick={() => setI(i - 1)} aria-label={i ? "Étape précédente" : "Retour à la préparation"} className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-paper/10 disabled:opacity-30"><ChevronLeft size={26} /></button>
        <Btn variant="mustard" className="h-16" onClick={() => (last ? onClose() : setI(i + 1))}>{last ? "C'est prêt" : "Étape suivante"}{!last && <ChevronRight size={22} />}</Btn>
      </div>
    </div>
  );
}

export default function RecipePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { recipes, bank, ban, prefs, setPriceEdit, folders, prices, shop: store, setShop: pickStore, draft, loaded, saveDraft, setDraft, updateRecipe, deleteRecipe, api, toast } = useApp();
  const isDraft = id === "apercu";
  const saved = recipes.find((r) => r.id === id);
  const recipe: (Omit<Recipe, "id"> & { id?: string }) | undefined = isDraft && draft ? { ...draft, folder_id: null, favorite: false, image_url: draft.image_url ?? null, source_url: null, source: null, author: null } : saved;
  const [people, setPeople] = useState<number | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [tab, setTab] = useState<(typeof TABS)[number]>("Ticket");
  const [menu, setMenu] = useState(false);
  const [cooking, setCooking] = useState(false);
  const [busy, setBusy] = useState("");
  const [tweak, setTweak] = useState(false);
  const [ask, setAsk] = useState("");

  useEffect(() => {
    if (isDraft && !draft) router.replace("/");
  }, [isDraft, draft, router]);
  useEffect(() => {
    setPeople(null);
    setDone(new Set());
    setTab("Ticket");
    window.scrollTo(0, 0);
  }, [recipe?.title]);

  if (!recipe)
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        {loaded ? (
          <>
            <p className="display text-2xl">Cette recette n'existe plus.</p>
            <button className="font-bold underline underline-offset-4" onClick={() => router.replace("/")}>Retour à mes recettes</button>
          </>
        ) : (
          <Simmer label="Ça arrive…" />
        )}
      </main>
    );

  const servings = people ?? recipe.servings;
  const factor = servings / recipe.servings;
  const view = { ingredients: recipe.ingredients.map((i) => ({ ...i, base: i.base == null ? null : i.base * factor })) };
  const b = basket([view], prices, store);
  const priced = b.buy.length > 0;
  const more = suggest(b.leftovers, bank, prices, [recipe.title]);
  const priceOf = (ing: Ingredient) => {
    const p = ing.key ? prices.get(ing.key) : undefined;
    return p && ing.base ? (p.unit === "piece" ? ing.base : ing.base / 1000) * p[store] * factor : null;
  };
  const groups: { name: string; items: { ing: Ingredient; n: number }[] }[] = [];
  recipe.ingredients.forEach((ing, n) => {
    const g = groups.find((x) => x.name === ing.group) || (groups.push({ name: ing.group, items: [] }), groups[groups.length - 1]);
    g.items.push({ ing, n });
  });
  async function cover() {
    if (!saved) return;
    setMenu(false);
    setBusy("Je prépare la photo du plat…");
    try {
      const { image_url } = await api({ action: "cover", id: saved.id });
      updateRecipe(saved.id, { image_url });
    } catch (e: any) {
      toast(e.message);
    }
    setBusy("");
  }

  return (
    <main className="pb-28">
      <div className="relative">
        <Cover recipe={recipe} className="h-[300px] w-full" />
        <div className="absolute inset-x-5 top-[max(1.25rem,env(safe-area-inset-top))] flex justify-between">
          <button onClick={() => (history.length > 1 ? router.back() : router.push("/"))} aria-label="Retour" className={round}><ChevronLeft size={22} strokeWidth={2.4} /></button>
          {saved && (
            <div className="flex gap-2">
              <button aria-pressed={saved.favorite} aria-label={saved.favorite ? "Retirer des préférées" : "Ajouter aux préférées"} onClick={() => updateRecipe(saved.id, { favorite: !saved.favorite })} className={round}><Heart size={20} strokeWidth={2.2} className={saved.favorite ? "fill-tomato text-tomato" : ""} /></button>
              <button onClick={() => setMenu(true)} aria-label="Ranger et modifier" className={round}><Ellipsis size={22} /></button>
            </div>
          )}
        </div>
        {busy && <div className="absolute inset-0 flex items-center justify-center bg-white/85"><Simmer label={busy} /></div>}
      </div>

      <div className="relative -mt-8 rounded-t-[2rem] bg-paper px-5 pt-5">
        <div className="flex flex-wrap items-center gap-2 text-[13px] font-bold">
          {recipe.total_min ? <span className="nums rounded-full bg-card px-3 py-1.5">{recipe.total_min} min</span> : null}
          {recipe.difficulty && <span className="rounded-full bg-card px-3 py-1.5">{recipe.difficulty}</span>}
          <span className="flex items-center rounded-full bg-card">
            <button aria-label="Une personne de moins" disabled={servings <= 1} onClick={() => setPeople(servings - 1)} className="flex h-8 w-8 items-center justify-center rounded-full disabled:opacity-30"><Minus size={14} strokeWidth={2.6} /></button>
            <span className="nums px-0.5">{servings} personne{servings > 1 ? "s" : ""}</span>
            <button aria-label="Une personne de plus" disabled={servings >= 20} onClick={() => setPeople(servings + 1)} className="flex h-8 w-8 items-center justify-center rounded-full disabled:opacity-30"><Plus size={14} strokeWidth={2.6} /></button>
          </span>
        </div>
        <h1 className="display mt-3 text-[28px]">{recipe.title}</h1>
        {recipe.author && <p className="mt-1.5 text-sm font-semibold text-muted">D'après @{recipe.author.replace(/^@/, "")}</p>}
        {recipe.summary && <p className="mt-2 text-[15px] leading-relaxed text-muted">{recipe.summary}</p>}

        {(() => {
          const hit = banned(recipe, ban);
          return hit ? (
            <button onClick={() => { setAsk(`Sans ${ban.labels.join(", sans ")}`); setTweak(true); }} className="mt-3 w-full rounded-2xl bg-[#fde8e4] px-4 py-3 text-left text-sm font-bold text-[#8a2b1c]">
              Attention : cette recette contient « {hit} », que tu as exclu. Touche ici pour que l'IA la refasse sans.
            </button>
          ) : null;
        })()}
        <button onClick={() => setTweak(true)} className="mt-3 flex items-center gap-2 rounded-full bg-[#e6f2ea] px-3.5 py-2 text-[13px] font-bold text-[#1f4d33] active:scale-95"><Sparkles size={15} />Adapter cette recette avec l'IA</button>

        <div role="tablist" aria-label="Parties de la recette" className="mt-4 grid h-11 grid-cols-3 rounded-2xl bg-card p-1 text-center text-sm font-bold">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className="rounded-xl text-muted transition">{t}</button>
          ))}
        </div>

        {tab === "Ticket" && (
          <div className="fade">
            {priced ? (
              <section className="mt-3.5 rounded-[1.5rem] border border-line p-4" aria-label="Ticket de caisse">
                <div className="mb-3.5 grid grid-cols-2 gap-1 rounded-xl bg-card p-1 text-center text-[13px] font-bold" role="group" aria-label="Magasin">
                  {(Object.keys(STORES) as Store[]).map((s) => (
                    <button key={s} aria-pressed={store === s} onClick={() => pickStore(s)} className={`h-8 rounded-lg transition ${store === s ? "bg-ink text-white" : "text-muted"}`}>{STORES[s]}</button>
                  ))}
                </div>
                <ul className="space-y-2.5">
                  {b.buy.map((l) => (
                    <li key={l.key}>
                      <button onClick={() => setPriceEdit(l.key)} aria-label={`Modifier le prix : ${l.label}`} className="flex w-full items-baseline gap-2 text-left text-sm">
                        <span className="font-bold">{l.label}</span>
                        <span className="min-w-0 truncate font-medium text-muted">{l.detail}</span>
                        <span className="leader" />
                        <b className={`nums shrink-0 underline decoration-dotted underline-offset-4 ${prefs.prices[l.key] > 0 ? "text-mustard" : ""}`}>{euro(l.cost)}</b>
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="my-3.5 h-px bg-line" />
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold">À la caisse chez {STORES[store]}</span>
                  <span className="nums text-2xl font-extrabold tracking-tight">{euro(b.total)}</span>
                </div>
                {b.leftovers.length > 0 && (
                  <p className="mt-3 rounded-2xl bg-[#e6f2ea] px-3.5 py-3 text-[13px] font-semibold leading-snug text-[#1f4d33]">
                    Il te reste {list(b.leftovers.slice(0, 4).map(leftText))}.{more.length > 0 && <b> {more.length} plat{more.length > 1 ? "s" : ""} possible{more.length > 1 ? "s" : ""} avec, juste en dessous.</b>}
                  </p>
                )}
                <p className="mt-3 text-xs leading-relaxed text-muted">
                  Un prix différent en rayon ? Touche-le pour le corriger. Tu paies les paquets entiers ; ce que la recette utilise vraiment vaut {euro(b.used)}.
                  {b.pantry.length > 0 && <> Du placard, non compté : {list(b.pantry.map((l) => l.label.toLowerCase()))}.</>}
                  {b.extras.length > 0 && <> Non chiffrés : {b.extras.slice(0, 6).join(", ")}.</>}
                  {store === "carrefour" ? <> Prix relevés sur carrefour.fr le {PRICES_DATE}.</> : <> Lidl ne publie pas ses prix en ligne : estimation à 10 % sous Carrefour.</>}
                </p>
              </section>
            ) : (
              <p className="mt-3.5 rounded-[1.5rem] border border-line p-4 text-sm font-semibold text-muted">Je n'ai pas reconnu assez d'ingrédients pour chiffrer cette recette.</p>
            )}
            {more.length > 0 && (
              <section className="mt-6">
                <h2 className="display text-xl">Avec les restes</h2>
                <ul className="mt-3 space-y-2.5">
                  {more.map(({ recipe: r, missing }) => (
                    <li key={r.id}>
                      <button onClick={() => { setDraft(scaled(r)); router.push("/recette/apercu"); }} className="flex w-full items-center gap-3 rounded-[1.25rem] bg-card p-2.5 pr-4 text-left active:opacity-80">
                        <Cover recipe={r} className="h-16 w-16 shrink-0 rounded-2xl" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-bold">{r.title}</span>
                          <span className="mt-0.5 line-clamp-2 block text-[13px] font-semibold text-muted">{missing.length ? `Il manque ${list(missing.slice(0, 3))}${missing.length > 3 ? "…" : ""}` : "Tu as déjà tout"}</span>
                        </span>
                        <ChevronRight size={18} className="shrink-0 text-muted" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        )}

        {tab === "Ingrédients" && (
          <section className="fade mt-1">
            {groups.map((g) => (
              <div key={g.name} className="mt-3.5">
                {g.name && <h3 className="mb-2 text-sm font-bold text-muted">{g.name}</h3>}
                <ul className="space-y-2">
                  {g.items.map(({ ing, n }) => {
                    const on = done.has(n);
                    return (
                      <li key={n}>
                        <button aria-pressed={on} onClick={() => setDone((d) => { const s = new Set(d); on ? s.delete(n) : s.add(n); return s; })} className={`flex w-full items-center gap-3 rounded-2xl bg-card p-2.5 pr-4 text-left transition ${on ? "opacity-45" : ""}`}>
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-2xl" aria-hidden>{emojiFor(ing)}</span>
                          <span className="min-w-0 flex-1">
                            <span className={`block font-bold leading-tight ${on ? "line-through" : ""}`}>{ing.name}</span>
                            <span className="nums mt-0.5 block text-sm font-medium text-muted">{qtyLabel(ing, factor) || "à doser"}{priceOf(ing) != null && <> · {euro(priceOf(ing)!)}</>}</span>
                          </span>
                          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-mustard bg-mustard text-white" : "border-ink/15"}`}>{on && <Check size={14} strokeWidth={3} />}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            <p className="mt-3 text-xs text-muted">Coche ce que tu as déjà. Le prix à côté de chaque ingrédient est celui de la quantité utilisée.</p>
          </section>
        )}

        {tab === "Étapes" && (
          <ol className="fade mt-3.5 space-y-2.5">
            {recipe.steps.map((s, n) => (
              <li key={n} className="flex gap-3.5 rounded-[1.25rem] bg-card p-4">
                <span className="nums flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-mustard text-sm font-extrabold text-white">{n + 1}</span>
                <p className="text-[15px] leading-relaxed">{s}</p>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 mx-auto flex w-full max-w-[480px] items-center gap-3 bg-gradient-to-t from-paper via-paper to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6">
        {priced && (
          <div className="shrink-0 px-1.5">
            <span className="block text-xs font-semibold text-muted">Par personne</span>
            <span className="nums block text-lg font-extrabold leading-tight">{euro(b.total / servings)}</span>
          </div>
        )}
        {saved ? (
          <Btn variant="mustard" className="h-[60px]" onClick={() => setCooking(true)} disabled={!recipe.steps.length}><Play size={17} strokeWidth={2.6} className="fill-white" />Démarrer la recette</Btn>
        ) : (
          <Btn variant="mustard" className="h-[60px]" disabled={!!busy} onClick={async () => {
            setBusy("J'enregistre…");
            try {
              const r = await saveDraft(draft!);
              toast("Recette enregistrée dans « À ranger »");
              router.replace(`/recette/${r.id}`);
            } catch {
              toast("L'enregistrement a échoué. Réessaie.");
            }
            setBusy("");
          }}>Enregistrer la recette</Btn>
        )}
      </div>

      {saved && (
        <Sheet open={menu} onClose={() => setMenu(false)} title="Ranger et modifier">
          <p className="mb-2 flex items-center gap-2 text-sm font-bold text-muted"><FolderInput size={16} />Ranger dans</p>
          <div className="flex flex-wrap gap-2">
            {[{ id: null as string | null, name: "À ranger" }, ...folders].map((f) => (
              <button key={f.id ?? "none"} aria-pressed={saved.folder_id === f.id} onClick={() => { updateRecipe(saved.id, { folder_id: f.id }); setMenu(false); toast(f.id ? `Rangée dans « ${f.name} »` : "Remise dans « À ranger »"); }} className={`rounded-full px-4 py-2.5 text-sm font-bold ${saved.folder_id === f.id ? "bg-ink text-paper" : "bg-card"}`}>{f.name}</button>
            ))}
          </div>
          {!folders.length && <p className="mt-2 text-sm text-muted">Crée un dossier depuis l'accueil pour classer tes recettes.</p>}
          <div className="mt-5 space-y-2">
            {saved.source_url && <a href={saved.source_url} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-2xl bg-card px-4 py-3.5 font-bold"><ExternalLink size={18} />Voir la publication d'origine</a>}
            <button onClick={cover} className="flex w-full items-center gap-3 rounded-2xl bg-card px-4 py-3.5 font-bold"><ImagePlus size={18} />{saved.image_url ? "Créer une nouvelle photo du plat" : "Créer une photo du plat"}</button>
            <button onClick={() => { if (confirm("Supprimer cette recette ? C'est définitif.")) { deleteRecipe(saved.id); router.replace("/"); } }} className="flex w-full items-center gap-3 rounded-2xl bg-card px-4 py-3.5 font-bold text-tomato"><Trash2 size={18} />Supprimer la recette</button>
          </div>
        </Sheet>
      )}
      <Sheet open={tweak} onClose={() => !busy && setTweak(false)} title="Qu'est-ce que tu veux de différent ?">
        {busy ? (
          <Simmer label={busy} />
        ) : (
          <form className="space-y-3" onSubmit={async (e) => {
            e.preventDefault();
            setBusy("Je réécris la recette…");
            try {
              const { recipes: out } = await api({ action: "ideas", mode: "variant", servings: recipe.servings, prompt: ask, recipe: { title: recipe.title, summary: recipe.summary, servings: recipe.servings, total_min: recipe.total_min, ingredients: recipe.ingredients.map((i) => ({ name: i.name, qty: i.qty, unit: i.unit, group: i.group })), steps: recipe.steps } });
              if (!out?.[0]) throw new Error("Rien d'exploitable, reformule ta demande.");
              setDraft(out[0]);
              setTweak(false);
              setAsk("");
              router.push("/recette/apercu");
            } catch (e: any) {
              toast(e.message);
            }
            setBusy("");
          }}>
            <div className="flex flex-wrap gap-2">
              {["Version végétarienne", "Plus protéiné", "Plus léger", "Sans lactose", "Plus épicé", "Moins cher", "Sans four", "Pour les enfants"].map((t) => (
                <button type="button" key={t} onClick={() => setAsk((v) => (v ? `${v}, ${t.toLowerCase()}` : t))} className="rounded-full bg-card px-3.5 py-2 text-sm font-bold">{t}</button>
              ))}
            </div>
            <textarea autoFocus rows={3} value={ask} onChange={(e) => setAsk(e.target.value)} maxLength={400} aria-label="Ta demande" placeholder="Remplace le poulet par du tofu, sans crème, et plus relevé" className="w-full rounded-2xl bg-card px-4 py-3.5 font-medium outline-none placeholder:text-muted/80 focus:ring-2 focus:ring-ink" />
            <Btn variant="mustard" disabled={ask.trim().length < 3}>Créer la variante</Btn>
            <p className="text-center text-xs font-medium text-muted">La recette d'origine ne bouge pas : tu vois la variante avant de l'enregistrer.</p>
          </form>
        )}
      </Sheet>
      {cooking && <Cook steps={recipe.steps} title={recipe.title} brief={{ recipe, factor, servings }} onClose={() => setCooking(false)} />}
    </main>
  );
}
