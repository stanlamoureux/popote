"use client";

import { Check, ChevronLeft, ChevronRight, Ellipsis, ExternalLink, FolderInput, Heart, ImagePlus, Minus, Plus, Trash2, X } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Btn, Cover, emojiFor, PriceTag, Sheet, Simmer } from "@/components/ui";
import { useApp } from "@/lib/store";
import { euro, qtyLabel, recipeCost, STORES, type Ingredient, type Recipe, type Store } from "@/lib/types";

const round = "flex h-11 w-11 items-center justify-center rounded-full bg-card/95 shadow-sm backdrop-blur";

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

function Cook({ steps, title, onClose }: { steps: string[]; title: string; onClose: () => void }) {
  const [i, setI] = useState(0);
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
        <button disabled={!i} onClick={() => setI(i - 1)} aria-label="Étape précédente" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-paper/10 disabled:opacity-30"><ChevronLeft size={26} /></button>
        <Btn variant="mustard" className="h-16" onClick={() => (last ? onClose() : setI(i + 1))}>{last ? "C'est prêt" : "Étape suivante"}{!last && <ChevronRight size={22} />}</Btn>
      </div>
    </div>
  );
}

export default function RecipePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { recipes, folders, prices, draft, loaded, saveDraft, updateRecipe, deleteRecipe, api, toast } = useApp();
  const isDraft = id === "apercu";
  const saved = recipes.find((r) => r.id === id);
  const recipe: (Omit<Recipe, "id"> & { id?: string }) | undefined = isDraft && draft ? { ...draft, folder_id: null, favorite: false, image_url: draft.image_url ?? null, source_url: null, source: null, author: null } : saved;
  const [people, setPeople] = useState<number | null>(null);
  const [done, setDone] = useState<Set<number>>(new Set());
  const [menu, setMenu] = useState(false);
  const [cooking, setCooking] = useState(false);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    if (isDraft && !draft) router.replace("/");
  }, [isDraft, draft, router]);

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
  const costs = (Object.keys(STORES) as Store[]).map((s) => ({ store: s, cost: recipeCost(recipe, prices, s) })).filter((c) => c.cost);
  const best = costs.length ? Math.min(...costs.map((c) => c.cost!.perServing)) : 0;
  const cheap = costs.find((c) => c.cost!.perServing === best)?.store;
  const priceOf = (ing: Ingredient) => {
    const p = cheap && ing.key ? prices.get(ing.key) : undefined;
    return p && ing.base ? (p.unit === "piece" ? ing.base : ing.base / 1000) * p[cheap!] * factor : null;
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
    <main className="pb-32">
      <div className="relative">
        <Cover recipe={recipe} className="aspect-[5/4] max-h-[430px] w-full" />
        <div className="absolute inset-x-4 top-[max(1rem,env(safe-area-inset-top))] flex justify-between">
          <button onClick={() => (history.length > 1 ? router.back() : router.push("/"))} aria-label="Retour" className={round}><ChevronLeft size={22} /></button>
          {saved && <button onClick={() => setMenu(true)} aria-label="Options de la recette" className={round}><Ellipsis size={22} /></button>}
        </div>
        {busy && <div className="absolute inset-0 flex items-center justify-center bg-paper/85"><Simmer label={busy} /></div>}
      </div>

      <div className="relative -mt-8 rounded-t-[2rem] bg-paper px-5 pt-7">
        {recipe.author && <p className="mb-2 text-sm font-bold text-muted">D'après @{recipe.author.replace(/^@/, "")}</p>}
        <h1 className="display text-[34px]">{recipe.title}</h1>
        {recipe.summary && <p className="mt-3 leading-relaxed text-muted">{recipe.summary}</p>}
        <dl className="mt-5 grid grid-cols-3 divide-x divide-line rounded-3xl bg-card py-3.5 text-center">
          {[
            ["Temps", recipe.total_min ? `${recipe.total_min} min` : "–"],
            ["Niveau", recipe.difficulty || "–"],
            ["Ingrédients", String(recipe.ingredients.length)],
          ].map(([k, v]) => (
            <div key={k}>
              <dd className="display nums text-xl">{v}</dd>
              <dt className="mt-1 text-xs font-semibold text-muted">{k}</dt>
            </div>
          ))}
        </dl>

        {costs.length > 0 && (
          <section className="ticket-wrap mt-5" aria-label="Prix estimé du panier">
            <div className="ticket">
              <div className="flex items-baseline justify-between">
                <h2 className="display text-xl">Coût de la recette</h2>
                <span className="text-xs font-semibold text-muted">pour {recipe.servings} pers.</span>
              </div>
              {costs.map(({ store, cost }) => (
                <div key={store} className="mt-3.5 flex items-end gap-2">
                  <span className="font-bold">{STORES[store]}</span>
                  <span className="leader" />
                  <span className="nums pb-px text-sm font-semibold text-muted">{euro(cost!.total)}</span>
                  {cost!.perServing === best ? <PriceTag amount={cost!.perServing} note="/pers." /> : <b className="display nums px-1">{euro(cost!.perServing)}<span className="text-[11px] font-semibold"> /pers.</span></b>}
                </div>
              ))}
              <p className="mt-4 text-xs text-muted">Coût des quantités utilisées ({costs[0].cost!.matched} ingrédients chiffrés sur {costs[0].cost!.count}), pas le prix des paquets entiers à la caisse. Le détail est sous chaque ingrédient.</p>
            </div>
          </section>
        )}

        <section className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="display text-2xl">Ingrédients</h2>
            <div className="flex items-center gap-1 rounded-full bg-card p-1">
              <button aria-label="Une personne de moins" disabled={servings <= 1} onClick={() => setPeople(servings - 1)} className="flex h-9 w-9 items-center justify-center rounded-full disabled:opacity-30"><Minus size={16} /></button>
              <span className="nums min-w-[4.5rem] text-center text-sm font-bold">{servings} pers.</span>
              <button aria-label="Une personne de plus" disabled={servings >= 20} onClick={() => setPeople(servings + 1)} className="flex h-9 w-9 items-center justify-center rounded-full disabled:opacity-30"><Plus size={16} /></button>
            </div>
          </div>
          {groups.map((g) => (
            <div key={g.name} className="mt-4">
              {g.name && <h3 className="mb-2 font-bold text-muted">{g.name}</h3>}
              <ul className="space-y-2">
                {g.items.map(({ ing, n }) => {
                  const on = done.has(n);
                  return (
                    <li key={n}>
                      <button aria-pressed={on} onClick={() => setDone((d) => { const s = new Set(d); on ? s.delete(n) : s.add(n); return s; })} className={`flex w-full items-center gap-3 rounded-2xl bg-card p-2.5 pr-4 text-left transition ${on ? "opacity-45" : ""}`}>
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-paper text-2xl" aria-hidden>{emojiFor(ing)}</span>
                        <span className="min-w-0 flex-1">
                          <span className={`block font-bold leading-tight ${on ? "line-through" : ""}`}>{ing.name}</span>
                          <span className="nums mt-0.5 block text-sm text-muted">{qtyLabel(ing, factor) || "à doser"}{priceOf(ing) != null && <b className="text-ink"> · {euro(priceOf(ing)!)}</b>}</span>
                        </span>
                        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-parsley bg-parsley text-white" : "border-line"}`}>{on && <Check size={14} strokeWidth={3} />}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>

        <section className="mt-8">
          <h2 className="display text-2xl">Préparation</h2>
          <ol className="mt-4 space-y-2.5">
            {recipe.steps.map((s, n) => (
              <li key={n} className="flex gap-3.5 rounded-3xl bg-card p-4">
                <span className="display nums flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-mustard text-sm">{n + 1}</span>
                <p className="pt-0.5 leading-relaxed">{s}</p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 mx-auto flex w-full max-w-[480px] gap-3 bg-gradient-to-t from-paper via-paper to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-6">
        {saved ? (
          <>
            <button aria-pressed={saved.favorite} aria-label="Favori" onClick={() => updateRecipe(saved.id, { favorite: !saved.favorite })} className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-card">
              <Heart size={22} className={saved.favorite ? "fill-tomato text-tomato" : ""} />
            </button>
            <Btn onClick={() => setCooking(true)} disabled={!recipe.steps.length}>Démarrer la recette</Btn>
          </>
        ) : (
          <Btn variant="mustard" disabled={!!busy} onClick={async () => {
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
      {cooking && <Cook steps={recipe.steps} title={recipe.title} onClose={() => setCooking(false)} />}
    </main>
  );
}
