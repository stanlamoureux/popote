import { isSpace } from "@/lib/supabase";

// Manifest dynamique : l'appli installée démarre dans le bon espace, même si son stockage est séparé du navigateur.
export function GET(req: Request) {
  const s = new URL(req.url).searchParams.get("espace");
  const q = isSpace(s) ? `?espace=${s}` : "";
  return Response.json(
    {
      name: "Popote",
      short_name: "Popote",
      description: "Tes recettes d'Instagram et TikTok, rangées, avec le prix du panier.",
      lang: "fr",
      start_url: `/${q}`,
      scope: "/",
      display: "standalone",
      background_color: "#f1eef6",
      theme_color: "#2a1a3a",
      icons: [
        { src: "/pwa-icon/192", sizes: "192x192", type: "image/png" },
        { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any maskable" },
      ],
      share_target: { action: "/importer", method: "GET", params: { title: "title", text: "text", url: "url" } },
    },
    { headers: { "content-type": "application/manifest+json" } }
  );
}
