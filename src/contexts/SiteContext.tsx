import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { apiFetch } from "@/lib/api";
import { createInitialPublicBootstrap } from "../../server/seed-data";
import type {
  CatalogEntry,
  CatalogKind,
  ClergyCategory,
  ClergyMember,
  CommunityItem,
  DynamicPage,
  FeaturedPersonBlock,
  HomePageContent,
  MenuItem,
  MenuLocation,
  PublicBootstrap,
  StoreProductItem,
} from "@/types/cms";

export function normalizePagePath(path: string): string {
  const trimmed = (path || "").trim();
  if (!trimmed || trimmed === "/") return "/";
  return `/${trimmed.replace(/^\/+|\/+$/g, "")}`;
}

export function resolveFeaturedBlocks(home: HomePageContent): FeaturedPersonBlock[] {
  if (Array.isArray(home.featuredBlocks)) {
    return home.featuredBlocks;
  }
  const fallback: FeaturedPersonBlock[] = [];
  if (home.abbotSection) {
    fallback.push({ ...home.abbotSection, id: "mosteiro-destaque", pagePath: "/mosteiro", position: "top" });
  }
  if (home.founderSection) {
    fallback.push({ ...home.founderSection, id: "ordem-destaque", pagePath: "/ordem-de-sao-jose", position: "top" });
  }
  return fallback;
}

const CLERGY_ALIASES: Record<string, string> = {
  "padre-francisco-angel-e-moran-vida": "padre-fausto",
};

const FALLBACK_BOOTSTRAP = createInitialPublicBootstrap();

function mergeBootstrap(remote?: Partial<PublicBootstrap> | null): PublicBootstrap {
  if (!remote) return FALLBACK_BOOTSTRAP;
  const mergedHome: HomePageContent = {
    ...FALLBACK_BOOTSTRAP.home,
    ...(remote.home || {}),
    featuredBlocks: Array.isArray(remote.home?.featuredBlocks)
      ? remote.home.featuredBlocks
      : remote.home
        ? resolveFeaturedBlocks(remote.home as HomePageContent)
        : FALLBACK_BOOTSTRAP.home.featuredBlocks,
  };
  return {
    general: { ...FALLBACK_BOOTSTRAP.general, ...(remote.general || {}) },
    home: mergedHome,
    hubs: { ...FALLBACK_BOOTSTRAP.hubs, ...(remote.hubs || {}) },
    liturgical: { ...FALLBACK_BOOTSTRAP.liturgical, ...(remote.liturgical || {}) },
    menus: Array.isArray(remote.menus) ? remote.menus : FALLBACK_BOOTSTRAP.menus,
    pages: Array.isArray(remote.pages) ? remote.pages : FALLBACK_BOOTSTRAP.pages,
    clergy: Array.isArray(remote.clergy) ? remote.clergy : FALLBACK_BOOTSTRAP.clergy,
    communities: Array.isArray(remote.communities) ? remote.communities : FALLBACK_BOOTSTRAP.communities,
    catalog: Array.isArray(remote.catalog) ? remote.catalog : FALLBACK_BOOTSTRAP.catalog,
    faq: Array.isArray(remote.faq) ? remote.faq : FALLBACK_BOOTSTRAP.faq,
    glossary: Array.isArray(remote.glossary) ? remote.glossary : FALLBACK_BOOTSTRAP.glossary,
    storeCategories: Array.isArray(remote.storeCategories) ? remote.storeCategories : FALLBACK_BOOTSTRAP.storeCategories,
    products: Array.isArray(remote.products) ? remote.products : FALLBACK_BOOTSTRAP.products,
  };
}

interface SiteContextValue {
  data: PublicBootstrap;
  general: PublicBootstrap["general"];
  home: PublicBootstrap["home"];
  hubs: PublicBootstrap["hubs"];
  liturgical: PublicBootstrap["liturgical"];
  isLoading: boolean;
  refreshSite: () => Promise<void>;
  menusByLocation: (loc: MenuLocation) => MenuItem[];
  getPage: (path: string) => DynamicPage | undefined;
  getClergy: (slug: string) => ClergyMember | undefined;
  clergyByCategory: (cat: ClergyCategory) => ClergyMember[];
  archbishops: ClergyMember[];
  isArchbishop: (slug: string) => boolean;
  getCommunity: (slug: string) => CommunityItem | undefined;
  catalogByKind: (kind: CatalogKind) => CatalogEntry[];
  getProduct: (slug: string) => StoreProductItem | undefined;
  featuredBlocks: FeaturedPersonBlock[];
  featuredBlocksFor: (path: string, position?: "top" | "bottom") => FeaturedPersonBlock[];
}

const SiteContext = createContext<SiteContextValue | null>(null);

export function SiteProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const bootstrapQuery = useQuery({
    queryKey: ["public", "bootstrap"],
    queryFn: () => apiFetch<PublicBootstrap>("/api/public/bootstrap"),
    staleTime: 15_000,
    retry: 1,
  });

  const data = useMemo(() => mergeBootstrap(bootstrapQuery.data), [bootstrapQuery.data]);

  const value = useMemo<SiteContextValue>(() => {
    const menusByLocation = (loc: MenuLocation) =>
      data.menus
        .filter((m) => m.location === loc && m.visible)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);

    const getPage = (path: string) => {
      const clean = path === "/" ? "/" : `/${path.replace(/^\/+|\/+$/g, "")}`;
      return data.pages.find((p) => p.path === clean && p.published);
    };

    const getClergy = (slug: string) => {
      const canonical = CLERGY_ALIASES[slug] || slug;
      return data.clergy.find((c) => c.slug === canonical);
    };

    const clergyByCategory = (cat: ClergyCategory) => data.clergy.filter((c) => c.category === cat);
    const archbishops = data.clergy.filter((c) => c.category === "arcebispo");
    const isArchbishop = (slug: string) => archbishops.some((a) => a.slug === slug);
    const getCommunity = (slug: string) => data.communities.find((c) => c.slug === slug);
    const catalogByKind = (kind: CatalogKind) => data.catalog.filter((c) => c.kind === kind && c.visible);
    const getProduct = (slug: string) => data.products.find((p) => p.slug === slug);
    const featuredBlocks = resolveFeaturedBlocks(data.home);
    const featuredBlocksFor = (path: string, position?: "top" | "bottom") => {
      const target = normalizePagePath(path);
      return featuredBlocks.filter((block) => {
        if (normalizePagePath(block.pagePath || "") !== target) return false;
        const pos = block.position || "top";
        return position ? pos === position : true;
      });
    };

    return {
      data,
      general: data.general,
      home: data.home,
      hubs: data.hubs,
      liturgical: data.liturgical,
      isLoading: bootstrapQuery.isLoading,
      refreshSite: async () => {
        await queryClient.invalidateQueries({ queryKey: ["public"] });
      },
      menusByLocation,
      getPage,
      getClergy,
      clergyByCategory,
      archbishops,
      isArchbishop,
      getCommunity,
      catalogByKind,
      getProduct,
      featuredBlocks,
      featuredBlocksFor,
    };
  }, [data, bootstrapQuery.isLoading, queryClient]);

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite() {
  const ctx = useContext(SiteContext);
  if (!ctx) throw new Error("useSite deve ser usado dentro de SiteProvider");
  return ctx;
}
