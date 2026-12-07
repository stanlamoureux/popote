"use client";

import { FolderPlus, Link2, Search, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Btn, Cover, RecipeCard, Sheet, Simmer } from "@/components/ui";
import { useApp } from "@/lib/store";
import type { Recipe } from "@/lib/types";

function Pile({ href, name, list }: { href: string; name: string; list: Recipe[] }) {
  const turn = ["-rotate-6", "rotate-3", "-rotate-2"];
  return (
    <Link href={href} className="block rounded-3xl bg-card p-3 active:scale-[0.99]">
      <div className="flex h-[84px] items-center justify-center">
        {list.length ? (
          list.slice(0, 3).map((r, i) => (
            <Cover key={r.id} recipe={r} className={`h-[72px] w-[72px] rounded-2xl border-[3px] border-card shadow-sm ${turn[i]} ${i ? "-ml-7" : ""}`} />
          ))
        ) : (
          <div className="h-[72px] w-[72px] -rotate-3 rounded-2xl border-2 border-dashed border-line" />
        )}
      </div>
      <p className="mt-2 truncate font-bold">{name}</p>
      <p className="text-sm text-muted">{list.length} {list.length > 1 ? "recettes" : "recette"}</p>
    </Link>
  );
}

export default function Home() {
  const { recipes, folders, loaded, addFolder, setAddOpen, toast } = useApp();
  const [q, setQ] = useState("");
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const needle = q.trim().toLowerCase();
  const found = needle ? recipes.filter((r) => `${r.title} ${r.ingredients.map((i) => i.name).join(" ")}`.toLowerCase().includes(needle)) : null;
  const loose = recipes.filter((r) => !r.folder_id);

  return (
    <main className="px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <div className="flex items-end justify-between">
        <div>
          <span className="tag"><b className="display text-sm">Popote</b></span>
          <h1 className="display mt-3 text-[40px]">Mes recettes</h1>
        </div>
        <Link href="/compte" aria-label="Mon espace" className="mb-1 flex h-11 w-11 items-center justify-center rounded-full bg-card">
          <UserRound size={20} />
        </Link>
      </div>
      <div className="mt-4 flex gap-2.5">
      <label className="flex h-13 flex-1 items-center gap-3 rounded-2xl bg-card px-4 py-3.5">
        <Search size={19} className="text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Un plat, un ingrédient…" aria-label="Chercher une recette" className="w-full bg-transparent font-medium outline-none placeholder:text-muted/70" />
      </label>
      <button onClick={() => setAddOpen(true)} aria-label="Coller un lien Instagram ou TikTok" className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-ink text-paper"><Link2 size={21} /></button>
      </div>

      {found ? (
        <section className="mt-5">
          <p className="mb-3 text-sm font-semibold text-muted">{found.length ? `${found.length} résultat${found.length > 1 ? "s" : ""}` : "Aucune recette ne correspond. Essaie un ingrédient."}</p>
          <div className="grid grid-cols-2 gap-3">{found.map((r) => <RecipeCard key={r.id} recipe={r} />)}</div>
        </section>
      ) : !loaded ? (
        <Simmer label="Je sors tes recettes…" />
      ) : !recipes.length && !folders.length ? (
        <section className="mt-10 rounded-[2rem] bg-ink p-6 text-paper">
          <h2 className="display text-3xl">Ta première recette est à un lien d'ici.</h2>
          <p className="mt-3 text-paper/75">Sur Insta ou TikTok, appuie sur Partager puis Copier le lien. Reviens ici et colle-le : je sors les ingrédients, les étapes et le prix.</p>
          <Btn variant="mustard" className="mt-6" onClick={() => setAddOpen(true)}>Ajouter une recette</Btn>
        </section>
      ) : (
        <>
          <section className="mt-5 grid grid-cols-2 gap-3">
            <Pile href="/dossier/a-ranger" name="À ranger" list={loose} />
            <Pile href="/dossier/toutes" name="Toutes mes recettes" list={recipes} />
            {folders.map((f) => <Pile key={f.id} href={`/dossier/${f.id}`} name={f.name} list={recipes.filter((r) => r.folder_id === f.id)} />)}
            <button onClick={() => setNaming(true)} className="flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-ink/20 font-bold text-muted active:scale-[0.99]">
              <FolderPlus size={24} />
              Nouveau dossier
            </button>
          </section>
          {recipes.length > 0 && (
            <section className="mt-8">
              <h2 className="display mb-3 text-2xl">Derniers ajouts</h2>
              <RecipeCard recipe={recipes[0]} wide />
              <div className="mt-3 grid grid-cols-2 gap-3">{recipes.slice(1, 7).map((r) => <RecipeCard key={r.id} recipe={r} />)}</div>
            </section>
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
