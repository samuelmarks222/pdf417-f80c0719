import seoPages from "@/content/seo-pages.json";

export const SITE_ORIGIN = "https://pdf417.live";

export interface SeoRouteMetadata {
  title: string;
  description: string;
  keywords: string;
  robots: string;
  type?: "website" | "article" | "faq";
}

export const homepageSeo: SeoRouteMetadata = {
  title: "US Driver's License Barcode Generator | PDF417.LIVE",
  description: "PDF417.LIVE is an online PDF417 AAMVA barcode generator for creating and customizing US Driver's License PDF417 barcodes. Simple, fast and easy to use.",
  keywords: "PDF417 barcode generator, US driver's license barcode generator, PDF417 generator online, AAMVA PDF417 barcode, online PDF417 generator",
  robots: "index,follow",
  type: "website",
};

const coreRouteMetadata: Record<string, SeoRouteMetadata> = {
  "/generator": {
    title: "US Driver's License PDF417 Generator | PDF417.LIVE",
    description: "Create and preview structured PDF417 test data in the PDF417.LIVE generator, then download a PNG or JPEG for authorized education and software testing.",
    keywords: "PDF417 generator, driver's license PDF417, AAMVA PDF417 test data, PDF417 barcode PNG",
    robots: "index,follow",
  },
  "/states": {
    title: "USA & Canada PDF417 Barcode Formats | PDF417.LIVE",
    description: "Browse the U.S. state, District of Columbia, Canadian province, and territory formats available in the PDF417.LIVE barcode generator.",
    keywords: "USA PDF417 formats, Canada PDF417 formats, state barcode formats, Canadian provincial barcode formats",
    robots: "index,follow",
  },
  "/features": {
    title: "PDF417 Barcode Generator Features | PDF417.LIVE",
    description: "Explore PDF417.LIVE features including structured fields, format revisions, barcode previews, PNG and JPEG downloads, and free Code 128 generation.",
    keywords: "PDF417 barcode features, barcode preview, PDF417 PNG download, Code 128 generator",
    robots: "index,follow",
  },
  "/account": {
    title: "Account & Credits | PDF417.LIVE",
    description: "Manage your PDF417.LIVE account, credits, payments, and private barcode generation history.",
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

const pageMetadata = new Map<string, SeoRouteMetadata>(
  seoPages.map((page) => [page.path, {
    title: page.title,
    description: page.description,
    keywords: `PDF417, ${page.h1.toLowerCase()}, PDF417.LIVE`,
    robots: "index,follow",
    type: page.kind === "article" ? "article" : page.kind === "faq" ? "faq" : "website",
  }]),
);

export function getSeoMetadata(pathname: string): SeoRouteMetadata {
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  if (normalizedPath === "/") return homepageSeo;
  return coreRouteMetadata[normalizedPath] || pageMetadata.get(normalizedPath) || {
    title: "Page Not Found | PDF417.LIVE",
    description: "The requested PDF417.LIVE page could not be found.",
    keywords: "",
    robots: "noindex,nofollow",
    type: "website",
  };
}

export function isIndexableRoute(pathname: string) {
  return getSeoMetadata(pathname).robots.startsWith("index");
}

export function getCanonicalUrl(pathname: string) {
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  return normalizedPath === "/" ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${normalizedPath}`;
}

export function getBreadcrumbs(pathname: string) {
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  const metadata = getSeoMetadata(normalizedPath);
  return [
    { "@type": "ListItem", position: 1, name: "PDF417.LIVE", item: `${SITE_ORIGIN}/` },
    ...(normalizedPath === "/" ? [] : [{ "@type": "ListItem", position: 2, name: metadata.title.replace(" | PDF417.LIVE", ""), item: getCanonicalUrl(normalizedPath) }]),
  ];
}

export function getStructuredData(pathname: string) {
  const normalizedPath = pathname.replace(/\/+$/, "") || "/";
  const metadata = getSeoMetadata(normalizedPath);
  const graph: Record<string, unknown>[] = [
    {
      "@type": "Organization",
      "@id": `${SITE_ORIGIN}/#organization`,
      name: "PDF417.LIVE",
      url: `${SITE_ORIGIN}/`,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_ORIGIN}/#website`,
      name: "PDF417.LIVE",
      url: `${SITE_ORIGIN}/`,
      publisher: { "@id": `${SITE_ORIGIN}/#organization` },
    },
    {
      "@type": "WebPage",
      "@id": `${getCanonicalUrl(normalizedPath)}#webpage`,
      name: metadata.title,
      description: metadata.description,
      url: getCanonicalUrl(normalizedPath),
      isPartOf: { "@id": `${SITE_ORIGIN}/#website` },
      breadcrumb: { "@id": `${getCanonicalUrl(normalizedPath)}#breadcrumb` },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${getCanonicalUrl(normalizedPath)}#breadcrumb`,
      itemListElement: getBreadcrumbs(normalizedPath),
    },
  ];

  if (normalizedPath === "/" || normalizedPath === "/generator") {
    graph.push({
      "@type": "WebApplication",
      "@id": `${SITE_ORIGIN}/#application`,
      name: "PDF417.LIVE PDF417 Barcode Generator",
      url: `${SITE_ORIGIN}/generator`,
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description: "Browser-based PDF417 barcode generation and preview tool for authorized educational, testing, and development workflows.",
      publisher: { "@id": `${SITE_ORIGIN}/#organization` },
    });
  }

  if (metadata.type === "article") {
    graph.push({
      "@type": "Article",
      "@id": `${getCanonicalUrl(normalizedPath)}#article`,
      headline: metadata.title.replace(" | PDF417.LIVE", ""),
      description: metadata.description,
      mainEntityOfPage: getCanonicalUrl(normalizedPath),
      author: { "@id": `${SITE_ORIGIN}/#organization` },
      publisher: { "@id": `${SITE_ORIGIN}/#organization` },
    });
  }

  return { "@context": "https://schema.org", "@graph": graph };
}
