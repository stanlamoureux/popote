import type { Ingredient } from "./types";

// Ce que la personne ne mange pas. Chaque famille vise des clés du catalogue et des mots dans le nom de l'ingrédient,
// pour attraper aussi les ingrédients que le catalogue ne connaît pas.
export const DIETS: { id: string; label: string; emoji: string; keys: string[]; words: string }[] = [
  { id: "gluten", label: "Gluten", emoji: "🌾", keys: ["farine", "pates", "pain", "pain_burger", "semoule", "chapelure", "pate_pizza", "pate_tarte", "tortilla", "nouilles", "gnocchi", "sauce_soja"], words: "gluten|farine|pates|pate a (pizza|tarte|pain|crepes?)|pate (feuilletee|brisee|sablee)|spaghetti|penne|tagliatelle|macaroni|coquillette|lasagne|ravioli|pain|baguette|brioche|semoule|boulgour|couscous|chapelure|panko|pizza|feuilletee|brisee|tortilla|wrap|galette|nouilles?|ramen|gnocchi|ble|biscuit|crouton|sauce soja|seitan|orge|seigle" },
  { id: "legumes_secs", label: "Légumes secs", emoji: "🫘", keys: ["lentilles", "pois_chiches", "haricots_boite"], words: "lentilles?|pois chiches?|haricots? (rouges?|blancs?|noirs?|secs?)|flageolets?|feves?|pois casses|houmous|falafel|dahl|dal\\b" },
  { id: "lentilles", label: "Lentilles", emoji: "🟤", keys: ["lentilles"], words: "lentilles?|dahl|dal\\b" },
  { id: "haricots", label: "Haricots rouges et blancs", emoji: "🫘", keys: ["haricots_boite"], words: "haricots? (rouges?|blancs?|noirs?|secs?)|flageolets?" },
  { id: "pois_chiches", label: "Pois chiches", emoji: "🧆", keys: ["pois_chiches"], words: "pois chiches?|houmous|falafel" },
  { id: "legumineuses", label: "Toutes les légumineuses", emoji: "🌱", keys: ["lentilles", "pois_chiches", "haricots_boite", "petits_pois", "cacahuetes", "tofu", "haricots_verts"], words: "lentilles?|pois chiches?|haricots?|flageolets?|feves?|pois casses|petits pois|pois gourmands?|houmous|falafel|dahl|dal\\b|cacahuetes?|arachides?|soja|tofu|edamame|tempeh|lupin" },
  { id: "choux", label: "Choux", emoji: "🥬", keys: ["chou", "chou_fleur", "brocoli"], words: "choux?|chou-fleur|brocolis?|kale|choucroute|romanesco|pak choi|bok choy" },
  { id: "porc", label: "Porc", emoji: "🐖", keys: ["porc", "lardons", "jambon_blanc", "chorizo", "saucisse"], words: "porc|lardons?|jambon|chorizo|saucisses?|saucisson|bacon|pancetta|chipolatas?|coppa|rillettes|boudin|travers|echine|guanciale|speck|andouille" },
  { id: "viande", label: "Viande", emoji: "🥩", keys: ["porc", "lardons", "jambon_blanc", "chorizo", "saucisse", "boeuf_hache", "boeuf_braiser", "steak_boeuf", "poulet_blanc", "poulet_cuisse", "poulet_entier", "dinde"], words: "porc|lardons?|jambon|chorizo|saucisses?|bacon|boeuf|veau|agneau|poulet|dinde|canard|steak|viande|merguez|volaille" },
  { id: "poisson", label: "Poisson", emoji: "🐟", keys: ["thon_boite", "saumon_frais", "saumon_fume", "poisson_blanc"], words: "thon|saumon|cabillaud|colin|poisson|sardines?|maquereau|anchois|truite|lieu|merlu|dorade|bar\\b|nuoc" },
  { id: "fruits_de_mer", label: "Fruits de mer", emoji: "🦐", keys: ["crevettes"], words: "crevettes?|moules?|calamars?|poulpe|coquilles?|saint-jacques|crabe|homard|gambas|fruits de mer|huitres?|surimi" },
  { id: "lactose", label: "Lait et fromage", emoji: "🥛", keys: ["lait", "creme", "beurre", "fromage_rape", "fromage_dur", "fromage_frais", "mozzarella", "feta", "chevre", "parmesan", "yaourt_grec", "yaourt_nature"], words: "lait(?! de coco| d'amande| d'avoine| de soja)|creme|beurre(?! de cacah)|fromage|emmental|comte|mozzarella|feta|chevre|parmesan|yaourt|ricotta|mascarpone|cheddar|gruyere|raclette|boursin|skyr|burrata|gorgonzola|bechamel|lactoserum|lactose|caseines?|babeurre|petit-lait" },
  { id: "oeufs", label: "Oeufs", emoji: "🥚", keys: ["oeuf", "mayonnaise"], words: "oeufs?|mayonnaise|omelette" },
  { id: "fruits_a_coque", label: "Fruits à coque", emoji: "🌰", keys: ["noix", "amandes"], words: "noix(?! de coco| de muscade)|noisettes?|amandes?|cajou|pistaches?|pecan|pignons?" },
  { id: "arachides", label: "Arachides", emoji: "🥜", keys: ["cacahuetes"], words: "cacahuetes?|arachides?" },
  { id: "soja", label: "Soja", emoji: "🫛", keys: ["tofu", "sauce_soja"], words: "soja|tofu|edamame|tempeh|miso" },
  { id: "alcool", label: "Alcool", emoji: "🍷", keys: ["vin_cuisine"], words: "vin\\b|vin (blanc|rouge)|biere|rhum|cognac|porto|marsala|sake|mirin|kirsch|cidre" },
  { id: "piment", label: "Piment", emoji: "🌶️", keys: ["piment"], words: "piments?|harissa|sriracha|tabasco|jalapenos?|cayenne" },
];

