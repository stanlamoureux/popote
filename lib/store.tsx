"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { banList, banned, NO_PREFS, type Ban, type Prefs } from "./prefs";
import { BANK, dbFor, space, supabase } from "./supabase";
import { withPacks, type Basket, type Folder, type PriceItem, type Recipe, type Store } from "./types";

export type Draft = Omit<Recipe, "id" | "folder_id" | "favorite" | "image_url" | "source_url" | "source" | "author" | "tags"> & { image_url?: string | null };

// La liste de courses validée : les paquets à acheter, ce qu'on a déjà coché, et les plats concernés.
export type Shopping = { store: Store; total: number; dishes: string[]; lines: { key: string; label: string; detail: string; cost: number; pantry: boolean }[]; extras: string[]; done: string[] };

// Le menu en cours : les plats choisis, visibles sur l'accueil.
export type Menu = { store: Store; budget: number; list: Draft[] };

type Ctx = {
  menu: Menu | null;
  setMenu: (m: Menu | null) => void;
  prefs: Prefs;
  setPrefs: (p: Partial<Prefs>) => void;
  ban: Ban;
  allBank: Recipe[];
  shopping: Shopping | null;
  startShopping: (store: Store, dishes: string[], b: Basket) => void;
  tick: (key: string) => void;
  clearShopping: () => void;
  loaded: boolean;
  recipes: Recipe[];
  bank: Recipe[];
  folders: Folder[];
  prices: Map<string, PriceItem>;
  shop: Store;
  setShop: (s: Store) => void;
  draft: Draft | null;
  setDraft: (d: Draft | null) => void;
  priceEdit: string | null;
  setPriceEdit: (key: string | null) => void;
  addOpen: boolean;
  setAddOpen: (v: boolean) => void;
  toast: (msg: string) => void;
  api: (body: Record<string, unknown>) => Promise<any>;
  importRecipe: (body: Record<string, unknown>) => Promise<Recipe>;
  saveDraft: (d: Draft) => Promise<Recipe>;
  updateRecipe: (id: string, patch: Partial<Recipe>) => Promise<void>;
  deleteRecipe: (id: string) => Promise<void>;
  addFolder: (name: string) => Promise<void>;
  deleteFolder: (id: string) => Promise<void>;
};

const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => useContext(AppCtx)!;

