"use client";

import { ArrowRight, FolderPlus, Link2, ListChecks, Search, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { InstallCard } from "@/components/Install";
import { Btn, Cover, RecipeCard, Sheet, Simmer } from "@/components/ui";
import { pick, planMemo, scaled } from "@/lib/plan";
import { useApp } from "@/lib/store";
import { basket, euro, STORES, suggest, type Recipe } from "@/lib/types";

const FILTERS = ["Pour toi", "Rapide", "Healthy", "Protéiné", "Végétarien", "Réconfortant", "Italienne", "Indienne", "Mexicaine", "Chinoise", "Africaine", "Antillaise", "Française", "Américaine"];
const HERO = { budget: 40, meals: 5, people: 2 };

// Un tirage stable sur la journée : la sélection ne change pas à chaque affichage.
function daily(salt = 0) {
  let a = Math.floor(Date.now() / 864e5) + salt;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function Pile({ href, name, list }: { href: string; name: string; list: Recipe[] }) {
  return (
    <Link href={href} className="flex w-[152px] shrink-0 snap-start flex-col rounded-[1.5rem] bg-card p-3 active:opacity-80">
      <span className="flex h-[66px] items-center">
        {list.length ? (
          list.slice(0, 3).map((r, i) => <Cover key={r.id} recipe={r} className={`h-[58px] w-[58px] rounded-2xl border-[3px] border-card ${i ? "-ml-5" : ""}`} />)
        ) : (
          <span className="h-[58px] w-[58px] rounded-2xl border-2 border-dashed border-ink/15" />
        )}
      </span>
      <span className="mt-2 truncate text-[15px] font-bold">{name}</span>
      <span className="text-[13px] font-semibold text-muted">{list.length} {list.length > 1 ? "recettes" : "recette"}</span>
    </Link>
  );
}

export default function Home() {
  const router = useRouter();
  const { recipes, bank, folders, prices, shop, shopping, loaded, addFolder, setAddOpen, setDraft, toast } = useApp();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState(FILTERS[0]);
  const [hello, setHello] = useState("Bonjour");
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  useEffect(() => setHello(new Date().getHours() >= 18 || new Date().getHours() < 5 ? "Bonsoir" : "Bonjour"), []);

  const needle = q.trim().toLowerCase();
  const match = (r: Recipe) => `${r.title} ${r.ingredients.map((i) => i.name).join(" ")}`.toLowerCase().includes(needle);
  const found = needle ? { mine: recipes.filter(match), bank: bank.filter(match) } : null;
  const loose = recipes.filter((r) => !r.folder_id);
  const open = (r: Recipe) => {
    setDraft(scaled(r));
    router.push("/recette/apercu");
  };

  // Le menu du jour : cinq dîners pour deux dans 40 euros, avec ce qu'il reste à la caisse.
  const hero = useMemo(() => {
    if (!bank.length || !prices.size) return null;
    const list = pick(bank, prices, shop, HERO.people, HERO.meals, HERO.budget, [], daily());
    if (list.length < 3) return null;
    const b = basket(list, prices, shop);
    return { list, left: HERO.budget - b.total, more: suggest(b.leftovers, bank, prices, list.map((r) => r.title)).length, cover: list.find((r) => r.image_url) || list[0] };
  }, [bank, prices, shop]);
  const shelf = useMemo(() => {
    const rand = daily(7);
    const pool = filter === FILTERS[0] ? bank : bank.filter((r) => (filter === "Rapide" ? r.tags?.includes("Rapide") || (r.total_min || 99) <= 25 : r.tags?.includes(filter)));
    return pool.map((r) => ({ r, k: rand() })).sort((a, b) => a.k - b.k).map((x) => x.r).slice(0, 12);
  }, [bank, filter]);

  return (
    <main className="pt-[max(1.25rem,env(safe-area-inset-top))]">
      <div className="px-5">
        <div className="flex h-11 items-center justify-between">
          <span className="text-[15px] font-extrabold tracking-tight text-mustard">Popote</span>
          <Link href="/compte" aria-label="Mon espace" className="flex h-11 w-11 items-center justify-center rounded-full bg-[#e6f2ea] text-mustard"><UserRound size={20} strokeWidth={2.4} /></Link>
        </div>
        <h1 className="display mt-4 text-[34px]">{hello}, on cuisine quoi ?</h1>
        <div className="mt-4 flex gap-2.5">
          <label className="flex h-[52px] flex-1 items-center gap-2.5 rounded-[1.1rem] bg-card px-4 text-muted">
            <Search size={20} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Un plat, un ingrédient" aria-label="Chercher une recette" className="w-full bg-transparent text-[15px] font-semibold text-ink outline-none placeholder:text-muted" />
          </label>
          <button onClick={() => setAddOpen(true)} aria-label="Coller un lien Instagram ou TikTok" className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[1.1rem] bg-ink text-white active:scale-95"><Link2 size={22} /></button>
        </div>
      </div>

      {found ? (
        <section className="mt-5 px-5">
          {!found.mine.length && !found.bank.length && <p className="text-sm font-semibold text-muted">Aucune recette ne correspond. Essaie un ingrédient.</p>}
          {found.mine.length > 0 && (
            <>
              <h2 className="mb-3 text-sm font-bold text-muted">Dans mes recettes</h2>
              <div className="grid grid-cols-2 gap-x-3 gap-y-5">{found.mine.map((r) => <RecipeCard key={r.id} recipe={r} />)}</div>
            </>
          )}
          {found.bank.length > 0 && (
            <>
              <h2 className="mb-3 mt-6 text-sm font-bold text-muted">Dans la banque</h2>
              <div className="grid grid-cols-2 gap-x-3 gap-y-5">{found.bank.map((r) => <RecipeCard key={r.id} recipe={r} onClick={() => open(r)} />)}</div>
            </>
          )}
        </section>
      ) : (
        <>
          <div className="rail mt-3.5 flex gap-2 overflow-x-auto px-5" role="group" aria-label="Filtrer les idées">
            {FILTERS.map((f) => (
              <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)} className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition ${filter === f ? "bg-ink text-white" : "bg-card"}`}>{f}</button>
            ))}
          </div>

          <InstallCard />
          {shopping && (
            <Link href="/courses" className="mx-5 mt-4 flex items-center gap-3 rounded-2xl bg-[#e6f2ea] px-4 py-3 text-[#1f4d33]">
              <ListChecks size={20} />
              <span className="flex-1 text-sm font-bold">Ma liste de courses chez {STORES[shopping.store]}</span>
              <span className="text-sm font-extrabold">Ouvrir</span>
            </Link>
          )}
          {hero && filter === FILTERS[0] && (
            <div className="mt-4 px-5">
              <Link href="/petits-prix" onClick={() => (planMemo.current = { store: shop, budget: HERO.budget, list: hero.list })} className="card-photo relative block h-[210px] overflow-hidden rounded-[1.9rem] bg-[#cfe3d4]">
                <Cover recipe={hero.cover} className="absolute inset-0 h-full w-full" />
                <span className="absolute left-4 top-4 rounded-full bg-white px-3 py-1.5 text-[13px] font-extrabold text-mustard">Budget {HERO.budget} €</span>
                <span className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 rounded-[1.25rem] bg-white px-4 py-3">
                  <span className="min-w-0">
                    <span className="block text-[17px] font-extrabold tracking-tight">{hero.list.length} dîners pour {HERO.people} chez {STORES[shop]}</span>
                    <span className="mt-0.5 block text-[13px] font-semibold text-muted">Il te restera {euro(Math.max(0, hero.left))}{hero.more ? ` et ${hero.more} plat${hero.more > 1 ? "s" : ""} de plus` : ""}</span>
                  </span>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mustard text-white"><ArrowRight size={20} strokeWidth={2.4} /></span>
                </span>
              </Link>
            </div>
          )}

          <section className="mt-6">
            <div className="flex items-baseline justify-between px-5">
              <h2 className="display text-xl">{filter === FILTERS[0] ? "Idées du jour" : filter}</h2>
              <Link href="/dossier/banque" className="text-sm font-bold text-mustard">Tout voir</Link>
            </div>
            {shelf.length ? (
              <div className="rail mt-3 flex snap-x gap-3 overflow-x-auto px-5 pb-1">{shelf.map((r) => <RecipeCard key={r.id} recipe={r} rail onClick={() => open(r)} />)}</div>
            ) : bank.length ? (
              <p className="mt-3 px-5 text-sm font-semibold text-muted">Rien dans cette catégorie pour l'instant.</p>
            ) : (
              <div className="mt-3 flex gap-3 overflow-hidden px-5" aria-hidden>{[0, 1, 2].map((i) => <div key={i} className="shimmer aspect-square w-[152px] shrink-0 rounded-[1.5rem]" />)}</div>
            )}
          </section>

          {!loaded ? (
            <Simmer label="Je sors tes recettes…" />
          ) : !recipes.length && !folders.length ? (
            <section className="mx-5 mt-7 rounded-[1.9rem] bg-ink p-6 text-white">
              <h2 className="display text-2xl">Ta première recette est à un lien d'ici.</h2>
              <p className="mt-2 text-[15px] text-white/75">Sur Insta ou TikTok, appuie sur Partager puis Copier le lien. Colle-le ici : je sors les ingrédients, les étapes et le ticket de caisse.</p>
              <Btn variant="mustard" className="mt-5" onClick={() => setAddOpen(true)}>Ajouter une recette</Btn>
            </section>
          ) : (
            <>
              <section className="mt-7">
                <div className="flex items-baseline justify-between px-5">
                  <h2 className="display text-xl">Mes dossiers</h2>
                  <button onClick={() => setNaming(true)} className="flex items-center gap-1.5 text-sm font-bold text-mustard"><FolderPlus size={16} />Nouveau</button>
                </div>
                <div className="rail mt-3 flex snap-x gap-3 overflow-x-auto px-5">
                  <Pile href="/dossier/toutes" name="Toutes" list={recipes} />
                  <Pile href="/dossier/a-ranger" name="À ranger" list={loose} />
                  {folders.map((f) => <Pile key={f.id} href={`/dossier/${f.id}`} name={f.name} list={recipes.filter((r) => r.folder_id === f.id)} />)}
                </div>
              </section>
              {recipes.length > 0 && (
                <section className="mt-7 px-5">
                  <h2 className="display mb-3 text-xl">Derniers ajouts</h2>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-5">{recipes.slice(0, 6).map((r) => <RecipeCard key={r.id} recipe={r} />)}</div>
                </section>
              )}
            </>
          )}
        </>
      )}

      <Sheet open={naming} onClose={() => setNaming(false)} title="Nouveau dossier">
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault();
          try {
            await addFolder(name.trim());
            setName("");
            setNaming(false);
          } catch {
            toast("Le dossier n'a pas pu être créé.");
          }
        }}>
          <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Desserts, batch cooking, apéro…" aria-label="Nom du dossier" className="h-14 w-full rounded-2xl bg-card px-4 font-medium outline-none focus:ring-2 focus:ring-ink" />
          <Btn disabled={!name.trim()}>Créer le dossier</Btn>
        </form>
      </Sheet>
    </main>
  );
}
