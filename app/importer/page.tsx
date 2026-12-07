"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Btn, Simmer } from "@/components/ui";
import { useApp } from "@/lib/store";
import { firstUrl } from "@/lib/types";

// Point d'arrivée du partage (Android) et du raccourci iPhone : /importer?url=...
export default function ImportPage() {
  const router = useRouter();
  const { importRecipe, setAddOpen, toast } = useApp();
  const [error, setError] = useState("");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const p = new URLSearchParams(location.search);
    const url = firstUrl([p.get("url"), p.get("text"), p.get("title")].filter(Boolean).join(" "));
    if (!url) return setError("Je n'ai pas reçu de lien. Ouvre la vidéo, appuie sur Partager puis choisis Popote ou copie le lien.");
    importRecipe({ url, text: p.get("text") && p.get("text") !== url ? p.get("text") : undefined })
      .then((r) => {
        toast("Recette ajoutée dans « À ranger »");
        router.replace(`/recette/${r.id}`);
      })
      .catch((e) => setError(e.message));
  }, [importRecipe, router, toast]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      {error ? (
        <div className="w-full space-y-4">
          <p className="display text-2xl">L'import n'a pas abouti</p>
          <p className="text-muted">{error}</p>
          <Btn onClick={() => { router.replace("/"); setAddOpen(true); }}>Ajouter autrement</Btn>
        </div>
      ) : (
        <Simmer label="Je récupère ta recette…" />
      )}
    </main>
  );
}
