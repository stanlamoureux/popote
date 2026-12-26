// La note Popote d'un produit, sur 100. Trois parties : la nutrition (60 %), les additifs (25 %), le degré de transformation (15 %).
// C'est notre barème, pas un avis médical : il sert à comparer deux produits en rayon.

export type Nutrients = { energy?: number; sugars?: number; satFat?: number; salt?: number; fiber?: number; proteins?: number; fruits?: number };
export type Product = { code: string; name: string; brand: string; image: string; quantity: string; nutrients: Nutrients; additives: string[]; nova: number | null; ingredients: string; allergens: string[]; drink: boolean };

// Paliers par 100 g : plus on monte, plus ça pèse. Inspirés des seuils publics du Nutri-Score.
const steps = (v: number | undefined, t: number[]) => (v == null ? null : t.filter((x) => v > x).length);
const ENERGY = [335, 670, 1005, 1340, 1675, 2010, 2345, 2680, 3015, 3350];
const SUGARS = [4.5, 9, 13.5, 18, 22.5, 27, 31, 36, 40, 45];
const SATFAT = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const SALT = [0.225, 0.45, 0.675, 0.9, 1.125, 1.35, 1.575, 1.8, 2.025, 2.25];
const FIBER = [0.9, 1.9, 2.8, 3.7, 4.7];
const PROTEIN = [1.6, 3.2, 4.8, 6.4, 8];

// Additifs à limiter. Rouge : ceux qui reviennent le plus dans les mises en garde des agences sanitaires et des associations de consommateurs.
const RED: Record<string, string> = { e249: "Nitrite de potassium", e250: "Nitrite de sodium", e251: "Nitrate de sodium", e252: "Nitrate de potassium", e171: "Dioxyde de titane", e102: "Tartrazine", e104: "Jaune de quinoléine", e110: "Jaune orangé S", e122: "Azorubine", e124: "Ponceau 4R", e129: "Rouge allura", e150c: "Caramel ammoniacal", e150d: "Caramel au sulfite d'ammonium", e320: "BHA", e321: "BHT", e951: "Aspartame", e950: "Acésulfame K", e954: "Saccharine", e955: "Sucralose", e407: "Carraghénanes", e433: "Polysorbate 80", e466: "Carboxyméthylcellulose", e621: "Glutamate monosodique", e211: "Benzoate de sodium", e220: "Dioxyde de soufre", e223: "Disulfite de sodium", e338: "Acide phosphorique", e450: "Diphosphates", e451: "Triphosphates", e452: "Polyphosphates" };
// Sans souci connu : on ne les compte pas.
const GREEN = new Set(["e300", "e301", "e306", "e307", "e330", "e322", "e440", "e410", "e412", "e414", "e415", "e170", "e500", "e501", "e503", "e290", "e296", "e270", "e334", "e160a", "e160c", "e162", "e163", "e140", "e100", "e101", "e948", "e941", "e938", "e392", "e406", "e401", "e260", "e262", "e331", "e332", "e333", "e327", "e325", "e326", "e516", "e509", "e901", "e903"]);

export type Part = { label: string; score: number; weight: number; detail: string };
export type Verdict = { score: number; grade: "Excellent" | "Bon" | "Moyen" | "À éviter"; parts: Part[]; flags: { tone: "bad" | "warn" | "good"; text: string }[]; partial: boolean };

export function additiveName(tag: string) {
  const code = tag.toLowerCase();
  return { code: code.toUpperCase(), name: RED[code] || "", level: RED[code] ? ("rouge" as const) : GREEN.has(code) ? ("vert" as const) : ("orange" as const) };
}

const fr = (v?: number) => String(v ?? 0).replace(".", ",");

