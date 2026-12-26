"use client";

import { ArrowRight, ChevronLeft, Heart, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useApp } from "@/lib/store";
import { checkout, euro, STORES, type Ingredient, type Recipe, type Store } from "@/lib/types";

const TINTS = ["#ffd96a", "#ffb9a3", "#b4dfc4", "#cdbcf0", "#a9d6f2"];

const GROUPS: Record<string, string> = {
  "🍗": "poulet_blanc poulet_cuisse poulet_entier dinde",
  "🥩": "boeuf_hache boeuf_braiser steak_boeuf porc",
  "🥓": "lardons jambon_blanc",
  "🌭": "saucisse chorizo",
  "🐟": "saumon_frais saumon_fume poisson_blanc thon_boite",
  "🦐": "crevettes",
  "🥚": "oeuf",
  "🥛": "lait creme",
  "🧈": "beurre",
  "🥣": "yaourt_nature yaourt_grec flocons_avoine",
  "🧀": "fromage_rape mozzarella parmesan feta chevre fromage_dur fromage_frais tofu",
  "🥥": "lait_coco",
  "🍝": "pates gnocchi",
  "🍚": "riz semoule quinoa",
  "🫘": "lentilles pois_chiches haricots_boite",
  "🌾": "farine maizena chapelure levure",
  "🥖": "pain pain_burger tortilla pate_tarte pate_pizza",
  "🥔": "pomme_de_terre",
  "🍠": "patate_douce",
  "🍜": "nouilles bouillon",
  "🍅": "tomate tomate_cerise ketchup concentre_tomate tomates_concassees",
  "🧅": "oignon oignon_rouge echalote",
  "🧄": "ail",
  "🥕": "carotte",
  "🥒": "courgette concombre cornichons",
  "🍆": "aubergine",
  "🫑": "poivron",
  "🥬": "salade epinards poireau chou celeri",
  "🥦": "brocoli chou_fleur haricots_verts petits_pois",
  "🍄": "champignon",
  "🌽": "mais",
  "🥑": "avocat",
  "🎃": "courge",
  "🌶️": "piment epices pate_curry gingembre",
  "🍋": "citron citron_vert",
  "🍊": "orange",
  "🍎": "pomme",
  "🍌": "banane",
  "🍓": "fruits_rouges",
  "🥭": "mangue",
  "🫒": "huile_olive olives huile_neutre huile_sesame",
  "🍶": "vinaigre sauce_soja moutarde mayonnaise vin_cuisine",
  "🍯": "miel sirop_erable sucre",
  "🍫": "chocolat cacao",
  "🥜": "amandes noix cacahuetes sesame",
  "🌿": "herbes_fraiches pesto",
  "🧂": "sel poivre",
};
const EMOJI: Record<string, string> = {};
for (const [e, keys] of Object.entries(GROUPS)) for (const k of keys.split(" ")) EMOJI[k] = e;
export const emojiFor = (ing?: Pick<Ingredient, "key">) => (ing?.key && EMOJI[ing.key]) || "🥄";

type Coverable = Pick<Recipe, "title"> & { image_url?: string | null; ingredients?: Ingredient[] };

export function Cover({ recipe, className = "" }: { recipe: Coverable; className?: string }) {
  if (recipe.image_url) return <img src={recipe.image_url} alt="" loading="lazy" className={`object-cover ${className}`} />;
  const tint = TINTS[[...recipe.title].reduce((a, c) => a + c.charCodeAt(0), 0) % TINTS.length];
  const main = recipe.ingredients?.find((i) => i.key && EMOJI[i.key]);
  return (
    <div className={`nappe ${className}`} style={{ "--tint": tint } as React.CSSProperties} aria-hidden>
      <span className="plate">{main ? emojiFor(main) : "🍽️"}</span>
    </div>
  );
}

export function PriceTag({ amount, note, big }: { amount: number; note?: string; big?: boolean }) {
  return (
    <span className="tag">
      <b className={`display nums ${big ? "text-2xl" : "text-base"}`}>{euro(amount)}</b>
      {note && <span className="text-[11px] font-semibold">{note}</span>}
    </span>
  );
}

// Le magasin où la recette coûte le moins cher à la caisse, par personne.
export function cheapest(recipe: Pick<Recipe, "ingredients" | "servings">, prices: ReturnType<typeof useApp>["prices"]) {
  const both = (Object.keys(STORES) as Store[])
    .map((s) => ({ store: s, cost: checkout(recipe, prices, s) }))
    .filter((x) => x.cost)
    .sort((a, b) => a.cost!.perServing - b.cost!.perServing);
  return both[0] ? { store: both[0].store, perServing: both[0].cost!.perServing } : null;
}

type CardRecipe = Recipe | (Omit<Recipe, "id"> & { id?: string });

