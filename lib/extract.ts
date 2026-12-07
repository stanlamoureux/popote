// Récupère ce qu'on peut d'un lien : légende, miniature, vidéo, auteur.
export type Source = { platform: string; text: string; image?: string; video?: string; author?: string };

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

async function get(url: string, ua = UA, ms = 12000) {
  const res = await fetch(url, {
    headers: { "user-agent": ua, "accept-language": "fr-FR,fr;q=0.9,en;q=0.8", accept: "text/html,application/json,*/*" },
    redirect: "follow",
    signal: AbortSignal.timeout(ms),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
}

const decode = (s: string) =>
  s
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\\//g, "/")
    .replace(/\\n/g, "\n")
    .replace(/\\"/g, '"')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");

const strip = (html: string) =>
  decode(
    html
      .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();

const meta = (html: string, prop: string) => {
  const m =
    html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']*)["']`, "i")) ||
    html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${prop}["']`, "i"));
  return m ? decode(m[1]) : undefined;
};

async function instagram(url: string): Promise<Source> {
  const code = url.match(/\/(?:reels?|p|tv)\/([A-Za-z0-9_-]+)/)?.[1];
  const out: Source = { platform: "instagram", text: "" };
  if (code) {
    try {
      const html = await get(`https://www.instagram.com/p/${code}/embed/captioned/`);
      const cap = html.match(/<div class="Caption"[^>]*>([\s\S]*?)<div class="CaptionComments"/)?.[1] ?? html.match(/<div class="Caption"[^>]*>([\s\S]*?)<\/div>/)?.[1];
      if (cap) out.text = strip(cap);
      out.author = html.match(/class="CaptionUsername"[^>]*>([^<]+)</)?.[1];
      const img = html.match(/class="EmbeddedMediaImage"[^>]*src="([^"]+)"/)?.[1];
      if (img) out.image = decode(img);
      const vid = html.match(/\\?"video_url\\?":\\?"(https:[^"]+?)\\?"/)?.[1];
      if (vid) out.video = decode(decode(vid)).replace(/\\/g, "");
      if (!out.text) {
        const c2 = html.match(/\\?"caption\\?":\\?"((?:[^"\\]|\\.)*?)\\?",/)?.[1];
        if (c2) out.text = decode(decode(c2));
      }
    } catch {}
  }
  if (!out.text || !out.image) {
    try {
      const html = await get(url.split("?")[0], "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)");
      out.text ||= meta(html, "og:description") || meta(html, "og:title") || "";
      out.image ||= meta(html, "og:image");
      out.video ||= meta(html, "og:video");
      // "4 651 likes, 7 comments - compte le 2 décembre : "légende"" : on garde le compte et la légende.
      const m = out.text.match(/^[^"“]{0,160}? - ([\w.]+) (?:le|on)\b[^"“]*[:：]\s*["“]([\s\S]*)$/);
      if (m) {
        out.author ||= m[1];
        out.text = m[2].replace(/["”]\s*\.?\s*$/, "");
      }
    } catch {}
  }
  return out;
}

async function tiktok(url: string): Promise<Source> {
  const out: Source = { platform: "tiktok", text: "" };
  try {
    const j = JSON.parse(await get(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`));
    out.text = j.title || "";
    out.author = j.author_name;
    out.image = j.thumbnail_url;
  } catch {}
  return out;
}

async function youtube(url: string): Promise<Source> {
  const out: Source = { platform: "youtube", text: "" };
  try {
    const j = JSON.parse(await get(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`));
    out.text = j.title || "";
    out.author = j.author_name;
    out.image = j.thumbnail_url;
  } catch {}
  try {
    const html = await get(url);
    const d = html.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/)?.[1];
    if (d) out.text += "\n" + decode(d);
  } catch {}
  return out;
}

async function web(url: string): Promise<Source> {
  const html = await get(url);
  const ld = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((m) => m[1])
    .filter((s) => /Recipe/i.test(s))
    .join("\n")
    .slice(0, 9000);
  return {
    platform: "web",
    text: [meta(html, "og:title"), ld, strip(html).slice(0, ld ? 3000 : 12000)].filter(Boolean).join("\n\n"),
    image: meta(html, "og:image"),
    author: meta(html, "og:site_name"),
  };
}

export async function fetchSource(url: string): Promise<Source> {
  const host = new URL(url).hostname.replace(/^www\./, "");
  if (/instagram\.com$/.test(host)) return instagram(url);
  if (/tiktok\.com$/.test(host)) return tiktok(url);
  if (/youtube\.com$|youtu\.be$/.test(host)) return youtube(url);
  return web(url);
}

export async function download(url: string, maxBytes: number) {
  try {
    const res = await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength > maxBytes || buf.byteLength < 500) return null;
    return { data: buf, type: res.headers.get("content-type")?.split(";")[0] || "application/octet-stream" };
  } catch {
    return null;
  }
}
