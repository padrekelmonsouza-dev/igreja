import { useEffect } from "react";
import { useSite } from "../contexts/SiteContext";
import { canonicalUrl } from "../data/seo";
import { absoluteUrl } from "../data/site";

type SeoProps = {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article" | "profile";
  jsonLd?: object | object[];
  noindex?: boolean;
  image?: string;
};

function upsertMeta(selector: string, attrs: Record<string, string>) {
  let element = document.head.querySelector(selector);
  if (!element) {
    element = document.createElement(selector.startsWith("link") ? "link" : "meta");
    document.head.appendChild(element);
  }
  Object.entries(attrs).forEach(([key, value]) => element?.setAttribute(key, value));
}

export function Seo({ title, description, path, type = "website", jsonLd, noindex, image }: SeoProps) {
  const { data } = useSite();
  const general = data.general;

  useEffect(() => {
    const url = canonicalUrl(path);
    const ogImage = absoluteUrl(image || general.ogImage);
    const verification = import.meta.env.VITE_GOOGLE_SITE_VERIFICATION as string | undefined;

    document.title = title;
    document.documentElement.lang = "pt-BR";

    upsertMeta('meta[name="description"]', { name: "description", content: description });
    upsertMeta('meta[name="robots"]', { name: "robots", content: noindex ? "noindex, nofollow" : "index, follow" });
    if (verification) {
      upsertMeta('meta[name="google-site-verification"]', { name: "google-site-verification", content: verification });
    }
    upsertMeta('link[rel="canonical"]', { rel: "canonical", href: url });
    upsertMeta('meta[property="og:title"]', { property: "og:title", content: title });
    upsertMeta('meta[property="og:description"]', { property: "og:description", content: description });
    upsertMeta('meta[property="og:type"]', { property: "og:type", content: type });
    upsertMeta('meta[property="og:url"]', { property: "og:url", content: url });
    upsertMeta('meta[property="og:locale"]', { property: "og:locale", content: "pt_BR" });
    upsertMeta('meta[property="og:site_name"]', { property: "og:site_name", content: general.name });
    upsertMeta('meta[property="og:image"]', { property: "og:image", content: ogImage });
    upsertMeta('meta[property="og:image:secure_url"]', { property: "og:image:secure_url", content: ogImage });
    upsertMeta('meta[property="og:image:type"]', { property: "og:image:type", content: "image/jpeg" });
    upsertMeta('meta[property="og:image:width"]', { property: "og:image:width", content: "1200" });
    upsertMeta('meta[property="og:image:height"]', { property: "og:image:height", content: "791" });
    upsertMeta('meta[property="og:image:alt"]', { property: "og:image:alt", content: general.motto });
    upsertMeta('meta[name="twitter:card"]', { name: "twitter:card", content: "summary_large_image" });
    upsertMeta('meta[name="twitter:title"]', { name: "twitter:title", content: title });
    upsertMeta('meta[name="twitter:description"]', { name: "twitter:description", content: description });
    upsertMeta('meta[name="twitter:image"]', { name: "twitter:image", content: ogImage });

    const scriptId = "portal-jsonld";
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    const payload = jsonLd ? JSON.stringify(jsonLd) : "";
    if (!payload) {
      script?.remove();
      return;
    }
    if (!script) {
      script = document.createElement("script");
      script.id = scriptId;
      script.type = "application/ld+json";
      document.head.appendChild(script);
    }
    script.textContent = payload;
  }, [title, description, path, type, jsonLd, noindex, image, general.name, general.motto, general.ogImage]);

  return null;
}
