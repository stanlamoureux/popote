"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { Btn, emojiFor, TopBar } from "@/components/ui";
import { useApp } from "@/lib/store";
import { euro, STORES } from "@/lib/types";

export default function ShoppingList() {
  const { shopping: s, tick, clearShopping, toast } = useApp();
  if (!s)
    return (
      <main className="pt-[max(0.5rem,env(safe-area-inset-top))]">
        <TopBar title="Mes courses" />
        <div className="mx-4 mt-8 rounded-3xl bg-card p-6 text-center">
          <p className="display text-2xl">Pas de liste en cours.</p>
          <p className="mt-2 text-muted">Compose un menu, valide-le, et la liste de courses arrive ici, paquet par paquet.</p>
          <Link href="/petits-prix" className="mt-4 inline-block font-bold text-mustard underline underline-offset-4">Composer un menu</Link>
        </div>
      </main>
    );
  const buy = s.lines.filter((l) => !l.pantry);
  const pantry = s.lines.filter((l) => l.pantry);
  const got = buy.filter((l) => s.done.includes(l.key));
  const spent = got.reduce((a, l) => a + l.cost, 0);
  const all = got.length === buy.length;
  const Row = ({ l }: { l: (typeof s.lines)[number] }) => {
    const on = s.done.includes(l.key);
    return (
      <li>
        <button aria-pressed={on} onClick={() => tick(l.key)} className={`flex w-full items-center gap-3 rounded-2xl bg-card p-2.5 pr-4 text-left transition ${on ? "opacity-45" : ""}`}>
          <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-mustard bg-mustard text-white" : "border-ink/20 bg-white"}`}>{on && <Check size={15} strokeWidth={3} />}</span>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-xl" aria-hidden>{emojiFor({ key: l.key })}</span>
          <span className="min-w-0 flex-1">
            <span className={`block truncate font-bold leading-tight ${on ? "line-through" : ""}`}>{l.label}</span>
            <span className="mt-0.5 block truncate text-sm font-medium text-muted">{l.detail}</span>
          </span>
          {l.cost > 0 && <b className="nums shrink-0 text-sm">{euro(l.cost)}</b>}
        </button>
      </li>
    );
  };
  return (
    <main className="pb-6 pt-[max(0.5rem,env(safe-area-inset-top))]">
      <TopBar title={`Courses chez ${STORES[s.store]}`} />
      <div className="px-4">
        <section className="rounded-3xl bg-ink p-5 text-white">
          <div className="flex items-end justify-between">
            <span className="text-sm font-bold text-white/70">{got.length} sur {buy.length} dans le caddie</span>
            <b className="nums text-[28px] font-extrabold leading-none tracking-tight text-[#8fe3ae]">{euro(spent)}</b>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-[#8fe3ae] transition-all" style={{ width: `${buy.length ? (got.length / buy.length) * 100 : 0}%` }} /></div>
          <p className="mt-3 text-sm text-white/80">{all ? "Tout est dans le caddie. Direction la caisse." : <>Total prévu à la caisse : <b className="nums text-white">{euro(s.total)}</b>.</>}</p>
        </section>
        <p className="mt-3 text-sm font-medium text-muted">Pour {s.dishes.join(", ")}.</p>

        <h2 className="display mb-3 mt-6 text-xl">À acheter</h2>
        <ul className="space-y-2">{buy.filter((l) => !s.done.includes(l.key)).concat(got).map((l) => <Row key={l.key} l={l} />)}</ul>

        {pantry.length > 0 && (
          <>
            <h2 className="display mb-1 mt-7 text-xl">À vérifier dans le placard</h2>
            <p className="mb-3 text-sm font-medium text-muted">Pas comptés dans le total. Coche ceux que tu as.</p>
            <ul className="space-y-2">{pantry.map((l) => <Row key={l.key} l={l} />)}</ul>
          </>
        )}
        {s.extras.length > 0 && <p className="mt-5 text-sm text-muted">À prévoir aussi, sans prix : {s.extras.join(", ")}.</p>}

        <Link href="/dossier/a-ranger" className="btn display mt-7 flex h-14 w-full items-center justify-center rounded-2xl bg-mustard text-lg text-white">Voir mes recettes à cuisiner</Link>
        <Btn variant="light" className="mt-2" onClick={() => { if (confirm("Effacer cette liste de courses ?")) { clearShopping(); toast("Liste effacée"); } }}>Effacer la liste</Btn>
      </div>
    </main>
  );
}
