"use client";

import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Btn, Chip, RecipeCard, Simmer } from "@/components/ui";
import { useApp, type Draft } from "@/lib/store";

const BASICS = ["Poulet", "Œufs", "Tomates", "Oignon", "Ail", "Fromage", "Riz", "Pâtes", "Pommes de terre", "Carottes", "Poivron", "Courgette", "Lait", "Beurre", "Crème", "Champignons", "Thon", "Lardons", "Pois chiches", "Citron"];
let memo: Draft[] | null = null;

export default function Fridge() {
  const router = useRouter();
  const { api, setDraft } = useApp();
  const [all, setAll] = useState(BASICS);
  const [picked, setPicked] = useState<string[]>([]);
  const [extra, setExtra] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [list, setList] = useState(memo);

  function add(e: React.FormEvent) {
    e.preventDefault();
    const v = extra.trim();
    if (!v) return;
    const name = v[0].toUpperCase() + v.slice(1);
    if (!all.includes(name)) setAll((l) => [name, ...l]);
    if (!picked.includes(name)) setPicked((l) => [...l, name]);
    setExtra("");
  }
  async function find() {
    setBusy(true);
    setError("");
    try {
      const { recipes } = await api({ action: "ideas", mode: "frigo", ingredients: picked.join(", ") });
      memo = recipes;
      setList(recipes);
    } catch (e: any) {
      setError(e.message);
    }
    setBusy(false);
  }

  return (
    <main className="px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <h1 className="display text-[40px]">Dans mon frigo</h1>
      <p className="mt-2 text-muted">Coche ce que tu as sous la main, je te propose trois plats sans refaire les courses.</p>

      <form onSubmit={add} className="mt-5 flex gap-2">
        <input value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={40} placeholder="Ajouter un ingrédient" aria-label="Ajouter un ingrédient" className="h-13 w-full rounded-2xl bg-card px-4 py-3.5 font-medium outline-none placeholder:text-muted/70 focus:ring-2 focus:ring-ink" />
        <button aria-label="Ajouter" className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-2xl bg-card"><Plus size={20} /></button>
      </form>
      <div className="mt-4 flex flex-wrap gap-2">
        {all.map((n) => <Chip key={n} on={picked.includes(n)} onClick={() => setPicked((l) => (l.includes(n) ? l.filter((x) => x !== n) : [...l, n]))}>{n}</Chip>)}
      </div>

      <Btn className="mt-6" onClick={find} disabled={busy || picked.length < 2}>{picked.length < 2 ? "Coche au moins 2 ingrédients" : `Cuisiner avec ${picked.length} ingrédients`}</Btn>
      {error && <p className="mt-3 rounded-2xl bg-card px-4 py-3 text-sm font-semibold text-tomato" role="alert">{error}</p>}

      {busy ? (
        <Simmer label="Je fouille dans le frigo…" />
      ) : list ? (
        <section className="mt-8">
          <h2 className="display mb-3 text-2xl">Avec ce que tu as</h2>
          <div className="grid grid-cols-2 gap-x-3 gap-y-5">
            {list.map((r, i) => (
              <RecipeCard key={i} recipe={{ ...r, folder_id: null, favorite: false, image_url: null, source_url: null, source: null, author: null }} onClick={() => { setDraft(r); router.push("/recette/apercu"); }} />
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
