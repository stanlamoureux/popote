import { runImport } from "@/lib/importer";
import { askJSON, catalog, clean, drawCover, rules, spaceClient, storeImage } from "@/lib/server";
import { banList, banned, parseWish } from "@/lib/prefs";
import { STORES, type Store } from "@/lib/types";

export const maxDuration = 180;

const json = (body: unknown, status = 200) => Response.json(body, { status });

export async function POST(req: Request) {
  const auth = await spaceClient(req.headers.get("x-popote-space"));
  if (!auth) return json({ error: "Limite du jour atteinte ou espace inconnu. Réessaie demain." }, 429);
  const { db, space } = auth;
  const body = await req.json().catch(() => ({}));
  try {
    if (body.action === "import") {
      const out = await runImport(db, space, body);
      return json(out, "error" in out ? 422 : 200);
    }

    const items = await catalog(db);
    if (body.action === "ideas") {
      const store: Store | undefined = body.store in STORES ? body.store : undefined;
      const servings = Math.min(12, Math.max(1, Number(body.servings) || 2));
      let brief = "";
      if (body.mode === "frigo")
        brief = `Propose 3 recettes différentes pour ${servings} personnes à partir de ce qu'il y a dans le frigo : ${String(body.ingredients || "").slice(0, 600)}. Utilise surtout ces ingrédients, plus les basiques du placard (huile, sel, poivre, épices, farine). N'ajoute pas plus de deux ingrédients à acheter par recette.`;
      else if (body.mode === "store" && store)
        brief = `Propose 4 plats différents pour ${servings} personnes avec des ingrédients courants de chez ${STORES[store]}. Budget : ${Number(body.budget) || 3} € maximum par personne, calculé avec les prix du catalogue. Choisis surtout des ingrédients du catalogue pour que le coût soit fiable.${body.tags ? ` Envies : ${String(body.tags).slice(0, 200)}.` : ""} Varie les protéines et les styles de cuisine.`;
      else if (body.mode === "plan" && store) {
        const meals = Math.min(10, Math.max(2, Number(body.meals) || 5));
        const budget = Math.min(150, Math.max(10, Number(body.budget) || 50));
        brief = `Compose ${meals} repas différents pour ${servings} personnes, à acheter chez ${STORES[store]} pour une semaine. Budget total : ${budget} € pour l'ensemble des repas, en comptant les paquets entiers du catalogue à acheter (un paquet entamé sert à plusieurs repas ; sel, poivre, huile, épices, farine et sucre sont déjà dans le placard). Reste en dessous du budget et dépense-en au moins les trois quarts. Chaque recette a "servings" = ${servings}. Utilise presque uniquement des ingrédients du catalogue et réutilise-les d'un repas à l'autre pour limiter le gaspillage.${body.tags ? ` Orientation : ${String(body.tags).slice(0, 200)}.` : ""} Varie les protéines et les cuisines. Cinq étapes maximum par recette, courtes.${body.wish ? ` Demande précise de la personne, à respecter en priorité : ${String(body.wish).slice(0, 400)}.` : ""}${Array.isArray(body.avoid) && body.avoid.length ? ` Ne propose pas ces plats, déjà vus : ${body.avoid.map(String).join(", ").slice(0, 600)}.` : ""}`;
      } else if (body.mode === "variant" && body.recipe)
        brief = `Voici une recette existante : ${JSON.stringify(body.recipe).slice(0, 6000)}\n\nRéécris-la en tenant compte de cette demande : ${String(body.prompt || "propose une variante").slice(0, 500)}. Garde tout ce que la demande ne concerne pas, ajuste les quantités et les étapes pour que la recette reste cohérente, et adapte le titre si le plat change vraiment. Une seule recette.`;
      else brief = `Crée une recette pour ${servings} personnes. Demande : ${String(body.prompt || "un plat simple du soir").slice(0, 500)}`;
      // Ce que la personne ne mange pas : dit à l'IA, puis vérifié sur sa réponse. Une recette qui contient un interdit ne sort jamais.
      const asked = parseWish(`${body.wish || ""} ${body.prompt || ""}`);
      const ban = banList({ exclude: [...(Array.isArray(body.exclude) ? body.exclude.map(String).slice(0, 30) : []), ...asked.exclude], custom: [...(Array.isArray(body.custom) ? body.custom.map((w: unknown) => String(w).slice(0, 40)).slice(0, 30) : []), ...asked.custom] });
      const rule = ban.labels.length ? `\n\nINTERDIT ABSOLU, allergie ou régime : aucune recette ne doit contenir ${ban.labels.join(", ")}, sous aucune forme (ni dans les ingrédients, ni dans une sauce, ni en garniture, ni en option). Choisis d'autres ingrédients.` : "";
      const ask = async (text: string) => {
        const raw = await askJSON(rules(items, store), [{ type: "text", text: `${text}${rule}\n\nRéponds avec {"recipes":[...]} où chaque élément suit le format d'une recette.` }]);
        const list = Array.isArray(raw?.recipes) ? raw.recipes : [raw];
        return list.map((r: unknown) => clean(r, items)).filter((r: { steps: string[] }) => r.steps.length);
      };
      const all = await ask(brief);
      let recipes = all.filter((r: any) => !banned(r, ban));
      const missing = all.length - recipes.length;
      if (missing && body.mode !== "variant") {
        // L'IA a glissé un interdit : on redemande seulement les plats retirés.
        const more = await ask(`${brief}\n\nPropose seulement ${missing} recette${missing > 1 ? "s" : ""} de plus, différente${missing > 1 ? "s" : ""} de : ${all.map((r: any) => r.title).join(", ")}.`).catch(() => []);
        recipes = [...recipes, ...more.filter((r: any) => !banned(r, ban)).slice(0, missing)];
      } else if (missing) {
        const again = await ask(`${brief}\n\nTa première version contenait encore un ingrédient interdit. Recommence sans.`).catch(() => []);
        recipes = again.filter((r: any) => !banned(r, ban));
      }
      if (!recipes.length && all.length) return json({ error: `Je n'ai pas réussi à éviter ${ban.labels.join(", ")}. Reformule ta demande.` }, 422);
      return json({ recipes });
    }

    if (body.action === "label") {
      const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(String(body.image || ""));
      if (!m) return json({ error: "Photo illisible. Reprends-la bien à plat." }, 400);
      const raw = await askJSON(
        `Tu lis des étiquettes de produits alimentaires. Réponds uniquement avec du JSON valide : {"name": string, "brand": string, "ingredients": string, "additives": string[], "nova": 1|2|3|4|null, "drink": boolean, "nutrients": {"energy_kj": number|null, "sugars": number|null, "sat_fat": number|null, "salt": number|null, "fiber": number|null, "proteins": number|null}, "allergens": string[]}. Les valeurs nutritionnelles sont pour 100 g ou 100 ml, telles qu'écrites sur l'étiquette ; mets null pour ce qui n'est pas lisible, n'invente rien. "additives" : les codes E en minuscules ("e330") de tous les additifs de la liste d'ingrédients, y compris ceux écrits en toutes lettres. "nova" : 1 brut, 2 ingrédient de cuisine, 3 transformé, 4 ultra-transformé, d'après la liste d'ingrédients. "allergens" en français.`,
        [{ type: "text", text: "Voici la photo de l'étiquette (liste d'ingrédients et tableau nutritionnel si visibles)." }, { type: "file", data: m[2], mediaType: m[1] }]
      );
      const n = raw?.nutrients || {};
      const f = (v: unknown) => (v == null || !isFinite(Number(v)) ? undefined : Math.round(Number(v) * 100) / 100);
      if (!raw?.ingredients && f(n.sugars) == null && f(n.salt) == null) return json({ error: "Je n'arrive pas à lire cette étiquette. Cadre la liste d'ingrédients et le tableau nutritionnel." }, 422);
      return json({ product: { code: "", name: String(raw.name || "Produit photographié").slice(0, 120), brand: String(raw.brand || "").slice(0, 60), image: "", quantity: "", nutrients: { energy: f(n.energy_kj), sugars: f(n.sugars), satFat: f(n.sat_fat), salt: f(n.salt), fiber: f(n.fiber), proteins: f(n.proteins) }, additives: (Array.isArray(raw.additives) ? raw.additives : []).map((x: unknown) => String(x).toLowerCase().replace(/[^a-z0-9]/g, "")).filter((x: string) => /^e\d{3}[a-z]?$/.test(x)).slice(0, 40), nova: [1, 2, 3, 4].includes(Number(raw.nova)) ? Number(raw.nova) : null, ingredients: String(raw.ingredients || "").slice(0, 1500), allergens: (Array.isArray(raw.allergens) ? raw.allergens : []).map(String).slice(0, 30), drink: Boolean(raw.drink) } });
    }

    if (body.action === "picture") {
      const img = await drawCover(String(body.title || "").slice(0, 140), String(body.summary || "").slice(0, 400));
      const image_url = await storeImage(db, space, img.data, img.type);
      if (!image_url) throw new Error("L'image n'a pas pu être enregistrée.");
      return json({ image_url });
    }

    if (body.action === "cover") {
      const { data: r } = await db.from("popote_recipes").select("id,title,summary").eq("id", body.id).single();
      if (!r) return json({ error: "Recette introuvable." }, 404);
      const img = await drawCover(r.title, r.summary);
      const image_url = await storeImage(db, space, img.data, img.type);
      if (!image_url) throw new Error("L'image n'a pas pu être enregistrée.");
      await db.from("popote_recipes").update({ image_url }).eq("id", r.id);
      return json({ image_url });
    }

    return json({ error: "Action inconnue." }, 400);
  } catch (e) {
    console.error("[popote]", e);
    const msg = e instanceof Error ? e.message : "Erreur inconnue";
    return json({ error: /JSON|illisible/i.test(msg) ? "La réponse est mal sortie. Réessaie." : `Ça n'a pas marché : ${msg.slice(0, 200)}` }, 500);
  }
}
