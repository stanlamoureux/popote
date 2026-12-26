import { banList, banned, DIETS, type Prefs } from "./prefs";
import type { Product } from "./score";

// Un emoji par ingrédient d'étiquette, reconnu à son nom.
const ICONS: [RegExp, string][] = [
  [/sucre|sirop|glucose|fructose|dextrose|miel|caramel|maltodextrine/, "🍬"], [/sel\b|sodium/, "🧂"], [/huile|graisse|margarine/, "🫒"], [/beurre/, "🧈"],
  [/lait|lactos|creme|yaourt|fromage|caseine/, "🥛"], [/oeuf/, "🥚"], [/ble|farine|gluten|semoule|amidon|orge|seigle|avoine|cereale/, "🌾"], [/riz/, "🍚"], [/mais/, "🌽"],
  [/noisette|amande|noix|pistache|cajou/, "🌰"], [/arachide|cacahuete/, "🥜"], [/soja/, "🫛"], [/cacao|chocolat/, "🍫"], [/vanill|arome/, "🌸"],
  [/tomate/, "🍅"], [/pomme de terre/, "🥔"], [/pomme|poire/, "🍎"], [/citron|agrume|orange/, "🍋"], [/fraise|framboise|fruit/, "🍓"], [/carotte/, "🥕"], [/oignon|ail\b|echalote/, "🧅"],
  [/poulet|dinde|volaille/, "🍗"], [/porc|jambon|lard|bacon/, "🥓"], [/boeuf|viande|veau/, "🥩"], [/poisson|thon|saumon|colin/, "🐟"], [/crevette|crustace|moule/, "🦐"],
  [/eau\b/, "💧"], [/epice|poivre|paprika|curry|piment|moutarde/, "🌶️"], [/herbe|persil|basilic|thym/, "🌿"], [/levure|poudre a lever/, "🫧"], [/vinaigre|vin\b|alcool/, "🍷"],
  [/lentille|pois|haricot|feve/, "🫘"], [/legume|epinard|courgette|poivron|chou/, "🥬"], [/champignon/, "🍄"], [/cafe/, "☕"], [/the\b/, "🍵"],
];
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe");

export type Chip = { name: string; emoji: string; kind: "plain" | "additive" | "banned"; why?: string; share?: string };

// Les exclusions du profil, une par une, pour dire laquelle un ingrédient déclenche.
function rules(prefs: Pick<Prefs, "exclude" | "custom">) {
  return [
    ...DIETS.filter((d) => prefs.exclude.includes(d.id)).map((d) => ({ label: d.label.toLowerCase(), ban: banList({ exclude: [d.id], custom: [] }) })),
    ...prefs.custom.filter((w) => w.trim().length > 1).map((w) => ({ label: w.trim().toLowerCase(), ban: banList({ exclude: [], custom: [w] }) })),
  ];
}

// Découpe la liste d'ingrédients d'une étiquette en pastilles, et repère celles qui tombent sous une exclusion.
export function readLabel(p: Product, prefs: Pick<Prefs, "exclude" | "custom">) {
  const rs = rules(prefs);
  const why = (name: string) => rs.find((r) => banned({ ingredients: [{ name, key: null }] }, r.ban))?.label;
  // "Sans gluten", "peut contenir des traces de..." ne sont pas des ingrédients.
  const [main, ...rest] = p.ingredients.replace(/(\d),(\d)/g, "$1.$2").replace(/sans (gluten|lactose|sucres? ajoutes?|conservateurs?|colorants?|huile de palme)[^,.;]*/gi, "").split(/(?:peut contenir|traces? (?:eventuelles? )?d[e']|traces? possibles?)/i);
  const seen = new Set<string>();
  const chips: Chip[] = [];
  for (const raw of main.split(/[,;()\[\]{}]|\s-\s|\.\s/)) {
    const share = /(\d+(?:[.,]\d+)?)\s*%/.exec(raw)?.[1];
    const name = raw.replace(/\d+(?:[.,]\d+)?\s*%/g, "").replace(/^[^:]{0,24}:\s*/, "").replace(/[*_]/g, "").replace(/\s+/g, " ").trim().replace(/\.$/, "");
    const k = plain(name);
    if (k.length < 2 || k.length > 46 || seen.has(k) || /^(ingredients?|dont|et|de|en|ue|non ue)$|^origine\b|^fabrique|^produit/.test(k)) continue;
    seen.add(k);
    const hit = why(name);
    const additive = /\be\s?\d{3}[a-z]?\b/.test(k) || /emulsifiant|conservateur|colorant|stabilisant|epaississant|acidifiant|antioxydant|gelifiant|edulcorant|exhausteur|correcteur d'acidite|lecithine|nitrite|phosphate/.test(k);
    chips.push({ name: name[0].toUpperCase() + name.slice(1).toLowerCase(), emoji: ICONS.find(([re]) => re.test(k))?.[1] || (additive ? "🧪" : "🥄"), kind: hit ? "banned" : additive ? "additive" : "plain", why: hit, share: share ? `${share.replace(".", ",")} %` : undefined });
  }
  // Les alertes : ingrédients, allergènes déclarés et traces.
  const alerts = new Map<string, Set<string>>();
  const add = (label: string, what: string) => (alerts.get(label) || alerts.set(label, new Set()).get(label)!).add(what);
  for (const c of chips) if (c.why) add(c.why, c.name.toLowerCase());
  for (const a of p.allergens) {
    const hit = why(a.replace(/-/g, " "));
    if (hit) add(hit, "allergène déclaré");
  }
  for (const part of rest.join(",").split(/[,;.]| et /)) {
    const hit = why(part.trim());
    if (hit) add(hit, "traces possibles");
  }
  const hit = why(p.name);
  if (hit && !alerts.has(hit)) add(hit, "dans le nom du produit");
  return { chips, alerts: [...alerts].map(([label, what]) => ({ label, what: [...what].slice(0, 4) })) };
}
