"use client";

import { Camera, Check, ChevronDown, Copy, Plus, Search, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Avatar, Btn, emojiFor } from "@/components/ui";
import { DIETS } from "@/lib/prefs";
import { useApp } from "@/lib/store";
import { space } from "@/lib/supabase";
import { euro, shortName, STORES, type Store } from "@/lib/types";

const card = "rounded-[1.5rem] bg-card p-5";

// La photo de profil est réduite à 256 px avant d'être gardée sur le téléphone.
async function portrait(file: File) {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  c.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 256, 256);
  return c.toDataURL("image/jpeg", 0.82);
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const { toast } = useApp();
  return (
    <button onClick={() => navigator.clipboard.writeText(value).then(() => toast("Copié"), () => toast("Appuie longuement sur le texte pour le copier."))} className="mt-3 flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left">
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-bold text-muted">{label}</span>
        <span className="mt-0.5 block break-all text-xs font-semibold">{value}</span>
      </span>
      <Copy size={18} className="shrink-0" />
    </button>
  );
}

function Fold({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <details id={id} className={`${card} group`}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-bold [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown size={18} className="shrink-0 text-muted transition group-open:rotate-180" />
      </summary>
      <div className="mt-3">{children}</div>
    </details>
  );
}

export default function Options() {
  const { prefs, setPrefs, prices, shop, setShop, bank, allBank, toast } = useApp();
  const [name, setName] = useState("");
  const [word, setWord] = useState("");
  const [q, setQ] = useState("");
  const [origin, setOrigin] = useState("");
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => setOrigin(location.origin), []);
  useEffect(() => setName(prefs.name), [prefs.name]);
  useEffect(() => {
    if (location.hash === "#partage") (document.getElementById("partage") as HTMLDetailsElement | null)?.setAttribute("open", "");
  }, []);

  const toggle = (id: string) => setPrefs({ exclude: prefs.exclude.includes(id) ? prefs.exclude.filter((x) => x !== id) : [...prefs.exclude, id] });
  const needle = q.trim().toLowerCase();
  const items = [...prices.values()].filter((p) => (needle ? p.label.toLowerCase().includes(needle) : prefs.prices[p.key] > 0));
  const hidden = allBank.length - bank.length;
  const steps = [
    "Ouvre l'appli Raccourcis et crée un raccourci nommé Popote.",
    "Dans ses réglages (i), active « Afficher dans la feuille de partage » et ne garde que le type URL.",
    "Ajoute l'action « Obtenir le contenu de l'URL » et colle l'adresse ci-dessous, puis ajoute la variable « Entrée de raccourci » juste après.",
    "Ajoute l'action « Afficher la notification » avec le résultat. C'est fini : Partager, Popote.",
  ];

  return (
    <main className="px-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <h1 className="display text-[34px]">Options</h1>

      <section className="mt-5 rounded-[1.75rem] bg-ink p-5 text-white">
        <div className="flex items-center gap-4">
          <button onClick={() => file.current?.click()} aria-label="Choisir une photo de profil" className="relative shrink-0">
            <Avatar size={76} />
            <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-[3px] border-ink bg-mustard text-white"><Camera size={14} strokeWidth={2.6} /></span>
          </button>
          <input ref={file} type="file" accept="image/*" className="hidden" onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              setPrefs({ photo: await portrait(f) });
              toast("Photo enregistrée");
            } catch {
              toast("Cette image n'a pas pu être lue. Essaie une autre photo.");
            }
          }} />
          <div className="min-w-0">
            <p className="display text-xl">{prefs.name || "Comment tu t'appelles ?"}</p>
            <p className="mt-0.5 text-sm text-white/65">{prefs.name ? "Ton prénom s'affiche sur l'accueil." : "Enregistre ton prénom pour que la pastille arrête de clignoter."}</p>
          </div>
        </div>
        <form className="mt-4 flex gap-2" onSubmit={(e) => {
          e.preventDefault();
          setPrefs({ name: name.trim().slice(0, 24) });
          toast(name.trim() ? `Enchanté, ${name.trim()}` : "Prénom retiré");
        }}>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} autoComplete="given-name" placeholder="Ton prénom" aria-label="Ton prénom" className="h-12 min-w-0 flex-1 rounded-2xl bg-white/10 px-4 font-semibold text-white outline-none placeholder:text-white/45 focus:ring-2 focus:ring-[#8fe3ae]" />
          <button disabled={name.trim() === prefs.name} className="h-12 shrink-0 rounded-2xl bg-[#8fe3ae] px-5 font-extrabold text-ink disabled:opacity-40">Enregistrer</button>
        </form>
        {prefs.photo && <button onClick={() => setPrefs({ photo: "" })} className="mt-3 text-sm font-bold text-white/60 underline underline-offset-4">Retirer la photo</button>}
      </section>

      <section className="mt-7" id="regime">
        <h2 className="display text-xl">Ce que je ne mange pas</h2>
        <p className="mt-1 text-sm font-medium text-muted">Allergie, régime ou simple dégoût : ces ingrédients ne sortent plus dans les idées, les menus ni les recettes de l'IA.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {DIETS.map((d) => {
            const on = prefs.exclude.includes(d.id);
            return (
              <button key={d.id} aria-pressed={on} onClick={() => toggle(d.id)} className={`flex items-center gap-1.5 rounded-full py-2 pl-2.5 pr-3.5 text-sm font-bold transition ${on ? "bg-ink text-white" : "bg-card"}`}>
                <span className="text-base leading-none" aria-hidden>{d.emoji}</span>
                {on ? `Sans ${d.label.toLowerCase()}` : d.label}
                {on && <Check size={14} strokeWidth={3} className="text-[#8fe3ae]" />}
              </button>
            );
          })}
          {prefs.custom.map((w) => (
            <button key={w} onClick={() => setPrefs({ custom: prefs.custom.filter((x) => x !== w) })} aria-label={`Ne plus exclure ${w}`} className="flex items-center gap-1.5 rounded-full bg-ink py-2 pl-3.5 pr-2.5 text-sm font-bold text-white">
              Sans {w.toLowerCase()}
              <X size={14} strokeWidth={3} className="text-white/60" />
            </button>
          ))}
        </div>
        <form className="mt-3 flex gap-2" onSubmit={(e) => {
          e.preventDefault();
          const v = word.trim();
          if (v.length < 2) return;
          if (!prefs.custom.some((x) => x.toLowerCase() === v.toLowerCase())) setPrefs({ custom: [...prefs.custom, v[0].toUpperCase() + v.slice(1)] });
          setWord("");
        }}>
          <input value={word} onChange={(e) => setWord(e.target.value)} maxLength={30} placeholder="Un autre ingrédient : aubergine, coriandre…" aria-label="Exclure un autre ingrédient" className="h-12 min-w-0 flex-1 rounded-2xl bg-card px-4 text-[15px] font-medium outline-none placeholder:text-muted/80 focus:ring-2 focus:ring-ink" />
          <button aria-label="Ajouter à la liste" disabled={word.trim().length < 2} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-ink text-white disabled:opacity-30"><Plus size={20} /></button>
        </form>
        {hidden > 0 && <p className="mt-3 rounded-2xl bg-[#e6f2ea] px-4 py-3 text-sm font-bold text-[#1f4d33]">{hidden} recette{hidden > 1 ? "s" : ""} de la banque écartée{hidden > 1 ? "s" : ""}, il t'en reste {bank.length}.</p>}
      </section>

      <section className="mt-7">
        <h2 className="display text-xl">Mon magasin</h2>
        <div className="mt-3 grid grid-cols-2 gap-1 rounded-2xl bg-card p-1 text-center font-bold" role="group" aria-label="Magasin">
          {(Object.keys(STORES) as Store[]).map((s) => (
            <button key={s} aria-pressed={shop === s} onClick={() => setShop(s)} className={`h-11 rounded-xl transition ${shop === s ? "bg-ink text-white" : "text-muted"}`}>{STORES[s]}</button>
          ))}
        </div>
      </section>

      <section className="mt-7">
        <h2 className="display text-xl">Mes prix</h2>
        <p className="mt-1 text-sm font-medium text-muted">Un prix différent dans ton magasin ? Cherche le produit et tape ton prix : il remplace le mien partout.</p>
        <label className="mt-3 flex h-12 items-center gap-2.5 rounded-2xl bg-card px-4 text-muted">
          <Search size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pâtes, beurre, poulet…" aria-label="Chercher un produit" className="w-full bg-transparent text-[15px] font-semibold text-ink outline-none placeholder:text-muted/80" />
        </label>
        <ul className="mt-2 space-y-2">
          {items.slice(0, 12).map((p) => {
            const mine = prefs.prices[p.key];
            const base = p.pack == null ? p[shop] : p.packPrice[shop];
            return (
              <li key={p.key} className="flex items-center gap-3 rounded-2xl bg-card p-2.5 pr-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-xl" aria-hidden>{emojiFor({ key: p.key })}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold leading-tight">{shortName(p.label)}</span>
                  <span className="mt-0.5 block truncate text-[13px] font-medium text-muted">{p.pack == null ? (p.unit === "piece" ? "la pièce" : p.unit === "l" ? "le litre" : "le kilo") : p.packLabel}{mine > 0 ? ", prix modifié" : `, ${euro(base)}`}</span>
                </span>
                <label className={`flex h-10 w-[92px] shrink-0 items-center gap-1 rounded-xl px-2.5 ${mine > 0 ? "bg-ink text-white" : "bg-white"}`}>
                  <input inputMode="decimal" defaultValue={mine > 0 ? String(mine).replace(".", ",") : ""} placeholder={base.toFixed(2).replace(".", ",")} aria-label={`Mon prix pour ${shortName(p.label)}`} onBlur={(e) => {
                    const v = Number(e.target.value.replace(",", "."));
                    const next = { ...prefs.prices };
                    if (v > 0 && v < 500) next[p.key] = Math.round(v * 100) / 100;
                    else {
                      delete next[p.key];
                      e.target.value = "";
                    }
                    setPrefs({ prices: next });
                  }} className="nums w-full min-w-0 bg-transparent text-right text-sm font-extrabold outline-none placeholder:font-semibold placeholder:text-muted/60" />
                  <span className="text-sm font-bold">€</span>
                </label>
              </li>
            );
          })}
        </ul>
        {!needle && !items.length && <p className="mt-2 text-sm font-medium text-muted">Aucun prix modifié pour l'instant.</p>}
        {needle && !items.length && <p className="mt-2 text-sm font-medium text-muted">Ce produit n'est pas dans mon catalogue.</p>}
      </section>

      <h2 className="display mt-8 text-xl">Plus</h2>
      <div className="mt-3 space-y-2.5">
        <Fold title="Importer une recette depuis Instagram ou TikTok" id="partage">
          <p className="text-sm leading-relaxed text-muted">Le bouton + en bas sert à ajouter une recette : colle un lien, prends une photo ou écris-la.</p>
          <p className="mt-2 text-sm leading-relaxed text-muted">Android : installe Popote depuis Chrome, elle apparaît dans le menu Partager. iPhone : Apple réserve ce menu aux applis de l'App Store, mais un raccourci y a droit. À faire une fois :</p>
          <ol className="mt-3 space-y-2.5">
            {steps.map((s, i) => (
              <li key={i} className="flex gap-3 text-sm leading-relaxed">
                <span className="nums flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-mustard text-xs font-extrabold text-white">{i + 1}</span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
          <a href="shortcuts://create-shortcut" className="mt-4 flex h-12 items-center justify-center rounded-2xl bg-ink font-extrabold text-white">Ouvrir Raccourcis</a>
          {origin && <CopyRow label="Adresse à coller dans le raccourci" value={`${origin}/api/share?espace=${space}&url=`} />}
        </Fold>
        <Fold title="Retrouver mes recettes sur un autre appareil">
          <p className="text-sm leading-relaxed text-muted">Pas de compte : tes recettes vivent dans un espace protégé par un lien secret. Ouvre ce lien une fois sur l'autre appareil. Ne le donne qu'aux personnes qui cuisinent avec toi. Ton prénom, ta photo et tes exclusions restent sur ce téléphone.</p>
          {origin && <CopyRow label="Lien de mon espace" value={`${origin}/?espace=${space}`} />}
        </Fold>
        <Fold title="Mettre Popote sur l'écran d'accueil">
          <p className="text-sm leading-relaxed text-muted">iPhone : dans Safari, touche Partager puis « Sur l'écran d'accueil ». Android : dans Chrome, menu puis « Installer l'application ».</p>
        </Fold>
      </div>
      <Btn variant="light" className="mt-6" onClick={() => { if (confirm("Remettre à zéro mes exclusions et mes prix ?")) { setPrefs({ exclude: [], custom: [], prices: {} }); toast("Exclusions et prix remis à zéro"); } }}>Remettre à zéro exclusions et prix</Btn>
    </main>
  );
}