export function AppProvider({ children }: { children: ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [bank, setBank] = useState<Recipe[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [priceList, setPriceList] = useState<PriceItem[]>([]);
  const [shop, setShopState] = useState<Store>("carrefour");
  const [prefs, setPrefsState] = useState<Prefs>(NO_PREFS);
  const [menu, setMenuState] = useState<Menu | null>(null);
  const [shopping, setShoppingState] = useState<Shopping | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [priceEdit, setPriceEdit] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      if (localStorage.getItem("popote-magasin") === "lidl") setShopState("lidl");
      const m = localStorage.getItem("popote-menu");
      if (m) setMenuState(JSON.parse(m));
      const me = localStorage.getItem("popote-profil");
      if (me) setPrefsState({ ...NO_PREFS, ...JSON.parse(me) });
      const saved = localStorage.getItem("popote-courses");
      if (saved) setShoppingState(JSON.parse(saved));
    } catch {}
    document.querySelector('link[rel="manifest"]')?.setAttribute("href", `/api/manifest?espace=${space}`);
    // Au retour dans l'appli (après un partage depuis Insta par exemple), on recharge les recettes.
    const refresh = () => {
      if (document.visibilityState === "visible")
        supabase.from("popote_recipes").select("*").order("created_at", { ascending: false }).then((r) => r.data && setRecipes(r.data as Recipe[]));
    };
    document.addEventListener("visibilitychange", refresh);
    const timer = setInterval(refresh, 20000);
    Promise.all([
      supabase.from("popote_recipes").select("*").order("created_at", { ascending: false }),
      supabase.from("popote_folders").select("*").order("created_at"),
      supabase.from("popote_prices").select("*"),
    ]).then(([r, f, p]) => {
      setRecipes((r.data as Recipe[]) || []);
      setFolders((f.data as Folder[]) || []);
      setPriceList(withPacks(p.data || []));
      setLoaded(true);
    });
    // La banque de recettes partagée, avec ses photos.
    dbFor(BANK).from("popote_recipes").select("*").order("created_at").then((r) => setBank((r.data as Recipe[]) || []));
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      clearInterval(timer);
    };
  }, []);

  const setShop = useCallback((v: Store) => {
    setShopState(v);
    try {
      localStorage.setItem("popote-magasin", v);
    } catch {}
  }, []);

  const setShopping = useCallback((next: Shopping | null | ((s: Shopping | null) => Shopping | null)) => {
    setShoppingState((old) => {
      const v = typeof next === "function" ? next(old) : next;
      try {
        if (v) localStorage.setItem("popote-courses", JSON.stringify(v));
        else localStorage.removeItem("popote-courses");
      } catch {}
      return v;
    });
  }, []);

  const setMenu = useCallback((m: Menu | null) => {
    setMenuState(m);
    try {
      if (m && m.list.length) localStorage.setItem("popote-menu", JSON.stringify(m));
      else localStorage.removeItem("popote-menu");
    } catch {}
  }, []);

  const setPrefs = useCallback((patch: Partial<Prefs>) => {
    setPrefsState((old) => {
      const v = { ...old, ...patch };
      try {
        localStorage.setItem("popote-profil", JSON.stringify(v));
      } catch {
        // Stockage plein (photo trop lourde) : on garde le reste sans la photo.
        try {
          localStorage.setItem("popote-profil", JSON.stringify({ ...v, photo: "" }));
        } catch {}
      }
      return v;
    });
  }, []);

  const toast = useCallback((msg: string) => {
    setMessage(msg);
    setTimeout(() => setMessage(""), 3200);
  }, []);

  const mine = useRef(prefs);
  mine.current = prefs;
  const api = useCallback(async (body: Record<string, unknown>) => {
    const res = await fetch("/api/ai", {
      method: "POST",
      headers: { "content-type": "application/json", "x-popote-space": space },
      body: JSON.stringify(body.action === "ideas" ? { ...body, exclude: mine.current.exclude, custom: mine.current.custom } : body),
    });
    const out = await res.json().catch(() => ({ error: "Le serveur n'a pas répondu. Réessaie." }));
    if (!res.ok) throw Object.assign(new Error(out.error || "Erreur"), out);
    return out;
  }, []);

  const ban = useMemo(() => banList(prefs), [prefs.exclude, prefs.custom]);
  const okBank = useMemo(() => bank.filter((r) => !banned(r, ban)), [bank, ban]);
  const value = useMemo<Ctx>(() => {
    const check = <T,>(r: { data: T | null; error: { message: string } | null }) => {
      if (r.error || !r.data) throw new Error(r.error?.message || "Enregistrement impossible");
      return r.data;
    };
    return {
      loaded,
      recipes,
      bank: okBank,
      folders,
      prices: new Map(
        priceList.map((p) => {
          // Un prix saisi à la main remplace le prix relevé, pour les deux magasins.
          const mine = prefs.prices[p.key];
          if (!(mine > 0)) return [p.key, p];
          const per = p.pack == null ? mine : p.unit === "piece" ? mine / p.pack : (mine / p.pack) * 1000;
          return [p.key, { ...p, carrefour: per, lidl: per, packPrice: { carrefour: mine, lidl: mine } }];
        })
      ),
      menu,
      setMenu,
      prefs,
      setPrefs,
      ban,
      allBank: bank,
      shop,
      setShop,
      shopping,
      startShopping: (store, dishes, b) =>
        setShopping({ store, total: b.total, dishes, extras: b.extras, done: [], lines: [...b.buy, ...b.pantry].map((l) => ({ key: l.key, label: l.label, detail: l.pantry ? "dans le placard ?" : l.detail, cost: l.pantry ? 0 : l.cost, pantry: l.pantry })) }),
      tick: (key) => setShopping((s) => (s ? { ...s, done: s.done.includes(key) ? s.done.filter((k) => k !== key) : [...s.done, key] } : s)),
      clearShopping: () => setShopping(null),
      draft,
      setDraft,
      priceEdit,
      setPriceEdit,
      addOpen,
      setAddOpen,
      toast,
      api,
      importRecipe: async (body) => {
        const { recipe } = await api({ action: "import", ...body });
        setRecipes((l) => [recipe, ...l]);
        return recipe;
      },
      saveDraft: async (d) => {
        const recipe = check(await supabase.from("popote_recipes").insert({ ...d, source: "idée" }).select().single()) as Recipe;
        setRecipes((l) => [recipe, ...l]);
        // La photo du plat se fabrique en arrière-plan et s'affiche quand elle est prête.
        if (!recipe.image_url)
          api({ action: "cover", id: recipe.id })
            .then(({ image_url }) => setRecipes((l) => l.map((r) => (r.id === recipe.id ? { ...r, image_url } : r))))
            .catch(() => {});
        return recipe;
      },
      updateRecipe: async (id, patch) => {
        setRecipes((l) => l.map((r) => (r.id === id ? { ...r, ...patch } : r)));
        const { error } = await supabase.from("popote_recipes").update(patch).eq("id", id);
        if (error) toast("La modification n'a pas été enregistrée.");
      },
      deleteRecipe: async (id) => {
        setRecipes((l) => l.filter((r) => r.id !== id));
        await supabase.from("popote_recipes").delete().eq("id", id);
      },
      addFolder: async (name) => {
        const folder = check(await supabase.from("popote_folders").insert({ name }).select().single()) as Folder;
        setFolders((l) => [...l, folder]);
      },
      deleteFolder: async (id) => {
        setFolders((l) => l.filter((f) => f.id !== id));
        setRecipes((l) => l.map((r) => (r.folder_id === id ? { ...r, folder_id: null } : r)));
        await supabase.from("popote_folders").delete().eq("id", id);
      },
    };
  }, [loaded, recipes, bank, okBank, ban, prefs, setPrefs, menu, setMenu, folders, priceList, shop, setShop, shopping, setShopping, draft, addOpen, priceEdit, toast, api]);

  return (
    <AppCtx.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-4 z-[70] flex justify-center px-4">
        {message && <div className="pop rounded-2xl bg-ink px-4 py-3 text-sm font-semibold text-paper shadow-lg">{message}</div>}
      </div>
    </AppCtx.Provider>
  );
}
