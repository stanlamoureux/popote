import { after } from "next/server";
import { runImport } from "@/lib/importer";
import { spaceClient } from "@/lib/server";
import { firstUrl } from "@/lib/types";

export const maxDuration = 180;

const say = (text: string, status = 200) => new Response(text, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

// Appelé par le raccourci iPhone depuis la feuille de partage : /api/share?espace=CODE&url=LIEN
// Répond tout de suite, puis fabrique la fiche en arrière-plan.
export async function GET(req: Request) {
  const at = req.url.indexOf("url=");
  const rest = at < 0 ? "" : req.url.slice(at + 4);
  let link = firstUrl(rest);
  try {
    link = firstUrl(decodeURIComponent(rest)) || link;
  } catch {}
  if (!link) return say("Popote n'a pas reçu de lien.", 400);
  const auth = await spaceClient(new URL(req.url).searchParams.get("espace"));
  if (!auth) return say("Code d'espace inconnu ou limite du jour atteinte. Recopie l'adresse depuis Popote > Mon espace.", 403);
  const { db, space } = auth;
  const url = link;

  after(async () => {
    let problem = "";
    try {
      const out = await runImport(db, space, { url });
      if ("error" in out) problem = out.error;
    } catch (e) {
      console.error("[popote share]", e);
      problem = "L'import a échoué. Ouvre le lien d'origine, copie la légende et ajoute-la avec le bouton +.";
    }
    if (problem) await db.from("popote_recipes").insert({ title: "Import à terminer", summary: problem, source_url: url, source: "partage" });
  });
  return say("C'est noté. Ta recette arrive dans Popote d'ici une minute.");
}
