"use client";

import { Camera, ClipboardPaste, Heart, House, Link2, PenLine, Plus, Refrigerator, ScanBarcode, SlidersHorizontal, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useApp } from "@/lib/store";
import { euro, firstUrl, shortName, STORES } from "@/lib/types";
import { Btn, Sheet, Simmer } from "./ui";

const field = "h-14 w-full rounded-2xl bg-card px-4 font-medium outline-none placeholder:text-muted/70 focus:ring-2 focus:ring-ink";

const STEPS = ["Je récupère la publication…", "Je regarde la vidéo…", "Je note les ingrédients…", "Je range les étapes…", "Je calcule le prix du panier…"];

async function shrink(file: File) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1500 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

// Corriger un prix depuis un ticket : on tape le prix vu en rayon, il remplace le prix annoncé partout.
function PriceSheet() {
  const { priceEdit, setPriceEdit, prices, prefs, setPrefs, shop, toast } = useApp();
  const [value, setValue] = useState("");
  const p = priceEdit ? prices.get(priceEdit) : undefined;
  const mine = priceEdit ? prefs.prices[priceEdit] : 0;
  useEffect(() => setValue(mine > 0 ? String(mine).replace(".", ",") : ""), [priceEdit, mine]);
  if (!p) return null;
  const unit = p.pack == null ? (p.unit === "piece" ? "la pièce" : p.unit === "l" ? "le litre" : "le kilo") : p.packLabel;
  const save = (v: number) => {
    const next = { ...prefs.prices };
    if (v > 0) next[p.key] = Math.round(v * 100) / 100;
    else delete next[p.key];
    setPrefs({ prices: next });
    setPriceEdit(null);
    toast(v > 0 ? "Prix mis à jour" : "Prix d'origine remis");
  };
  return (
    <Sheet open onClose={() => setPriceEdit(null)} title="Un prix différent ?">
      <form className="space-y-3" onSubmit={(e) => {
        e.preventDefault();
        const v = Number(value.replace(",", "."));
        if (v > 0 && v < 500) save(v);
      }}>
        <p className="text-[15px] text-muted"><b className="text-ink">{shortName(p.label)}</b>, {unit}. {mine > 0 ? "Tu as déjà mis ton prix." : `Prix annoncé chez ${STORES[shop]} : ${euro(p.pack == null ? p[shop] : p.packPrice[shop])}.`}</p>
        <label className="flex h-16 items-center gap-2 rounded-2xl bg-card px-5 focus-within:ring-2 focus-within:ring-ink">
          <input autoFocus inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="0,00" aria-label="Le prix que tu as vu" className="nums w-full bg-transparent text-3xl font-extrabold outline-none placeholder:text-muted/40" />
          <span className="text-2xl font-extrabold text-muted">€</span>
        </label>
        <Btn variant="mustard" disabled={!(Number(value.replace(",", ".")) > 0)}>Utiliser ce prix</Btn>
        {mine > 0 && <button type="button" onClick={() => save(0)} className="h-11 w-full font-bold text-muted underline underline-offset-4">Revenir au prix annoncé</button>}
      </form>
    </Sheet>
  );
}

