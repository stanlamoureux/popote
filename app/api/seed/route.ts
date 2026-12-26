import { after } from "next/server";
import { askJSON, catalog, clean, drawCover, geminiCheck, hasKie, kieChatCheck, kieCheck, kieImage, rules, spaceClient, storeImage } from "@/lib/server";
import { download, fetchSource } from "@/lib/extract";
import { banList, banned } from "@/lib/prefs";
import { BANK } from "@/lib/supabase";

export const maxDuration = 300;
const TAGS = ["Équilibré", "Healthy", "Protéiné", "Végétarien", "Rapide", "Réconfortant", "Sans four", "Française", "Italienne", "Mexicaine", "Indienne", "Chinoise", "Africaine", "Antillaise", "Américaine"];

// Remplit la banque de recettes partagée : /api/seed?theme=...&n=9
// Chaque appel invente n recettes sur un thème, fabrique leur photo, puis les range dans la banque.
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const theme = (q.get("theme") || "plats du quotidien, simples et pas chers").slice(0, 300);
  const n = Math.min(10, Math.max(1, Number(q.get("n")) || 8));
  if (q.get("probe")) {
    const src = await fetchSource(q.get("probe")!).catch((e) => ({ platform: "erreur", text: String(e), image: undefined, video: undefined, author: undefined }));
    const video = src.video ? await download(src.video, 18_000_000) : null;
    return Response.json({ platform: src.platform, author: src.author, text: src.text.slice(0, 600), textLength: src.text.length, image: Boolean(src.image), videoLink: Boolean(src.video), videoBytes: video?.data.byteLength ?? 0 });
  }
  if (q.get("test")) return new Response(`Kie : ${await kieCheck()}\nGemini direct : ${await geminiCheck()}\nGemini via Kie : ${await kieChatCheck()}`, { headers: { "content-type": "text/plain; charset=utf-8" } });
  const auth = await spaceClient(BANK);
  if (!auth) return new Response("Plafond du jour atteint.", { status: 429 });
  const { db } = auth;

  // /api/seed?art=... : une illustration carrée pour l'interface, rangée avec les images de la banque.
  if (q.get("art")) {
    const img = await kieImage(q.get("art")!.slice(0, 1500), "1:1");
    return Response.json({ url: await storeImage(db, "banque", img.data, img.type) });
  }

  // /api/seed?photos=10&offset=0 : fabrique les photos manquantes des recettes déjà en banque.
  const photos = Math.min(10, Number(q.get("photos")) || 0);
  if (photos) {
    const offset = Math.max(0, Number(q.get("offset")) || 0);
    after(async () => {
      const { data } = await db.from("popote_recipes").select("id,title,summary").is("image_url", null).order("created_at").range(offset, offset + photos - 1);
      await Promise.all(
        (data || []).map(async (r) => {
          try {
            const img = await drawCover(r.title, r.summary);
            const url = await storeImage(db, "banque", img.data, img.type);
            if (url) await db.rpc("popote_bank_image", { rid: r.id, url });
          } catch (e) {
            console.warn("[popote seed photo]", r.title, e instanceof Error ? e.message : e);
          }
        })
      );
    });
    return new Response(`Banque : ${photos} photos en préparation. Kie : ${hasKie ? "oui" : "non, clé absente"}.`, { headers: { "content-type": "text/plain; charset=utf-8" } });
  }

  after(async () => {
    try {
      const items = await catalog(db);
      const { data: known } = await db.from("popote_recipes").select("title");
      // ?sans=gluten,lentilles : la série respecte ces exclusions, vérifiées avant l'ajout.
      const ban = banList({ exclude: (q.get("sans") || "").split(",").filter(Boolean), custom: [] });
      const rule = ban.labels.length ? ` INTERDIT ABSOLU : aucune recette ne doit contenir ${ban.labels.join(", ")}, sous aucune forme. Pas de pâtes, de pain, de farine, de semoule ni de sauce soja si le gluten est interdit : pars sur riz, pommes de terre, patate douce, quinoa, légumes, viandes, poissons, oeufs.` : "";
      const raw = await askJSON(rules(items), [
        {
          type: "text",
          text: `Crée ${n} recettes différentes pour une banque de recettes. Thème : ${theme}. Chaque recette est pour 2 personnes ("servings": 2). Utilise uniquement des ingrédients du catalogue (plus sel, poivre et épices), avec des quantités réalistes. Cinq étapes maximum, courtes.${rule} Ajoute à chaque recette un champ "tags" : un tableau de 1 à 3 valeurs parmi ${JSON.stringify(TAGS)}.${known?.length ? ` Ne refais pas ces plats : ${known.map((k) => k.title).join(", ").slice(0, 5000)}.` : ""}\n\nRéponds avec {"recipes":[...]}.`,
        },
      ]);
      const list = (Array.isArray(raw?.recipes) ? raw.recipes : [])
        .map((r: any) => ({
          ...clean(r, items),
          tags: (Array.isArray(r?.tags) ? r.tags : []).filter((t: unknown) => TAGS.includes(t as string)),
          image_url: null as string | null,
        }))
        .filter((r: any) => r.steps.length && !banned(r, ban));
      await Promise.all(
        list.map(async (r: { title: string; summary: string; image_url: string | null }) => {
          try {
            const img = await drawCover(r.title, r.summary);
            r.image_url = await storeImage(db, "banque", img.data, img.type);
          } catch (e) {
            console.warn("[popote seed image]", r.title, e instanceof Error ? e.message : e);
          }
        })
      );
      const { data, error } = await db.rpc("popote_bank_add", { items: list });
      console.log("[popote seed]", theme, "ajoutées :", data, error?.message || "");
    } catch (e) {
      console.error("[popote seed]", e);
    }
  });
  return new Response(`Banque : ${n} recettes en préparation. Photos Kie : ${hasKie ? "oui" : "non, clé absente"}.`, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