// rail : carte étroite pour les rangées qui défilent. wide : grande carte photo avec bandeau blanc.
export function RecipeCard({ recipe, onClick, store, wide, rail, note }: { recipe: CardRecipe; onClick?: () => void; store?: Store; wide?: boolean; rail?: boolean; note?: string }) {
  const { prices, shop } = useApp();
  const price = checkout(recipe, prices, store || shop)?.perServing;
  const inner = wide ? (
    <>
      <Cover recipe={recipe} className="absolute inset-0 h-full w-full" />
      <span className="absolute inset-x-3 bottom-3 flex items-center justify-between gap-3 rounded-[1.25rem] bg-white px-4 py-3 text-left">
        <span className="min-w-0">
          <span className="block truncate text-[17px] font-extrabold tracking-tight">{recipe.title}</span>
          <span className="mt-0.5 block text-[13px] font-semibold text-muted">
            {recipe.total_min ? `${recipe.total_min} min` : "Recette"}
            {price != null && <> · <b className="nums text-mustard">{euro(price)}</b> par personne</>}
          </span>
        </span>
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-mustard text-white"><ArrowRight size={20} strokeWidth={2.4} /></span>
      </span>
    </>
  ) : (
    <>
      <span className={`card-photo relative block overflow-hidden rounded-[1.5rem] bg-card ${rail ? "aspect-square" : "aspect-[4/5]"}`}>
        <Cover recipe={recipe} className="absolute inset-0 h-full w-full" />
        {recipe.total_min ? <span className="nums absolute bottom-2.5 left-2.5 rounded-full bg-white px-2.5 py-1 text-xs font-bold">{recipe.total_min} min</span> : null}
        {recipe.favorite && <span className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white"><Heart size={15} className="fill-tomato text-tomato" /></span>}
      </span>
      <span className="mt-2 block text-left">
        <span className="line-clamp-2 text-[15px] font-bold leading-[1.25]">{recipe.title}</span>
        {note ? (
          <span className="mt-0.5 line-clamp-2 block text-[13px] font-semibold text-muted">{note}</span>
        ) : price != null ? (
          <span className="mt-0.5 block text-sm font-semibold text-muted"><b className="nums font-extrabold text-mustard">{euro(price)}</b> par personne</span>
        ) : null}
      </span>
    </>
  );
  const cls = wide ? "card-photo relative block h-[210px] w-full overflow-hidden rounded-[1.9rem] bg-card" : `block active:opacity-80 ${rail ? "w-[152px] shrink-0 snap-start" : "w-full"}`;
  return onClick ? (
    <button onClick={onClick} className={cls}>
      {inner}
    </button>
  ) : (
    <Link href={`/recette/${recipe.id}`} className={cls}>
      {inner}
    </Link>
  );
}

export function TopBar({ title, right, back = true }: { title?: string; right?: ReactNode; back?: boolean }) {
  const router = useRouter();
  return (
    <div className="flex h-14 items-center gap-2 px-4">
      {back && (
        <button onClick={() => (history.length > 1 ? router.back() : router.push("/"))} aria-label="Retour" className="-ml-1 flex h-10 w-10 items-center justify-center rounded-full bg-card">
          <ChevronLeft size={22} />
        </button>
      )}
      <p className="display min-w-0 flex-1 truncate text-xl">{title}</p>
      {right}
    </div>
  );
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Fermer" className="fade absolute inset-0 bg-ink/60 backdrop-blur-[2px]" onClick={onClose} />
      <div className="rise relative max-h-[88dvh] w-full max-w-[480px] overflow-y-auto rounded-t-[2rem] bg-paper px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-ink/15" aria-hidden />
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="display text-[26px]">{title}</h2>
          <button onClick={onClose} aria-label="Fermer" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-card">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Btn({ children, variant = "dark", className = "", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "dark" | "mustard" | "light" }) {
  const styles = { dark: "bg-ink text-paper", mustard: "bg-mustard text-ink", light: "bg-card text-ink" }[variant];
  return (
    <button {...rest} className={`btn display flex h-14 w-full items-center justify-center gap-2 rounded-2xl px-5 text-lg transition active:scale-[0.98] disabled:opacity-40 ${styles} ${className}`}>
      {children}
    </button>
  );
}

export function Chip({ on, children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { on?: boolean }) {
  return (
    <button {...rest} aria-pressed={on} className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${on ? "bg-ink text-paper" : "bg-card text-ink"}`}>
      {children}
    </button>
  );
}

export function Simmer({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center gap-4 py-10 text-center" role="status">
      <div className="simmer flex gap-1.5">
        <span className="h-3 w-3 rounded-full bg-mustard" />
        <span className="h-3 w-3 rounded-full bg-tomato" />
        <span className="h-3 w-3 rounded-full bg-parsley" />
      </div>
      <p className="display text-xl">{label}</p>
    </div>
  );
}

// La pastille de profil : la photo si elle existe, sinon l'initiale. Elle clignote tant qu'aucun prénom n'est enregistré.
export function Avatar({ size = 44, className = "" }: { size?: number; className?: string }) {
  const { prefs } = useApp();
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${prefs.name ? "" : "blink"} ${className}`} style={{ width: size, height: size }}>
      {prefs.photo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={prefs.photo} alt="" className="h-full w-full rounded-full object-cover" />
      ) : (
        <span className="flex h-full w-full items-center justify-center rounded-full bg-[#e6f2ea] font-extrabold text-mustard" style={{ fontSize: size * 0.42 }}>{prefs.name ? prefs.name[0].toUpperCase() : "?"}</span>
      )}
    </span>
  );
}
