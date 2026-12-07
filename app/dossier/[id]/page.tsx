"use client";

import { Trash2 } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { RecipeCard, TopBar } from "@/components/ui";
import { scaled } from "@/lib/plan";
import { useApp } from "@/lib/store";

export default function FolderPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { recipes, bank, folders, deleteFolder, setAddOpen, setDraft, loaded } = useApp();
  const folder = folders.find((f) => f.id === id);
  const title = id === "banque" ? "La banque de recettes" : id === "toutes" ? "Toutes mes recettes" : id === "a-ranger" ? "À ranger" : folder?.name || "Dossier";
  const list = id === "banque" ? bank : id === "toutes" ? recipes : id === "a-ranger" ? recipes.filter((r) => !r.folder_id) : recipes.filter((r) => r.folder_id === id);

  return (
    <main className="pt-[max(0.5rem,env(safe-area-inset-top))]">
      <TopBar
        title={title}
        right={folder && (
          <button aria-label="Supprimer le dossier" className="flex h-10 w-10 items-center justify-center rounded-full bg-card" onClick={() => {
            if (confirm(`Supprimer le dossier « ${folder.name} » ? Ses recettes retournent dans « À ranger ».`)) {
              deleteFolder(folder.id);
              router.replace("/");
            }
          }}>
            <Trash2 size={18} />
          </button>
        )}
      />
      <div className="px-4 pt-2">
        {loaded && !list.length && id !== "banque" ? (
          <div className="mt-8 rounded-3xl bg-card p-6 text-center">
            <p className="display text-2xl">{id === "a-ranger" ? "Tout est rangé." : "Ce dossier est vide."}</p>
            <p className="mt-2 text-muted">{id === "a-ranger" ? "Les nouvelles recettes arrivent ici avant d'être classées." : "Ouvre une recette puis choisis Ranger pour la mettre ici."}</p>
            <button className="mt-4 font-bold underline underline-offset-4" onClick={() => setAddOpen(true)}>Ajouter une recette</button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-5">{list.map((r) => <RecipeCard key={r.id} recipe={r} onClick={id === "banque" ? () => { setDraft(scaled(r)); router.push("/recette/apercu"); } : undefined} />)}</div>
        )}
      </div>
    </main>
  );
}