export type Prefs = { name: string; photo: string; exclude: string[]; custom: string[]; prices: Record<string, number> };
export const NO_PREFS: Prefs = { name: "", photo: "", exclude: [], custom: [], prices: {} };

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe");
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Prépare le filtre une fois : clés interdites, expressions à repérer dans les noms, et la liste lisible pour l'IA.
export function banList(p: Pick<Prefs, "exclude" | "custom">) {
  const on = DIETS.filter((d) => p.exclude.includes(d.id));
  const custom = p.custom.map((w) => plain(w.trim())).filter((w) => w.length > 1);
  const keys = new Set(on.flatMap((d) => d.keys));
  // Un mot libre vise aussi la clé du catalogue du même nom ("aubergine", "courgettes").
  for (const w of custom) keys.add(w.replace(/s$/, "").replace(/ /g, "_"));
  const parts = [...on.map((d) => d.words), ...custom.map((w) => `${esc(w.replace(/s$/, ""))}s?`)];
  return { keys, words: parts.length ? new RegExp(`(^|[^a-z])(${parts.join("|")})(?![a-z])`) : null, labels: [...on.map((d) => d.label.toLowerCase()), ...p.custom.map((w) => w.trim().toLowerCase()).filter(Boolean)] };
}
export type Ban = ReturnType<typeof banList>;

// L'ingrédient interdit trouvé dans la recette, ou null si elle passe. On regarde les ingrédients, le titre et les étapes.
export function banned(r: { title?: string; ingredients: Pick<Ingredient, "name" | "key">[]; steps?: string[] }, ban: Ban): string | null {
  if (!ban.keys.size && !ban.words) return null;
  for (const i of r.ingredients) {
    if (i.key && ban.keys.has(i.key)) return i.name;
    if (ban.words?.test(plain(i.name || ""))) return i.name;
  }
  if (ban.words) {
    if (r.title && ban.words.test(plain(r.title))) return r.title;
    const hit = r.steps?.find((s) => ban.words!.test(plain(s)));
    if (hit) return hit.slice(0, 40);
  }
  return null;
}

// Lit une demande libre ("refais 5 recettes sans lentilles ni porc") : les exclusions qu'elle contient et le nombre de plats demandé.
export function parseWish(text: string) {
  const t = plain(text || "");
  const exclude = new Set<string>();
  const custom: string[] = [];
  const re = /(?:\bsans|\bpas de|\bpas d'|\baucune?|\bni|\bevite(?:r|z)?(?: les| la| le| l')?|\bretire(?:r|z)?(?: les| la| le| l')?|\benleve(?:r|z)?(?: les| la| le| l')?)\s+((?:(?!\b(?:sans|ni|et|mais|avec|pour|svp|stp)\b)[a-z' -])+)/g;
  for (const m of t.matchAll(re)) {
    for (const part of m[1].split(/,| ou /)) {
      const w = part.replace(/^(de |d'|du |des |les |la |le |l')/, "").trim();
      if (w.length < 3 || w.length > 30 || /^(sucres? ajoutes?|four|cuisson|plus|trop|probleme)$/.test(w)) continue;
      const stem = w.replace(/s$/, "");
      const hits = DIETS.filter((d) => plain(d.label).includes(stem) || d.id.replace(/_/g, " ").includes(stem));
      // "lentille" vise la famille Lentilles, pas "toutes les légumineuses".
      const best = hits.sort((a, b) => a.keys.length - b.keys.length)[0];
      if (best) exclude.add(best.id);
      else custom.push(w);
    }
  }
  const n = /(\d{1,2})\s*(?:recettes?|plats?|repas|diners?|idees?)/.exec(t);
  return { exclude: [...exclude], custom, count: n ? Math.min(15, Math.max(1, Number(n[1]))) : null };
}
