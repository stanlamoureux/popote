"use client";

import { Camera, Keyboard, ScanBarcode, Trash2, TriangleAlert, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Btn, Sheet, Simmer } from "@/components/ui";
import { readLabel } from "@/lib/label";
import { additiveName, rate, type Product, type Verdict } from "@/lib/score";
import { useApp } from "@/lib/store";

type Seen = { product: Product; score: number | null; at: number };
const TONE = { Excellent: "#1e7a46", Bon: "#6aa84f", Moyen: "#e69138", "À éviter": "#cc4125" } as const;
const tint = (v: Verdict | null) => (v ? TONE[v.grade] : "#8a8f98");

async function shrink(file: File) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.85);
}

function Dial({ v, size = 132 }: { v: Verdict | null; size?: number }) {
  const r = 52;
  const len = 2 * Math.PI * r;
  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" stroke="#e7e9e3" strokeWidth="10" />
        {v && <circle cx="60" cy="60" r={r} fill="none" stroke={tint(v)} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(v.score / 100) * len} ${len}`} />}
      </svg>
      <span className="absolute text-center">
        <b className="nums block text-[34px] font-extrabold leading-none tracking-tight" style={{ color: tint(v) }}>{v ? v.score : "?"}</b>
        <span className="text-xs font-bold text-muted">sur 100</span>
      </span>
    </span>
  );
}

export default function Scan() {
  const { prefs, api, toast } = useApp();
  const video = useRef<HTMLVideoElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const busyCode = useRef("");
  const [live, setLive] = useState(false);
  const [camError, setCamError] = useState("");
  const [loading, setLoading] = useState("");
  const [typing, setTyping] = useState(false);
  const [code, setCode] = useState("");
  const [missing, setMissing] = useState("");
  const [product, setProduct] = useState<Product | null>(null);
  const [history, setHistory] = useState<Seen[]>([]);

  useEffect(() => {
    try {
      setHistory(JSON.parse(localStorage.getItem("popote-scans") || "[]"));
    } catch {}
  }, []);
  const show = useCallback((p: Product) => {
    setProduct(p);
    setLive(false);
    setHistory((h) => {
      const next = [{ product: p, score: rate(p)?.score ?? null, at: Date.now() }, ...h.filter((x) => (p.code ? x.product.code !== p.code : x.product.name !== p.name))].slice(0, 30);
      try {
        localStorage.setItem("popote-scans", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);
  const find = useCallback(async (raw: string) => {
    const c = raw.replace(/\D/g, "");
    if (c.length < 8 || busyCode.current === c) return;
    busyCode.current = c;
    navigator.vibrate?.(40);
    setLive(false);
    setLoading("Je cherche ce produit…");
    setMissing("");
    try {
      const res = await fetch(`/api/product?code=${c}`);
      const out = await res.json();
      if (out.product) show(out.product);
      else if (out.missing) setMissing(c);
      else toast(out.error || "La recherche a échoué.");
    } catch {
      toast("Pas de réseau. Réessaie.");
    }
    setLoading("");
    busyCode.current = "";
  }, [show, toast]);

  // La caméra : on lit les codes-barres en continu tant que le viseur est ouvert.
  useEffect(() => {
    if (!live) return;
    let stream: MediaStream | undefined;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        if (stop) return stream.getTracks().forEach((t) => t.stop());
        const el = video.current!;
        el.srcObject = stream;
        await el.play().catch(() => {});
        const formats = ["ean_13", "ean_8", "upc_a", "upc_e"];
        const Native = (window as any).BarcodeDetector;
        const supported: string[] = Native ? await Native.getSupportedFormats().catch(() => []) : [];
        const Detector = supported.includes("ean_13") ? Native : (await import("barcode-detector/ponyfill")).BarcodeDetector;
        const detector = new Detector({ formats });
        const loop = async () => {
          if (stop) return;
          try {
            if (el.readyState >= 2) {
              const found = await detector.detect(el);
              if (found[0]?.rawValue) return find(found[0].rawValue);
            }
          } catch {}
          timer = setTimeout(loop, 220);
        };
        loop();
      } catch {
        setCamError("Je n'ai pas accès à l'appareil photo. Autorise-le dans les réglages du navigateur, ou tape le code-barres.");
        setLive(false);
      }
    })();
    return () => {
      stop = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [live, find]);

  async function photo(f: File) {
    setLoading("Je lis l'étiquette…");
    setMissing("");
    try {
      const { product: p } = await api({ action: "label", image: await shrink(f) });
      show(p);
    } catch (e: any) {
      toast(e.message || "Lecture impossible.");
    }
    setLoading("");
  }

  const verdict = product ? rate(product) : null;
  const label = product ? readLabel(product, prefs) : null;
  const sameAs = (a: Product, b: Product) => (a.code ? a.code === b.code : a.name === b.name);
  const save = (next: Seen[]) => {
    setHistory(next);
    try {
      localStorage.setItem("popote-scans", JSON.stringify(next));
    } catch {}
  };

  return (
    <main className="px-5 pt-[max(1.25rem,env(safe-area-inset-top))]">
      <h1 className="display text-[34px]">Scanner un produit</h1>
      <p className="mt-1 text-[15px] font-medium text-muted">Vise le code-barres : je note le produit sur 100 et je te dis pourquoi.</p>
      <input ref={file} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        if (f) photo(f);
      }} />

      <div className="relative mt-5 overflow-hidden rounded-[1.9rem] bg-ink" style={{ aspectRatio: "4 / 3" }}>
        {live ? (
          <>
            <video ref={video} playsInline muted className="h-full w-full object-cover" />
            <span className="pointer-events-none absolute inset-x-[12%] top-1/2 h-[38%] -translate-y-1/2 rounded-2xl border-[3px] border-white/90 shadow-[0_0_0_999px_rgba(22,24,29,0.45)]" />
            <span className="scanline pointer-events-none absolute inset-x-[14%] top-1/2 h-[3px] rounded-full bg-[#8fe3ae]" />
            <button onClick={() => setLive(false)} aria-label="Fermer la caméra" className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white"><X size={18} /></button>
          </>
        ) : loading ? (
          <div className="flex h-full items-center justify-center text-white"><Simmer label={loading} /></div>
        ) : (
          <button onClick={() => { setCamError(""); setMissing(""); setLive(true); }} className="flex h-full w-full flex-col items-center justify-center gap-4 text-white active:opacity-80">
            <span className="relative flex h-24 w-24 items-center justify-center">
              <span className="pulse-ring !border-[#8fe3ae]" aria-hidden />
              <span className="pulse-ring !border-[#8fe3ae]" aria-hidden />
              <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-mustard"><ScanBarcode size={34} /></span>
            </span>
            <span className="text-lg font-extrabold">Touche pour scanner</span>
          </button>
        )}
      </div>
      {camError && <p className="mt-3 rounded-2xl bg-[#fde8e4] px-4 py-3 text-sm font-bold text-[#8a2b1c]" role="alert">{camError}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button onClick={() => setTyping(true)} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-card text-sm font-bold"><Keyboard size={17} />Taper le code</button>
        <button onClick={() => file.current?.click()} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-card text-sm font-bold"><Camera size={17} />Photo d'étiquette</button>
      </div>

      {missing && (
        <section className="mt-4 rounded-[1.5rem] bg-card p-5">
          <h2 className="display text-xl">Ce produit n'est pas encore dans la base.</h2>
          <p className="mt-1.5 text-sm font-medium text-muted">Code {missing}. Prends en photo la liste d'ingrédients et le tableau nutritionnel au dos : je le note quand même.</p>
          <Btn variant="mustard" className="mt-4" onClick={() => file.current?.click()}><Camera size={18} />Photographier l'étiquette</Btn>
        </section>
      )}

      {history.length > 0 && (
        <section className="mt-7">
          <div className="flex items-baseline justify-between">
            <h2 className="display text-xl">Derniers produits</h2>
            <button onClick={() => { if (confirm(`Effacer les ${history.length} produits scannés ?`)) { save([]); toast("Historique effacé"); } }} className="text-sm font-bold text-muted underline underline-offset-4">Tout effacer</button>
          </div>
          <ul className="mt-3 space-y-2">
            {history.map((h) => (
              <li key={h.product.code || h.product.name + h.at} className="flex items-center gap-2">
                <button onClick={() => setProduct(h.product)} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl bg-card p-2.5 pr-3 text-left active:opacity-80">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {h.product.image ? <img src={h.product.image} alt="" className="h-14 w-14 shrink-0 rounded-xl bg-white object-contain" /> : <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-white text-2xl" aria-hidden>🛒</span>}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold leading-tight">{h.product.name}</span>
                    {readLabel(h.product, prefs).alerts.length > 0 ? <span className="mt-0.5 flex items-center gap-1 truncate text-[13px] font-bold text-[#cc4125]"><TriangleAlert size={13} strokeWidth={2.6} />Ingrédient exclu</span> : <span className="mt-0.5 block truncate text-[13px] font-medium text-muted">{h.product.brand || "Marque inconnue"}</span>}
                  </span>
                  <b className="nums flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-white" style={{ background: h.score == null ? "#8a8f98" : h.score >= 75 ? TONE.Excellent : h.score >= 50 ? TONE.Bon : h.score >= 25 ? TONE.Moyen : TONE["À éviter"] }}>{h.score ?? "?"}</b>
                </button>
                <button onClick={() => save(history.filter((x) => x !== h))} aria-label={`Supprimer ${h.product.name}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-card text-muted active:scale-95"><X size={17} /></button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-6 text-xs leading-relaxed text-muted">La note Popote est notre propre barème : 60 % nutrition, 25 % additifs, 15 % degré de transformation. Les fiches viennent d'Open Food Facts, une base ouverte remplie par ses utilisateurs : une fiche peut être incomplète ou en retard sur l'emballage. Ce n'est pas un avis médical.</p>

      <Sheet open={typing} onClose={() => setTyping(false)} title="Taper le code-barres">
        <form className="space-y-3" onSubmit={(e) => {
          e.preventDefault();
          setTyping(false);
          find(code);
          setCode("");
        }}>
          <input autoFocus inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 14))} placeholder="3017620422003" aria-label="Les chiffres sous le code-barres" className="nums h-16 w-full rounded-2xl bg-card px-5 text-2xl font-extrabold tracking-wide outline-none placeholder:text-muted/40 focus:ring-2 focus:ring-ink" />
          <Btn variant="mustard" disabled={code.length < 8}>Chercher ce produit</Btn>
        </form>
      </Sheet>

      <Sheet open={!!product} onClose={() => setProduct(null)} title={product?.brand || "Produit"}>
        {product && (
          <div className="max-h-[70dvh] overflow-y-auto pb-1">
            <div className="flex items-center gap-4">
              <Dial v={verdict} />
              <div className="min-w-0">
                <p className="text-xl font-extrabold leading-tight tracking-tight">{product.name}</p>
                {product.quantity && <p className="mt-0.5 text-sm font-medium text-muted">{product.quantity}</p>}
                <p className="mt-2 inline-block rounded-full px-3 py-1 text-sm font-extrabold text-white" style={{ background: tint(verdict) }}>{verdict ? verdict.grade : "Pas assez d'infos"}</p>
              </div>
            </div>
            {label && label.alerts.length > 0 ? (
              <div className="mt-4 rounded-2xl bg-[#cc4125] p-4 text-white" role="alert">
                <p className="flex items-center gap-2 text-[15px] font-extrabold"><TriangleAlert size={19} strokeWidth={2.6} />Pas pour toi : {label.alerts.length > 1 ? `${label.alerts.length} exclusions touchées` : `contient ${label.alerts[0].label}`}</p>
                <ul className="mt-2 space-y-1 text-sm font-semibold text-white/90">
                  {label.alerts.map((a) => <li key={a.label}><b className="text-white">Sans {a.label}</b> : {a.what.join(", ")}</li>)}
                </ul>
              </div>
            ) : prefs.exclude.length + prefs.custom.length > 0 && product.ingredients ? (
              <p className="mt-4 rounded-2xl bg-[#e6f2ea] px-4 py-3 text-sm font-bold text-[#1f4d33]">Rien de ce que tu as exclu dans la liste d'ingrédients.</p>
            ) : null}
            {label && label.chips.length > 0 && (
              <section className="mt-5">
                <h3 className="text-sm font-bold text-muted">{label.chips.length} ingrédient{label.chips.length > 1 ? "s" : ""}, du plus présent au moins présent</h3>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {label.chips.map((c, i) => (
                    <li key={c.name + i} className={`flex items-center gap-1.5 rounded-full py-1.5 pl-2 pr-3 text-[13px] font-bold ${c.kind === "banned" ? "bg-[#cc4125] text-white" : c.kind === "additive" ? "bg-[#fdf0dc] text-[#7a4a0c]" : "bg-card"}`}>
                      <span className="text-[15px] leading-none" aria-hidden>{c.emoji}</span>
                      {c.name}
                      {c.share && <span className={`nums rounded-full px-1.5 py-0.5 text-[11px] ${c.kind === "banned" ? "bg-white/20" : "bg-white"}`}>{c.share}</span>}
                    </li>
                  ))}
                </ul>
                <p className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-muted">
                  <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#cc4125]" />exclu par toi</span>
                  <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#f1c27d]" />additif</span>
                </p>
              </section>
            )}
            {verdict ? (
              <>
                <ul className="mt-4 space-y-2">
                  {verdict.parts.map((p) => (
                    <li key={p.label} className="rounded-2xl bg-card px-4 py-3">
                      <div className="flex items-baseline justify-between gap-3">
                        <span className="font-bold">{p.label}</span>
                        <span className="nums text-sm font-extrabold">{p.score} / 100</span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-white"><div className="h-full rounded-full" style={{ width: `${p.score}%`, background: p.score >= 75 ? TONE.Excellent : p.score >= 50 ? TONE.Bon : p.score >= 25 ? TONE.Moyen : TONE["À éviter"] }} /></div>
                      <p className="mt-1.5 text-[13px] font-medium text-muted">{p.detail}</p>
                    </li>
                  ))}
                </ul>
                {verdict.flags.length > 0 && (
                  <ul className="mt-4 space-y-1.5">
                    {verdict.flags.map((f) => (
                      <li key={f.text} className="flex items-start gap-2.5 text-sm font-semibold">
                        <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: f.tone === "bad" ? TONE["À éviter"] : f.tone === "warn" ? TONE.Moyen : TONE.Excellent }} />
                        {f.text}
                      </li>
                    ))}
                  </ul>
                )}
                {verdict.partial && <p className="mt-3 text-xs font-medium text-muted">Fiche incomplète : la note ne compte que {verdict.parts.map((p) => p.label.toLowerCase()).join(" et ")}. Une photo de l'étiquette la rendra plus juste.</p>}
              </>
            ) : (
              <p className="mt-4 text-sm font-medium text-muted">La fiche de ce produit est vide. Prends l'étiquette en photo pour obtenir une note.</p>
            )}
            {product.additives.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {product.additives.map(additiveName).map((a) => (
                  <span key={a.code} className="rounded-full px-2.5 py-1 text-xs font-extrabold text-white" style={{ background: a.level === "rouge" ? TONE["À éviter"] : a.level === "orange" ? TONE.Moyen : TONE.Bon }}>{a.code}{a.name ? ` ${a.name}` : ""}</span>
                ))}
              </div>
            )}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <Btn variant="light" onClick={() => { save(history.filter((h) => !sameAs(h.product, product))); setProduct(null); toast("Scan supprimé"); }}><Trash2 size={17} />Supprimer</Btn>
              <Btn variant="mustard" onClick={() => { setProduct(null); setLive(true); }}>Scanner un autre</Btn>
            </div>
          </div>
        )}
      </Sheet>
    </main>
  );
}