function AddSheet() {
  const { addOpen, setAddOpen, importRecipe, api, setDraft, toast } = useApp();
  const router = useRouter();
  const [mode, setMode] = useState<"menu" | "link" | "text" | "wish">("menu");
  const [value, setValue] = useState("");
  const [url, setUrl] = useState("");
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (addOpen) {
      setMode("menu");
      setValue("");
      setUrl("");
      setHint("");
    }
  }, [addOpen]);
  useEffect(() => {
    if (!busy) return setStep(0);
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 4500);
    return () => clearInterval(t);
  }, [busy]);

  async function run(body: Record<string, unknown>) {
    setBusy(true);
    setHint("");
    try {
      const recipe = await importRecipe(body);
      setAddOpen(false);
      toast("Recette ajoutée dans « À ranger »");
      router.push(`/recette/${recipe.id}`);
    } catch (e: any) {
      setHint(e.message);
      if (e.needText) {
        if (body.url) setUrl(String(body.url));
        setValue("");
        setMode("text");
      }
    }
    setBusy(false);
  }
  async function wish() {
    setBusy(true);
    setHint("");
    try {
      const { recipes } = await api({ action: "ideas", mode: "free", prompt: value });
      if (!recipes[0]) throw new Error("Rien d'exploitable, reformule ton envie.");
      setDraft(recipes[0]);
      setAddOpen(false);
      router.push("/recette/apercu");
    } catch (e: any) {
      setHint(e.message);
    }
    setBusy(false);
  }
  // Un seul geste : si le presse-papiers contient déjà un lien, on importe sans passer par le champ.
  async function pasteLink() {
    const u = await navigator.clipboard?.readText().then(firstUrl, () => null);
    if (u) run({ url: u });
    else setMode("link");
  }
  const options = [
    { icon: Link2, tint: "bg-mustard", title: "Coller un lien", sub: "Instagram, TikTok, YouTube ou un site", go: pasteLink },
    { icon: Camera, tint: "bg-[#c9e8d4]", title: "Prendre une photo", sub: "Un livre, une fiche, un plat", go: () => file.current?.click() },
    { icon: PenLine, tint: "bg-[#bfe0f5]", title: "Écrire ou coller un texte", sub: "Je mets ta recette en forme", go: () => setMode("text") },
    { icon: Sparkles, tint: "bg-[#d9ccf2]", title: "Inventer une recette", sub: "Dis-moi ce qui te fait envie", go: () => setMode("wish") },
  ];
  const titles = { menu: "Ajouter une recette", link: "Coller un lien", text: "Écrire ou coller un texte", wish: "Inventer une recette" };

  return (
    <Sheet open={addOpen} onClose={() => !busy && setAddOpen(false)} title={busy ? "Un instant" : titles[mode]}>
      <input ref={file} type="file" accept="image/*" className="hidden" onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) run({ image: await shrink(f) });
      }} />
      {busy ? (
        <Simmer label={mode === "wish" ? "J'imagine ta recette…" : STEPS[step]} />
      ) : mode === "menu" ? (
        <ul className="space-y-2">
          {hint && <p className="rounded-2xl bg-card px-4 py-3 text-sm font-semibold text-tomato" role="alert">{hint}</p>}
          {options.map((o) => (
            <li key={o.title}>
              <button onClick={o.go} className="flex w-full items-center gap-4 rounded-2xl bg-card p-3 text-left active:scale-[0.99]">
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${o.tint}`}><o.icon size={22} /></span>
                <span>
                  <span className="block font-bold">{o.title}</span>
                  <span className="block text-sm text-muted">{o.sub}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <form className="space-y-3" onSubmit={(e) => {
          e.preventDefault();
          if (mode === "link") {
            const u = firstUrl(value);
            if (!u) return setHint("Ce n'est pas un lien. Copie-le depuis le bouton Partager de la vidéo.");
            run({ url: u });
          } else if (mode === "text") run({ text: value, url: url || undefined });
          else wish();
        }}>
          {hint && <p className="rounded-2xl bg-card px-4 py-3 text-sm font-semibold text-tomato" role="alert">{hint}</p>}
          {mode === "link" ? (
            <div className="flex gap-2">
              <input autoFocus className={field} inputMode="url" placeholder="https://www.instagram.com/reel/…" aria-label="Lien de la recette" value={value} onChange={(e) => setValue(e.target.value)} />
              <button type="button" aria-label="Coller depuis le presse-papiers" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-card" onClick={async () => {
                try {
                  setValue(await navigator.clipboard.readText());
                } catch {
                  setHint("Appuie longuement dans le champ puis choisis Coller.");
                }
              }}>
                <ClipboardPaste size={20} />
              </button>
            </div>
          ) : (
            <textarea autoFocus rows={mode === "text" ? 7 : 3} className={`${field} h-auto py-3.5`} aria-label={titles[mode]} placeholder={mode === "text" ? "Colle la légende de la vidéo, ou écris ta recette comme elle te vient." : "Un plat réconfortant aux lentilles, prêt en 30 minutes"} value={value} onChange={(e) => setValue(e.target.value)} />
          )}
          <Btn disabled={value.trim().length < 4}>{mode === "wish" ? "Inventer la recette" : "Ajouter la recette"}</Btn>
        </form>
      )}
    </Sheet>
  );
}

const TABS = [
  { href: "/", label: "Accueil", icon: House },
  { href: "/scan", label: "Scan", icon: ScanBarcode },
  { href: "/frigo", label: "Frigo", icon: Refrigerator },
  { href: "/favoris", label: "Préférées", icon: Heart },
  { href: "/compte", label: "Options", icon: SlidersHorizontal },
];

export function Shell({ children }: { children: ReactNode }) {
  const { setAddOpen } = useApp();
  const path = usePathname();
  const bare = path.startsWith("/recette/") || path.startsWith("/importer");
  return (
    <div className="relative mx-auto min-h-dvh w-full max-w-[480px] bg-paper shadow-[0_0_80px_rgba(42,26,58,0.18)]">
      <div className={bare ? "" : "pb-32"}>{children}</div>
          {!bare && (
            <nav aria-label="Navigation" className="fixed inset-x-0 bottom-0 z-40 mx-auto flex w-full max-w-[480px] items-center gap-3 bg-gradient-to-t from-paper via-paper/90 to-transparent px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5">
              <div className="flex h-[68px] flex-1 items-center justify-around rounded-[1.6rem] bg-white px-1.5">
                {TABS.map((t) => {
                  const on = t.href === "/" ? path === "/" || /^\/(dossier|petits-prix|courses)/.test(path) : path.startsWith(t.href);
                  return (
                    <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined} className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl py-2 text-[10.5px] font-bold ${on ? "text-mustard" : "text-muted"}`}>
                      <t.icon size={21} strokeWidth={on ? 2.6 : 2} />
                      {t.label}
                    </Link>
                  );
                })}
              </div>
              <button onClick={() => setAddOpen(true)} aria-label="Ajouter une recette" className="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-full bg-mustard text-white active:scale-95">
                <Plus size={30} strokeWidth={2.6} />
              </button>
            </nav>
          )}
      <AddSheet />
      <PriceSheet />
    </div>
  );
}
