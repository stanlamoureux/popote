import type { SupabaseClient } from "@supabase/supabase-js";
import { generateImage, generateText } from "ai";
import { download } from "./extract";
import { dbFor, isSpace } from "./supabase";
import { withPacks, type Ingredient, type PriceItem, type Store } from "./types";

const MODEL = process.env.AI_MODEL || "google/gemini-3.8-flash";
const IMAGE_MODEL = process.env.IMAGE_MODEL || "openai/gpt-image-2";
// Les noms de variables sont acceptés en majuscules ou en minuscules.
// Une clé collée plusieurs fois ou avec des retours à la ligne : on ne garde que le premier morceau.
const key = (v?: string) => (v || "").trim().split(/\s+/)[0] || undefined;
const CLAUDE_KEY = key(process.env.ANTHROPIC_API_KEY || process.env.anthropic_api_key);
const GEMINI_KEY = key(process.env.GEMINI_API_KEY || process.env.gemini_api_key);
const KIE_KEY = key(process.env.KIE_API_KEY || process.env.kie_api_key || process.env.kieai || process.env.KIEAI || process.env.KIE_AI || process.env.kie_ai || process.env.kie || process.env.KIE);
export const hasKie = Boolean(KIE_KEY);

// Pas de compte : le code d'espace sert de clé. popote_hit() compte les appels du jour et coupe au-delà du plafond.
export async function spaceClient(code: string | null) {
  if (!isSpace(code)) return null;
  const space = code.toLowerCase();
  const db = dbFor(space);
  const { data: ok } = await db.rpc("popote_hit");
  return ok ? { db, space } : null;
}

let catalogCache: PriceItem[] | null = null;
export async function catalog(db: SupabaseClient) {
  if (!catalogCache) {
    const { data } = await db.from("popote_prices").select("*").order("key");
    catalogCache = withPacks(data || []);
  }
  return catalogCache;
}

const SHAPE =
  '{"is_recipe":true,"title":"","summary":"","total_min":30,"servings":2,"difficulty":"Facile","ingredients":[{"group":"","name":"","qty":200,"unit":"g","key":"","base":200}],"steps":[""]}';

export function rules(items: PriceItem[], store?: Store) {
  const lines = items.map((p) => `${p.key} | ${p.label} | ${p.unit}${store ? (p.pack ? ` | ${p.packLabel} : ${p.packPrice[store].toFixed(2)} €` : ` | ${p[store].toFixed(2)} € par ${p.unit === "piece" ? "pièce" : p.unit}`) : ""}`).join("\n");
  return `Tu rédiges des fiches recettes pour une appli de cuisine française. Réponds uniquement avec du JSON valide, sans texte autour ni balises.
Format d'une recette : ${SHAPE}
Règles :
- Tout en français, même si la source est dans une autre langue. Unités métriques : g, ml, c. à s., c. à c. Convertis cups, oz et lb.
- "is_recipe" vaut false si le contenu ne contient pas de recette exploitable.
- "group" : la partie du plat ("Marinade", "Sauce", "Garniture"), ou "" s'il n'y a qu'une partie.
- "qty" : un nombre ou null. "unit" : l'unité affichée, "" quand on compte des pièces. Si la source ne donne pas une quantité, estime-la pour le nombre de portions.
- "key" : la clé du catalogue la plus proche de l'ingrédient, sinon null. "base" : la quantité convertie dans l'unité du catalogue (grammes pour kg, millilitres pour l, nombre pour piece), sinon null. 1 c. à s. = 15 ml ou 15 g, 1 c. à c. = 5 ml ou 5 g, une pincée = 1 g.
- "steps" : des étapes courtes à l'infinitif, sans numéro, avec les temps et températures.
- "summary" : une phrase simple qui décrit le plat. "difficulty" : Facile, Moyen ou Difficile. "total_min" : préparation + cuisson.
Catalogue (clé | produit | unité${store ? " | paquet vendu en rayon et son prix" : ""}) :
${lines}`;
}

type Part = { type: "text"; text: string } | { type: "file"; data: Uint8Array | string; mediaType: string; url?: string };

// Avec une clé ANTHROPIC_API_KEY, on appelle Claude en direct (texte et images, pas de vidéo). Sinon, Vercel AI Gateway.
async function askClaude(system: string, content: Part[]) {
  const blocks = content.flatMap((p): object[] =>
    p.type === "text"
      ? [{ type: "text", text: p.text }]
      : p.mediaType.startsWith("image/")
        ? [{ type: "image", source: { type: "base64", media_type: p.mediaType, data: typeof p.data === "string" ? p.data : Buffer.from(p.data).toString("base64") } }]
        : []
  );
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": CLAUDE_KEY!, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5", max_tokens: 16000, system, messages: [{ role: "user", content: blocks }] }),
    signal: AbortSignal.timeout(120000),
  });
  const out = await res.json().catch(() => null);
  if (!res.ok) throw new Error(out?.error?.message || `Claude a répondu ${res.status}`);
  return ((out?.content || []) as { text?: string }[]).map((c) => c.text || "").join("");
}

