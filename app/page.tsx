"use client";

import { FolderPlus, ListChecks, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Avatar, Btn, Cover, RecipeCard, Sheet, Simmer } from "@/components/ui";
import { scaled } from "@/lib/plan";
import { useApp } from "@/lib/store";
import { STORES, type Recipe } from "@/lib/types";

const FILTERS = ["Pour toi", "Rapide", "Healthy", "Protéiné", "Végétarien", "Réconfortant", "Italienne", "Indienne", "Mexicaine", "Chinoise", "Africaine", "Antillaise", "Française", "Américaine"];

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
  const { recipes, bank, folders, shop, shopping, prefs, ban, loaded, addFolder, setAddOpen, setDraft, toast } = useApp();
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
          <Link href="/compte" aria-label={prefs.name ? "Mon profil et mes options" : "Choisis ton prénom"} className="flex items-center gap-2.5">
            {!prefs.name && <span className="rounded-full bg-[#e6f2ea] px-3 py-1.5 text-[13px] font-bold text-[#1f4d33]">Ton prénom ?</span>}
            <Avatar />
          </Link>
        </div>
        <p className="mt-5 text-[15px] font-bold text-muted">{hello}{prefs.name ? ` ${prefs.name}` : ""},</p>
        <h1 className="display mt-0.5 text-[34px]">On mange quoi aujourd'hui ?</h1>
      </div>

      {!needle && (
        <div className="mt-7 flex flex-col items-center px-5">
          <Link href="/petits-prix" aria-label="Composer mon menu" className="relative flex h-[204px] w-[204px] items-center justify-center active:scale-[0.97]" style={{ transition: "transform .15s" }}>
            <span className="pulse-ring" aria-hidden />
            <span className="pulse-ring" aria-hidden />
            <span className="pulse-ring" aria-hidden />
            <span className="pulse-core relative block h-[176px] w-[176px] overflow-hidden rounded-full border-[5px] border-white bg-mustard shadow-[0_24px_50px_-18px_rgba(30,122,70,0.75)]">
              <svg viewBox="0 0 176 176" className="h-full w-full" aria-hidden>
                <defs>
                  <radialGradient id="fond" cx="50%" cy="38%" r="75%">
                    <stop offset="0" stopColor="#2c9a5c" />
                    <stop offset="1" stopColor="#17633a" />
                  </radialGradient>
                </defs>
                <rect width="176" height="176" fill="url(#fond)" />
                {/* Fourchette */}
                <g fill="#fff">
                  <rect x="25" y="52" width="3.2" height="24" rx="1.6" />
                  <rect x="31.4" y="52" width="3.2" height="24" rx="1.6" />
                  <rect x="37.8" y="52" width="3.2" height="24" rx="1.6" />
                  <path d="M25 72h16v6a8 8 0 0 1-5.4 7.6V122a2.6 2.6 0 0 1-5.2 0V85.600A8 8 0 0 1 25 78z" />
                </g>
                {/* Couteau */}
                <path d="M141 50c7 6 10 18 10 30v8h-6.200v34a2.600 2.600 0 0 1-5.200 0V52.600A2.600 2.600 0 0 1 141 50z" fill="#fff" />
                {/* Assiette */}
                <circle cx="88" cy="92" r="44" fill="#fff" />
                <circle cx="88" cy="92" r="33" fill="none" stroke="#dbeee2" strokeWidth="2.500" />
                {/* Toque du chef */}
                <g>
                  <path d="M68 96c-8-1-13-7-13-14 0-8 6.500-14 14.500-14 1 0 2 .100 3 .300C75 62 81 58 88 58s13 4 15.500 10.300c1-.200 2-.300 3-.300 8 0 14.500 6 14.500 14 0 7-5 13-13 14v4H68z" fill="#fff" stroke="#16181d" strokeWidth="3" strokeLinejoin="round" />
                  <rect x="68" y="98" width="40" height="13" rx="3.500" fill="#fff" stroke="#16181d" strokeWidth="3" />
                  <path d="M80 80v14M88 76v18M96 80v14" stroke="#16181d" strokeWidth="2.400" strokeLinecap="round" opacity=".35" />
                </g>
              </svg>
            </span>
          </Link>
          <p className="mt-6 text-center text-[15px] font-bold">Touche l'assiette, je compose ton menu</p>
          <Link href="/petits-prix" className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[13px] font-bold text-muted">
            <span>OK pour</span>
            <span className="rounded-full bg-card px-2.5 py-1 text-ink">{STORES[shop]}</span>
            {ban.labels.slice(0, 3).map((l) => <span key={l} className="rounded-full bg-[#e6f2ea] px-2.5 py-1 text-[#1f4d33]">sans {l}</span>)}
            {ban.labels.length > 3 && <span className="rounded-full bg-[#e6f2ea] px-2.5 py-1 text-[#1f4d33]">+{ban.labels.length - 3}</span>}
          </Link>
        </div>
      )}

      <div className="mt-7 px-5">
        <label className="flex h-[52px] items-center gap-2.5 rounded-[1.1rem] bg-card px-4 text-muted">
          <Search size={20} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un plat, un ingrédient" aria-label="Chercher une recette" className="w-full bg-transparent text-[15px] font-semibold text-ink outline-none placeholder:text-muted" />
        </label>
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

          {shopping && (
            <Link href="/courses" className="mx-5 mt-4 flex items-center gap-3 rounded-2xl bg-[#e6f2ea] px-4 py-3 text-[#1f4d33]">
              <ListChecks size={20} />
              <span className="flex-1 text-sm font-bold">Ma liste de courses chez {STORES[shopping.store]}</span>
              <span className="text-sm font-extrabold">Ouvrir</span>
            </Link>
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
              <h2 className="display text-2xl">Ton carnet est vide pour l'instant.</h2>
              <p className="mt-2 text-[15px] text-white/75">Enregistre un plat qui te plaît, valide un menu, ou ajoute ta propre recette : tout se range ici.</p>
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
