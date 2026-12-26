import type { Product } from "@/lib/score";

export const maxDuration = 30;

const FIELDS = "code,product_name,product_name_fr,generic_name_fr,brands,quantity,image_front_small_url,image_front_url,nutriments,additives_tags,nova_group,ingredients_text_fr,ingredients_text,allergens_tags,traces_tags,categories_tags,status";
// Les allergènes arrivent en anglais : on les remet en français pour les comparer aux exclusions.
const FR: Record<string, string> = { milk: "lait", nuts: "fruits à coque noix", soybeans: "soja", gluten: "gluten", eggs: "oeufs", peanuts: "arachides", fish: "poisson", crustaceans: "crevettes crustacés", molluscs: "moules mollusques", mustard: "moutarde", celery: "céleri", "sesame-seeds": "sésame", "sulphur-dioxide-and-sulphites": "sulfites", lupin: "lupin" };
const num = (v: unknown) => (v == null || v === "" || !isFinite(Number(v)) ? undefined : Math.round(Number(v) * 100) / 100);

// Lit la fiche d'un produit dans Open Food Facts (base ouverte et gratuite), puis dans les bases soeurs pour les autres rayons.
async function lookup(code: string, host: string) {
  const res = await fetch(`https://${host}/api/v2/product/${code}.json?fields=${FIELDS}&lc=fr`, { headers: { "user-agent": "Popote/1.0 (popote-orcin-one.vercel.app)" }, signal: AbortSignal.timeout(9000) });
  const j = await res.json().catch(() => null);
  return j?.status === 1 && j.product ? j.product : null;
}

export async function GET(req: Request) {
  const code = (new URL(req.url).searchParams.get("code") || "").replace(/\D/g, "");
  if (code.length < 8 || code.length > 14) return Response.json({ error: "Ce code-barres n'est pas valide." }, { status: 400 });
  try {
    const p = (await lookup(code, "world.openfoodfacts.org")) || (await lookup(code.padStart(13, "0"), "world.openfoodfacts.org"));
    if (!p) return Response.json({ error: "Produit inconnu de la base.", missing: true }, { status: 404 });
    const n = p.nutriments || {};
    const cats: string[] = p.categories_tags || [];
    const product: Product = {
      code,
      name: String(p.product_name_fr || p.product_name || p.generic_name_fr || "Produit sans nom").slice(0, 120),
      brand: String(p.brands || "").split(",")[0].trim().slice(0, 60),
      image: p.image_front_small_url || p.image_front_url || "",
      quantity: String(p.quantity || "").slice(0, 40),
      nutrients: { energy: num(n["energy-kj_100g"] ?? (n["energy-kcal_100g"] != null ? Number(n["energy-kcal_100g"]) * 4.184 : undefined)), sugars: num(n.sugars_100g), satFat: num(n["saturated-fat_100g"]), salt: num(n.salt_100g ?? (n.sodium_100g != null ? Number(n.sodium_100g) * 2.5 : undefined)), fiber: num(n.fiber_100g), proteins: num(n.proteins_100g), fruits: num(n["fruits-vegetables-nuts-estimate-from-ingredients_100g"] ?? n["fruits-vegetables-nuts_100g"]) },
      additives: [...new Set<string>((p.additives_tags || []).map((t: string) => /^(e\d{3,4}[a-h]?)(?:i{1,3}|iv|v)?$/.exec(t.replace(/^[a-z]{2}:/, ""))?.[1] || "").filter(Boolean))].slice(0, 40),
      nova: [1, 2, 3, 4].includes(Number(p.nova_group)) ? Number(p.nova_group) : null,
      ingredients: String(p.ingredients_text_fr || p.ingredients_text || "").replace(/_/g, "").slice(0, 1500),
      allergens: [...(p.allergens_tags || []), ...(p.traces_tags || [])].map((t: string) => FR[t.replace(/^[a-z]{2}:/, "")] || t.replace(/^[a-z]{2}:/, "")).slice(0, 30),
      drink: cats.includes("en:beverages") && !cats.some((c) => /milks|dairies/.test(c)),
    };
    return Response.json({ product }, { headers: { "cache-control": "public, max-age=3600" } });
  } catch {
    return Response.json({ error: "La base de produits ne répond pas. Réessaie dans un instant." }, { status: 502 });
  }
}
