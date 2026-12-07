"use client";

import { Download, Share, SquarePlus, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useApp } from "@/lib/store";

type Prompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
let saved: Prompt | null = null;
if (typeof window !== "undefined")
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    saved = e as Prompt;
    window.dispatchEvent(new Event("popote-installable"));
  });

// Carte d'accueil : installer l'appli en deux gestes, puis brancher le bouton Partager d'Instagram.
export function InstallCard() {
  const { toast } = useApp();
  const [state, setState] = useState<"hidden" | "android" | "ios" | "other" | "share">("hidden");
  const [canPrompt, setCanPrompt] = useState(false);
  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const get = (k: string) => {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    };
    if (standalone) setState(ios && !get("popote-partage-ok") ? "share" : "hidden");
    else if (get("popote-install-plus-tard")) setState("hidden");
    else setState(ios ? "ios" : /android/i.test(navigator.userAgent) ? "android" : "other");
    const on = () => setCanPrompt(true);
    if (saved) on();
    window.addEventListener("popote-installable", on);
    return () => window.removeEventListener("popote-installable", on);
  }, []);
  if (state === "hidden") return null;
  const close = (key: string) => {
    try {
      localStorage.setItem(key, "1");
    } catch {}
    setState("hidden");
  };
  const step = "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-mustard text-xs font-extrabold text-white";
  return (
    <section className="relative mx-5 mt-4 rounded-[1.5rem] bg-ink p-5 text-white">
      <button onClick={() => close(state === "share" ? "popote-partage-ok" : "popote-install-plus-tard")} aria-label="Plus tard" className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/10"><X size={16} /></button>
      {state === "share" ? (
        <>
          <h2 className="display pr-8 text-xl">Dernière étape : le bouton Partager d'Insta</h2>
          <p className="mt-2 text-sm text-white/75">Un réglage d'une minute, une seule fois. Ensuite : Partager, Popote, et la recette arrive ici.</p>
          <Link href="/compte#partage" className="btn mt-4 flex h-12 items-center justify-center rounded-2xl bg-mustard font-extrabold text-white">Brancher le partage</Link>
        </>
      ) : (
        <>
          <h2 className="display pr-8 text-xl">Mets Popote sur ton écran d'accueil</h2>
          {state === "ios" ? (
            <ol className="mt-3 space-y-2.5 text-sm">
              <li className="flex items-center gap-3"><span className={step}>1</span><span>Touche <Share size={16} className="mx-0.5 inline -translate-y-0.5" /> <b>Partager</b>, dans la barre de Safari.</span></li>
              <li className="flex items-center gap-3"><span className={step}>2</span><span>Choisis <SquarePlus size={16} className="mx-0.5 inline -translate-y-0.5" /> <b>Sur l'écran d'accueil</b>, puis Ajouter.</span></li>
            </ol>
          ) : canPrompt ? (
            <>
              <p className="mt-2 text-sm text-white/75">Une fois installée, Popote apparaît dans le menu Partager d'Instagram et de TikTok.</p>
              <button onClick={async () => { await saved?.prompt(); const c = await saved?.userChoice; if (c?.outcome === "accepted") { toast("Popote est installée"); setState("hidden"); } }} className="btn mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-mustard font-extrabold text-white"><Download size={18} />Installer Popote</button>
            </>
          ) : (
            <p className="mt-2 text-sm text-white/75">{state === "android" ? "Dans Chrome : menu ⋮ puis « Ajouter à l'écran d'accueil ». Popote apparaîtra ensuite dans le menu Partager d'Instagram." : "Ouvre cette page sur ton téléphone pour l'installer et partager tes recettes depuis Instagram."}</p>
          )}
          {state === "ios" && <p className="mt-3 text-xs text-white/60">Ouvre ensuite Popote depuis l'écran d'accueil : je te guide pour le bouton Partager d'Insta.</p>}
        </>
      )}
    </section>
  );
}
