import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

// Espace partagé en lecture seule : la banque de recettes.
export const BANK = "00000000-0000-4000-8000-00000000b0b0";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isSpace = (s: unknown): s is string => typeof s === "string" && UUID.test(s);

// Sans compte : chaque appareil a un code d'espace secret. Un lien ?espace=... relie un autre appareil au même espace.
function readSpace() {
  if (typeof window === "undefined") return "";
  try {
    const params = new URLSearchParams(location.search);
    const linked = params.get("espace");
    if (isSpace(linked)) {
      localStorage.setItem("popote-espace", linked.toLowerCase());
      params.delete("espace");
      history.replaceState(null, "", location.pathname + (params.size ? `?${params}` : ""));
    }
    let s = localStorage.getItem("popote-espace");
    if (!isSpace(s)) {
      s = crypto.randomUUID();
      localStorage.setItem("popote-espace", s);
    }
    return s;
  } catch {
    return crypto.randomUUID();
  }
}

export const space = readSpace();

export const dbFor = (s: string) =>
  createClient(SUPABASE_URL || "https://missing.supabase.co", SUPABASE_KEY || "missing", {
    global: { headers: s ? { "x-popote-space": s } : {} },
    auth: { persistSession: false, autoRefreshToken: false },
  });

export const supabase = dbFor(space);
