"use client";

import { Heart } from "lucide-react";
import { RecipeCard, Simmer } from "@/components/ui";
import { useApp } from "@/lib/store";

export default function Favorites() {
  const { recipes, loaded } = useApp();
  const list = recipes.filter((r) => r.favorite);
  return (
    <main className="px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <h1 className="display text-[40px]">Mes préférées</h1>
      <p className="mt-2 text-muted">Les recettes que tu refais, avec ce qu'elles coûtent par personne.</p>
      {!loaded ? (
        <Simmer label="Je sors tes préférées…" />
      ) : list.length ? (
        <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5">{list.map((r) => <RecipeCard key={r.id} recipe={r} />)}</div>
      ) : (
        <div className="mt-8 rounded-3xl bg-card p-6 text-center">
          <Heart size={28} className="mx-auto text-tomato" />
          <p className="display mt-3 text-2xl">Rien ici pour l'instant</p>
          <p className="mt-2 text-muted">Ouvre une recette et touche le cœur en bas : elle arrive ici, prête à refaire.</p>
        </div>
      )}
    </main>
  );
}
