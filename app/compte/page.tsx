"use client";

import { Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { TopBar } from "@/components/ui";
import { useApp } from "@/lib/store";
import { space } from "@/lib/supabase";

const card = "rounded-3xl bg-card p-5";

function CopyRow({ label, value }: { label: string; value: string }) {
  const { toast } = useApp();
  return (
    <button onClick={() => navigator.clipboard.writeText(value).then(() => toast("Copié"), () => toast("Appuie longuement sur le texte pour le copier."))} className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-paper p-3 text-left">
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-bold text-muted">{label}</span>
        <span className="mt-0.5 block break-all text-xs font-semibold">{value}</span>
      </span>
      <Copy size={18} className="shrink-0" />
    </button>
  );
}

export default function MySpace() {
  const { recipes, folders } = useApp();
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(location.origin), []);
  const steps = [
    "Ouvre l'appli Raccourcis et crée un raccourci nommé Popote.",
    "Dans ses réglages (i), active « Afficher dans la feuille de partage » et ne garde que le type URL.",
    "Ajoute l'action « Obtenir le contenu de l'URL » et colle l'adresse ci-dessous, puis ajoute la variable « Entrée de raccourci » juste après.",
    "Ajoute l'action « Afficher la notification » avec le résultat. C'est fini : Partager, Popote.",
  ];
  return (
    <main className="pt-[max(0.5rem,env(safe-area-inset-top))]">
      <TopBar title="Mon espace" />
      <div className="space-y-3 px-4 pt-2">
        <section className={card}>
          <h2 className="display text-xl">{recipes.length} recette{recipes.length > 1 ? "s" : ""}, {folders.length} dossier{folders.length > 1 ? "s" : ""}</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">Pas de compte : tes recettes vivent dans un espace protégé par un lien secret. Ouvre ce lien une fois sur un autre appareil pour y retrouver les mêmes recettes. Ne le partage qu'avec les personnes qui cuisinent avec toi.</p>
          {origin && <CopyRow label="Lien de mon espace" value={`${origin}/?espace=${space}`} />}
        </section>

        <section className={card} id="partage">
          <h2 className="display text-xl">Envoyer une vidéo sans rien coller</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">Android : installe Popote depuis Chrome, elle apparaît dans le menu Partager d'Instagram et de TikTok.</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">iPhone : Apple réserve le menu Partager aux applis de l'App Store, mais un raccourci y a droit. À faire une fois :</p>
          <ol className="mt-3 space-y-2.5">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-3 text-sm leading-relaxed">
                <span className="display nums flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-mustard text-xs text-white">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
          <a href="shortcuts://create-shortcut" className="btn mt-4 flex h-12 items-center justify-center rounded-2xl bg-ink font-extrabold text-white">Ouvrir Raccourcis</a>
          {origin && <CopyRow label="Adresse à coller dans le raccourci" value={`${origin}/api/share?espace=${space}&url=`} />}
        </section>

        <section className={card}>
          <h2 className="display text-xl">Installer Popote sur l'écran d'accueil</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">iPhone : ouvre d'abord le lien de ton espace dans Safari, puis Partager et « Sur l'écran d'accueil ». Android : dans Chrome, menu puis « Installer l'application ».</p>
        </section>
      </div>
    </main>
  );
}