export function rate(p: Product): Verdict | null {
  const n = p.nutrients;
  const parts: Part[] = [];
  const flags: Verdict["flags"] = [];
  const neg = [steps(n.energy, ENERGY), steps(n.sugars, SUGARS), steps(n.satFat, SATFAT), steps(n.salt, SALT)];
  const known = neg.filter((x) => x != null).length;
  if (known >= 3) {
    const bad = neg.reduce<number>((a, x) => a + (x || 0), 0);
    const fruit = n.fruits == null ? 0 : n.fruits > 80 ? 5 : n.fruits > 60 ? 2 : n.fruits > 40 ? 1 : 0;
    const good = (steps(n.fiber, FIBER) || 0) + fruit + (bad < 11 || fruit === 5 ? steps(n.proteins, PROTEIN) || 0 : 0);
    // De -15 (le meilleur) à 40 (le pire), ramené sur 100. Les boissons sucrées sont jugées plus sévèrement.
    const raw = bad - good + (p.drink ? ((n.sugars || 0) > 8 ? 20 : (n.sugars || 0) > 2 ? 10 : 0) : 0);
    const score = Math.round(Math.max(0, Math.min(100, 100 - ((raw + 15) / 45) * 100)));
    parts.push({ label: "Nutrition", score, weight: 0.6, detail: score >= 70 ? "Bon profil nutritionnel" : score >= 40 ? "Profil moyen" : "Trop gras, sucré ou salé" });
    if ((n.sugars || 0) > 22.5 || (p.drink && (n.sugars || 0) > 5)) flags.push({ tone: "bad", text: `Très sucré : ${fr(n.sugars)} g de sucres pour 100 ${p.drink ? "ml" : "g"}` });
    else if ((n.sugars || 0) > 12) flags.push({ tone: "warn", text: `Sucré : ${fr(n.sugars)} g de sucres pour 100 g` });
    if ((n.salt || 0) > 1.5) flags.push({ tone: "bad", text: `Très salé : ${fr(n.salt)} g de sel pour 100 g` });
    else if ((n.salt || 0) > 0.9) flags.push({ tone: "warn", text: `Salé : ${fr(n.salt)} g de sel pour 100 g` });
    if ((n.satFat || 0) > 5) flags.push({ tone: "bad", text: `Riche en graisses saturées : ${fr(n.satFat)} g pour 100 g` });
    if ((n.fiber || 0) >= 4.7) flags.push({ tone: "good", text: `Riche en fibres : ${fr(n.fiber)} g pour 100 g` });
    if ((n.proteins || 0) >= 8 && !p.drink) flags.push({ tone: "good", text: `Bonne source de protéines : ${fr(n.proteins)} g pour 100 g` });
    if ((n.sugars || 0) <= 4.5 && n.sugars != null) flags.push({ tone: "good", text: "Peu de sucres" });
  }
  if (p.ingredients || p.additives.length) {
    const list = p.additives.map(additiveName);
    const red = list.filter((a) => a.level === "rouge");
    const orange = list.filter((a) => a.level === "orange");
    const score = Math.max(0, 100 - red.length * 30 - orange.length * 8);
    parts.push({ label: "Additifs", score, weight: 0.25, detail: !list.length ? "Aucun additif" : red.length ? `${red.length} additif${red.length > 1 ? "s" : ""} à éviter` : `${list.length} additif${list.length > 1 ? "s" : ""}, sans alerte` });
    for (const a of red) flags.push({ tone: "bad", text: `${a.code} ${a.name} : additif à éviter` });
    if (!list.length) flags.push({ tone: "good", text: "Aucun additif" });
  }
  if (p.nova) {
    const score = [0, 100, 85, 55, 15][p.nova] ?? 50;
    parts.push({ label: "Transformation", score, weight: 0.15, detail: ["", "Brut ou peu transformé", "Ingrédient de cuisine", "Transformé", "Ultra-transformé"][p.nova] || "" });
    if (p.nova === 4) flags.push({ tone: "bad", text: "Produit ultra-transformé" });
    if (p.nova === 1) flags.push({ tone: "good", text: "Produit brut ou peu transformé" });
  }
  if (!parts.length) return null;
  const w = parts.reduce((a, x) => a + x.weight, 0);
  let score = Math.round(parts.reduce((a, x) => a + x.score * x.weight, 0) / w);
  // La nutrition tire la note : un produit très gras ou très sucré ne se rattrape pas parce qu'il n'a pas d'additif.
  const nutrition = parts.find((x) => x.label === "Nutrition");
  if (nutrition) score = Math.min(score, nutrition.score + 10);
  // Un additif rouge plafonne la note : un produit ne peut pas être "excellent" avec.
  if (parts.some((x) => x.label === "Additifs" && x.score <= 70)) score = Math.min(score, 49);
  const order = { bad: 0, warn: 1, good: 2 };
  return { score, grade: score >= 75 ? "Excellent" : score >= 50 ? "Bon" : score >= 25 ? "Moyen" : "À éviter", parts, flags: flags.sort((a, b) => order[a.tone] - order[b.tone]), partial: parts.length < 3 || !parts.some((x) => x.label === "Nutrition") };
}
