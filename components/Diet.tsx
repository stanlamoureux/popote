"use client";

import { Check, Plus, X } from "lucide-react";
import { useState } from "react";
import { DIETS } from "@/lib/prefs";
import { useApp } from "@/lib/store";

// Les ingrédients exclus, à cocher. Sert dans Options et dans la feuille rapide du menu.
export function DietPicker() {
  const { prefs, setPrefs } = useApp();
  const [word, setWord] = useState("");
  const toggle = (id: string) => setPrefs({ exclude: prefs.exclude.includes(id) ? prefs.exclude.filter((x) => x !== id) : [...prefs.exclude, id] });
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {DIETS.map((d) => {
          const on = prefs.exclude.includes(d.id);
          return (
            <button type="button" key={d.id} aria-pressed={on} onClick={() => toggle(d.id)} className={`flex items-center gap-1.5 rounded-full py-2 pl-2.5 pr-3.5 text-sm font-bold transition ${on ? "bg-ink text-white" : "bg-card"}`}>
              <span className="text-base leading-none" aria-hidden>{d.emoji}</span>
              {on ? `Sans ${d.label.toLowerCase()}` : d.label}
              {on && <Check size={14} strokeWidth={3} className="text-[#8fe3ae]" />}
            </button>
          );
        })}
        {prefs.custom.map((w) => (
          <button type="button" key={w} onClick={() => setPrefs({ custom: prefs.custom.filter((x) => x !== w) })} aria-label={`Ne plus exclure ${w}`} className="flex items-center gap-1.5 rounded-full bg-ink py-2 pl-3.5 pr-2.5 text-sm font-bold text-white">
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
    </>
  );
}
