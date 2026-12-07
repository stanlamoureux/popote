import type { SupabaseClient } from "@supabase/supabase-js";
import { download, fetchSource, type Source } from "./extract";
import { askJSON, catalog, clean, rules, storeImage } from "./server";
import type { Recipe } from "./types";

type Input = { url?: unknown; text?: unknown; image?: unknown };
export type ImportResult = { recipe: Recipe } | { error: string; needText: true };

// Lien, texte ou photo -> fiche recette enregistrée dans l'espace.
export async function runImport(db: SupabaseClient, space: string, body: Input): Promise<ImportResult> {
  const items = await catalog(db);
  const url: string | null = typeof body.url === "string" && /^https?:\/\//.test(body.url) ? body.url : null;
  const pasted: string = typeof body.text === "string" ? body.text.slice(0, 15000) : "";
  const photo = typeof body.image === "string" ? body.image.match(/^data:(image\/\w+);base64,(.+)$/) : null;
  let src: Source = { platform: "texte", text: "" };
  if (url) src = await fetchSource(url).catch(() => ({ platform: "web", text: "" }));

  const video = src.video ? await download(src.video, 18_000_000) : null;
  if (!src.text && !pasted && !photo && !video)
    return { error: "Je n'arrive pas à lire ce lien. Colle la légende de la vidéo ici et je m'occupe du reste.", needText: true };

  const intro = [
    url && `Lien : ${url}`,
    src.author && `Auteur : ${src.author}`,
    src.text && `Légende ou texte de la page :\n${src.text}`,
    pasted && `Texte fourni par l'utilisateur :\n${pasted}`,
    video && "La vidéo est jointe : écoute ce qui est dit et regarde ce qui est montré pour compléter les quantités et les étapes.",
    photo && "Une photo est jointe : si c'est une recette écrite, retranscris-la ; si c'est un plat, propose la recette la plus probable.",
  ]
    .filter(Boolean)
    .join("\n\n");
  const ask = (withVideo: boolean) =>
    askJSON(rules(items), [
      { type: "text", text: `Transforme ce contenu en fiche recette.\n\n${intro}` },
      ...(photo ? [{ type: "file" as const, data: photo[2], mediaType: photo[1] }] : []),
      ...(withVideo && video ? [{ type: "file" as const, data: video.data, mediaType: "video/mp4", url: src.video }] : []),
    ]);
  let raw;
  try {
    raw = await ask(true);
  } catch (e) {
    if (!video || (!src.text && !pasted && !photo)) throw e;
    raw = await ask(false);
  }
  if (raw?.is_recipe === false)
    return { error: "Je ne trouve pas de recette là-dedans. Colle la légende ou le texte de la recette et je la mets en forme.", needText: true };

  let image_url: string | null = null;
  if (photo) image_url = await storeImage(db, space, Buffer.from(photo[2], "base64"), photo[1]);
  else if (src.image) {
    const img = await download(src.image, 5_000_000);
    if (img) image_url = await storeImage(db, space, img.data, img.type);
  }
  const { data, error } = await db
    .from("popote_recipes")
    .insert({ ...clean(raw, items), image_url, source_url: url, source: url ? src.platform : photo ? "photo" : "texte", author: src.author || null })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return { recipe: data as Recipe };
}
