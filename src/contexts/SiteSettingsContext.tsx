import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { SiteSettingsContext, defaultSiteSettings } from "@/contexts/site-settings-context";
import { getCanonicalUrl, getSeoMetadata, getStructuredData, isIndexableRoute, SITE_ORIGIN } from "@/lib/seoMetadata";

function setMeta(attribute: "name" | "property", key: string, value: string) {
  const elements = Array.from(document.head.querySelectorAll<HTMLMetaElement>(`meta[${attribute}="${key}"]`));
  let element = elements[0];
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  elements.slice(1).forEach((duplicate) => duplicate.remove());
  element.content = value;
}

function removeMeta(attribute: "name" | "property", key: string) {
  document.head.querySelectorAll<HTMLMetaElement>(`meta[${attribute}="${key}"]`).forEach((element) => element.remove());
}

export function SiteSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(defaultSiteSettings);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const location = useLocation();

  const refresh = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      setErrorMessage("Supabase is not configured.");
      return false;
    }
    setLoading(true);
    const { data, error } = await supabase
      .from("site_settings")
      .select("site_name,site_tagline,logo_url,favicon_url,meta_title,meta_description,meta_keywords,canonical_url,meta_robots,og_image_url,twitter_handle,hero_badge,hero_title,hero_highlight,hero_description,footer_notice,crypto_btc_address,crypto_ltc_address,crypto_eth_address,crypto_usdt_trc20_address,crypto_usdc_erc20_address")
      .eq("id", 1)
      .maybeSingle();
    if (error) {
      console.error("Could not load site settings:", error.message);
      setErrorMessage(error.message);
      setLoading(false);
      return false;
    }
    if (!data) {
      const message = "Site settings have not been initialized.";
      console.error(message);
      setErrorMessage(message);
      setLoading(false);
      return false;
    }
    setSettings({ ...defaultSiteSettings, ...data });
    setErrorMessage(null);
    setLoading(false);
    return true;
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const normalizedPath = location.pathname.replace(/\/+$/, "") || "/";
    const metadata = getSeoMetadata(normalizedPath);
    const pageTitle = metadata.title;
    const pageDescription = metadata.description;
    const pageKeywords = metadata.keywords;
    const pageRobots = metadata.robots;
    const socialTitle = pageTitle;
    const socialDescription = pageDescription;

    document.title = pageTitle;
    setMeta("name", "description", pageDescription);
    setMeta("name", "keywords", pageKeywords);
    setMeta("name", "author", "PDF417.LIVE");
    setMeta("name", "robots", pageRobots);
    setMeta("property", "og:title", socialTitle);
    setMeta("property", "og:description", socialDescription);
    setMeta("property", "og:type", metadata.type === "article" ? "article" : "website");
    setMeta("property", "og:site_name", "PDF417.LIVE");
    const canonicalPath = isIndexableRoute(normalizedPath) ? normalizedPath : null;
    setMeta("property", "og:url", canonicalPath ? getCanonicalUrl(canonicalPath) : `${SITE_ORIGIN}/`);
    setMeta("property", "og:image", settings.og_image_url || `${SITE_ORIGIN}/og-image.svg`);
    setMeta("name", "twitter:card", "summary_large_image");
    setMeta("name", "twitter:title", pageTitle);
    setMeta("name", "twitter:description", pageDescription);
    if (settings.twitter_handle) setMeta("name", "twitter:site", settings.twitter_handle);
    else removeMeta("name", "twitter:site");
    setMeta("name", "twitter:image", settings.og_image_url || `${SITE_ORIGIN}/og-image.svg`);

    const canonicalLinks = Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel="canonical"]'));
    let canonical = canonicalLinks[0];
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonicalLinks.slice(1).forEach((link) => link.remove());
    if (canonicalPath) {
      canonical.href = getCanonicalUrl(canonicalPath);
    } else {
      canonical.remove();
    }

    const faviconUrl = settings.favicon_url || "/favicon.svg";
    const iconLinks = Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'));
    const icon = iconLinks[0] ?? document.createElement("link");
    if (!iconLinks.length) {
      document.head.appendChild(icon);
    }
    icon.rel = "icon";
    icon.href = faviconUrl;
    iconLinks.slice(1).forEach((link) => link.remove());

    let structuredData = document.getElementById("pdf417-seo-jsonld");
    if (!structuredData) {
      structuredData = document.createElement("script");
      structuredData.id = "pdf417-seo-jsonld";
      structuredData.type = "application/ld+json";
      document.head.appendChild(structuredData);
    }
    structuredData.textContent = JSON.stringify(getStructuredData(normalizedPath));
  }, [location.pathname, settings]);

  const value = useMemo(
    () => ({ settings, loading, error: errorMessage, refresh }),
    [settings, loading, errorMessage, refresh],
  );
  return <SiteSettingsContext.Provider value={value}>{children}</SiteSettingsContext.Provider>;
}