// Avec une clé GEMINI_API_KEY, Gemini lit aussi la vidéo des Reels.
async function askGemini(system: string, content: Part[]) {
  const parts = content.map((p) => (p.type === "text" ? { text: p.text } : { inline_data: { mime_type: p.mediaType, data: typeof p.data === "string" ? p.data : Buffer.from(p.data).toString("base64") } }));
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || "gemini-flash-latest"}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": GEMINI_KEY! },
    body: JSON.stringify({ system_instruction: { parts: [{ text: system }] }, contents: [{ role: "user", parts }], generationConfig: { temperature: 0.4, responseMimeType: "application/json" } }),
    signal: AbortSignal.timeout(150000),
  });
  const out = await res.json().catch(() => null);
  if (!res.ok) throw new Error(out?.error?.message || `Gemini a répondu ${res.status}`);
  return ((out?.candidates?.[0]?.content?.parts || []) as { text?: string }[]).map((c) => c.text || "").join("");
}

// Gemini servi par Kie (format OpenAI), payé avec les crédits Kie. Les images partent en data URL, la vidéo par son lien.
const KIE_CHAT = (process.env.KIE_CHAT_MODELS || "gemini-3-flash,gemini-2.5-flash,gemini-3.5-flash,gemini-3.1-flash,gemini-2.5-pro,gemini-3.1-pro").split(",");
let good = "";
async function askKie(system: string, content: Part[]) {
  const parts = content.flatMap((p): object[] => {
    if (p.type === "text") return [{ type: "text", text: p.text }];
    if (p.mediaType.startsWith("image/")) return [{ type: "image_url", image_url: { url: `data:${p.mediaType};base64,${typeof p.data === "string" ? p.data : Buffer.from(p.data).toString("base64")}` } }];
    return p.url ? [{ type: "image_url", image_url: { url: p.url } }] : [];
  });
  let last = "";
  for (const model of good ? [good] : KIE_CHAT) {
    try {
      const res = await fetch(`https://api.kie.ai/${model}/v1/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${KIE_KEY}` },
        body: JSON.stringify({ messages: [{ role: "system", content: system }, { role: "user", content: parts }], stream: false, include_thoughts: false, reasoning_effort: "low" }),
        signal: AbortSignal.timeout(150000),
      });
      const out = await res.json().catch(() => null);
      const text = out?.choices?.[0]?.message?.content;
      if (typeof text === "string" && text.trim()) {
        good = model;
        return text;
      }
      last += ` | `${model} : ${String(out?.msg || out?.error?.message || res.status).slice(0, 200)}`;
    } catch (e) {
      last += ` | ${model} : ${e instanceof Error ? e.message : e}`;
    }
  }
  throw new Error(last || "Kie n'a pas répondu.");
}

// Ordre : Gemini en direct, puis Gemini via Kie, puis Claude, sinon Vercel AI Gateway. On passe au suivant quand un compte est à sec.
export async function askJSON(system: string, content: Part[]) {
  const chain: [string, () => Promise<string>][] = [];
  if (GEMINI_KEY) chain.push(["Gemini", () => askGemini(system, content)]);
  if (KIE_KEY) chain.push(["Kie", () => askKie(system, content)]);
  if (CLAUDE_KEY) chain.push(["Claude", () => askClaude(system, content)]);
  if (!chain.length) chain.push(["Gateway", async () => (await generateText({ model: MODEL, system, messages: [{ role: "user", content }], temperature: 0.4 })).text]);
  let text = "";
  for (const [name, run] of chain) {
    try {
      text = await run();
      if (text.includes("{")) break;
    } catch (e) {
      console.warn(`[popote] ${name} a échoué :`, e instanceof Error ? e.message : e);
      if (name === chain[chain.length - 1][0]) throw e;
    }
  }
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("Réponse illisible, réessaie.");
  return JSON.parse(text.slice(a, b + 1));
}

const num = (v: unknown) => (typeof v === "number" && isFinite(v) ? v : null);
const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function clean(raw: any, items: PriceItem[]) {
  const keys = new Set(items.map((p) => p.key));
  const ingredients: Ingredient[] = (Array.isArray(raw?.ingredients) ? raw.ingredients : [])
    .map((i: any) => ({
      group: str(i?.group, 60),
      name: str(i?.name, 120),
      qty: num(i?.qty),
      unit: str(i?.unit, 20),
      key: keys.has(i?.key) ? i.key : null,
      base: keys.has(i?.key) ? num(i?.base) : null,
    }))
    .filter((i: Ingredient) => i.name);
  return {
    title: str(raw?.title, 140) || "Recette sans nom",
    summary: str(raw?.summary, 400),
    total_min: num(raw?.total_min),
    servings: Math.min(20, Math.max(1, Math.round(num(raw?.servings) || 2))),
    difficulty: ["Facile", "Moyen", "Difficile"].includes(raw?.difficulty) ? raw.difficulty : "Facile",
    ingredients,
    steps: (Array.isArray(raw?.steps) ? raw.steps : []).map((s: unknown) => str(s, 900)).filter(Boolean),
  };
}

// Les photos sont ramenées à 900 px de large : elles s'affichent vite dans les grilles.
async function slim(data: Uint8Array, type: string) {
  try {
    const sharp = (await import("sharp")).default;
    const out = await sharp(data).rotate().resize({ width: 900, withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
    return { data: new Uint8Array(out), type: "image/jpeg" };
  } catch {
    return { data, type };
  }
}

export async function storeImage(db: SupabaseClient, uid: string, raw: Uint8Array, rawType: string) {
  const { data, type } = await slim(raw, rawType);
  const ok = ["image/jpeg", "image/png", "image/webp"].includes(type) ? type : "image/jpeg";
  const path = `${uid}/${crypto.randomUUID()}.${ok.split("/")[1].replace("jpeg", "jpg")}`;
  const { error } = await db.storage.from("popote").upload(path, data, { contentType: ok, cacheControl: "31536000" });
  if (error) return null;
  return db.storage.from("popote").getPublicUrl(path).data.publicUrl;
}

// Kie : on crée une tâche, puis on interroge son état jusqu'à obtenir l'image.
async function kieImage(prompt: string) {
  const headers = { "content-type": "application/json", authorization: `Bearer ${KIE_KEY}` };
  const made = await fetch("https://api.kie.ai/api/v1/jobs/createTask", {
    method: "POST",
    headers,
    body: JSON.stringify({ model: process.env.KIE_MODEL || "google/nano-banana", input: { prompt, output_format: "jpeg", aspect_ratio: "4:5" } }),
  }).then((r) => r.json());
  const id = made?.data?.taskId;
  if (!id) throw new Error(made?.msg || "Kie n'a pas lancé l'image.");
  for (let i = 0; i < 45; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const task = (await fetch(`https://api.kie.ai/api/v1/jobs/recordInfo?taskId=${id}`, { headers }).then((r) => r.json()))?.data;
    if (task?.state === "fail") throw new Error(task.failMsg || "Kie n'a pas pu créer l'image.");
    if (task?.state === "success") {
      const url = JSON.parse(task.resultJson || "{}").resultUrls?.[0];
      const img = url ? await download(url, 5_000_000) : null;
      if (!img) throw new Error("L'image de Kie est illisible.");
      return img;
    }
  }
  throw new Error("L'image met trop de temps à arriver.");
}

