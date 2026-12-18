import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { SiteSettingsContext, defaultSiteSettings } from "@/contexts/site-settings-context";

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

const routeMetadata: Record<string, { title: string; description: string; keywords: string; robots: string }> = {
  "/generator": {
    title: "PDF417 Barcode Generator for USA & Canada | PDF417.LIVE",
    description: "Use the online PDF417 barcode generator for USA and Canada formats. Choose an available state or provincial format, preview the barcode, and download a PNG.",
    keywords: "PDF417 barcode generator, USA barcode generator, Canada barcode generator, state barcode formats, provincial barcode formats",
    robots: "index,follow",
  },
  "/states": {
    title: "USA & Canada PDF417 Barcode Formats | PDF417.LIVE",
    description: "Browse available U.S. state, District of Columbia, Canadian province, and territory formats before opening the online PDF417 barcode generator.",
    keywords: "USA PDF417 formats, Canada PDF417 formats, state barcode formats, Canadian provincial barcode formats, PDF417 revisions",
    robots: "index,follow",
  },
  "/features": {
    title: "PDF417 Barcode Generator Features | Fields, Preview & PNG",
    description: "Explore PDF417 barcode generator features, including USA and Canada formats, barcode previews, test-data tools, and PNG downloads.",
    keywords: "PDF417 barcode features, AAMVA fields, barcode preview, Code 128 generator, PNG barcode export",
    robots: "index,follow",
  },
  "/account": {
    title: "Account & Credits | PDF417.LIVE",
    description: "Manage your PDF417.LIVE account, credits, payments, and barcode generation history.",
    keywords: "PDF417 account, barcode generator credits",
    robots: "noindex,nofollow",
  },
  "/admin": {
    title: "Admin Dashboard | PDF417.LIVE",
    description: "Private administration dashboard for PDF417.LIVE.",
    keywords: "",
    robots: "noindex,nofollow",
  },
};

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
      .select("site_name,site_tagline,logo_url,favicon_url,meta_title,meta_description,meta_keywords,canonical_url,meta_robots,og_image_url,twitter_handle,hero_badge,hero_title,hero_highlight,hero_description,footer_notice,crypto_btc_address,crypto_ltc_address,crypto_eth_address,crypto_usdt_trc20_address,crypto_usdc_erc20_address,vcam_crypto_btc_address,vcam_crypto_ltc_address,vcam_crypto_eth_address,vcam_crypto_usdt_trc20_address,vcam_crypto_usdc_erc20_address")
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
    const metadata = routeMetadata[normalizedPath] ?? {
      title: settings.meta_title || settings.site_name,
      description: settings.meta_description,
      keywords: settings.meta_keywords,
      robots: "noindex,nofollow",
    };
    const isKnownPublicRoute =
      normalizedPath === "/" ||
      normalizedPath === "/generator" ||
      normalizedPath === "/states" ||
      normalizedPath === "/features";
    const pageTitle = normalizedPath === "/" ? settings.meta_title || settings.site_name : metadata.title;
    const pageDescription = normalizedPath === "/" ? settings.meta_description : metadata.description;
    const pageKeywords = normalizedPath === "/" ? settings.meta_keywords : metadata.keywords;
    const pageRobots = normalizedPath === "/" ? settings.meta_robots : metadata.robots;
    const socialTitle = normalizedPath === "/" ? "PDF417 Barcode Generator for USA & Canada | PDF417.LIVE" : pageTitle;
    const socialDescription = normalizedPath === "/"
      ? "Create PDF417 barcode previews for USA and Canada formats, explore state and provincial options, and download PNGs."
      : pageDescription;

    document.title = pageTitle;
    setMeta("name", "description", pageDescription);
    setMeta("name", "keywords", pageKeywords);
    setMeta("name", "author", "PDF417.LIVE");
    setMeta("name", "robots", pageRobots);
    setMeta("property", "og:title", socialTitle);
    setMeta("property", "og:description", socialDescription);
    setMeta("property", "og:type", "website");
    setMeta("property", "og:site_name", settings.site_name);
    const canonicalPath = isKnownPublicRoute
      ? (normalizedPath === "/" ? "/" : normalizedPath)
      : null;
    setMeta("property", "og:url", canonicalPath
      ? new URL(canonicalPath, `${settings.canonical_url.replace(/\/+$/, "")}/`).href
      : `${settings.canonical_url.replace(/\/+$/, "")}/`);
    if (settings.og_image_url) setMeta("property", "og:image", settings.og_image_url);
    else removeMeta("property", "og:image");
    setMeta("name", "twitter:card", settings.og_image_url ? "summary_large_image" : "summary");
    setMeta("name", "twitter:title", location.pathname === "/" ? "PDF417 Barcode Generator for USA & Canada | PDF417.LIVE" : pageTitle);
    setMeta("name", "twitter:description", location.pathname === "/"
      ? "Create PDF417 barcode previews for USA and Canada formats, then download PNGs."
      : pageDescription);
    if (settings.twitter_handle) setMeta("name", "twitter:site", settings.twitter_handle);
    else removeMeta("name", "twitter:site");
    if (settings.og_image_url) setMeta("name", "twitter:image", settings.og_image_url);
    else removeMeta("name", "twitter:image");

    const canonicalLinks = Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel="canonical"]'));
    let canonical = canonicalLinks[0];
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonicalLinks.slice(1).forEach((link) => link.remove());
    if (canonicalPath) {
      canonical.href = new URL(canonicalPath, `${settings.canonical_url.replace(/\/+$/, "")}/`).href;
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
  }, [location.pathname, settings]);

  const value = useMemo(
    () => ({ settings, loading, error: errorMessage, refresh }),
    [settings, loading, errorMessage, refresh],
  );
  return <SiteSettingsContext.Provider value={value}>{children}</SiteSettingsContext.Provider>;
}