export async function drawCover(title: string, summary: string) {
  if (KIE_KEY)
    return kieImage(
      `Photographie culinaire professionnelle, ultra réaliste, d'un plat fait maison : ${title}. ${summary} Une seule assiette généreuse, cadrée serrée, vue de trois quarts à 45 degrés, posée sur un plan de travail en bois clair ou en pierre. Lumière naturelle de fenêtre sur le côté, ombres douces, faible profondeur de champ, textures nettes et appétissantes, couleurs naturelles non saturées. Style magazine de cuisine, photo prise au reflex 50 mm. Aucun texte, aucun logo, aucune main, aucune personne, pas de rendu 3D ni d'illustration.`
    );
  const { images } = await generateImage({
    model: IMAGE_MODEL,
    prompt: `Photo culinaire réaliste et appétissante de : ${title}. ${summary} Plat dressé dans une assiette sur une table, vue de trois quarts, lumière naturelle douce, faible profondeur de champ. Aucun texte, aucun logo, aucune personne.`,
    size: "1024x1024",
  });
  const img = images[0];
  return { data: Buffer.from(img.base64, "base64") as Uint8Array, type: img.mediaType || "image/png" };
}

// Diagnostic : dit si Kie accepte la clé depuis nos serveurs, sans jamais montrer la clé.
export async function kieCheck() {
  if (!KIE_KEY) return "clé absente";
  try {
    const r = await fetch("https://api.kie.ai/api/v1/chat/credit", { headers: { authorization: `Bearer ${KIE_KEY}` } });
    const j = await r.json().catch(() => null);
    return `réponse ${r.status} ${j?.code ?? ""} ${String(j?.msg ?? "").slice(0, 160)} crédits : ${j?.data ?? "?"}`;
  } catch (e) {
    return `injoignable : ${e instanceof Error ? e.message : e}`;
  }
}

// Diagnostic : dit si Gemini répond avec la clé installée, sans jamais montrer la clé.
export async function geminiCheck() {
  if (!GEMINI_KEY) return "clé absente";
  try {
    const t = await askGemini("Réponds en JSON.", [{ type: "text", text: 'Réponds {"ok":true}' }]);
    return `répond : ${t.slice(0, 60)}`;
  } catch (e) {
    return `erreur : ${e instanceof Error ? e.message.slice(0, 900) : e}`;
  }
}
export async function kieChatCheck() {
  if (!KIE_KEY) return "clé absente";
  try {
    return `répond : ${(await askKie("Réponds en JSON.", [{ type: "text", text: 'Réponds {"ok":true}' }])).slice(0, 60)} (${good})`;
  } catch (e) {
    return `erreur : ${e instanceof Error ? e.message.slice(0, 900) : e}`;
  }
}
