import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const dist = path.join(root, "dist");
const origin = "https://pdf417.live";
const pages = JSON.parse(await readFile(path.join(root, "src/content/seo-pages.json"), "utf8"));

const corePages = {
  "/": {
    title: "US Driver's License Barcode Generator | PDF417.LIVE",
    description: "PDF417.LIVE is an online PDF417 AAMVA barcode generator for creating and customizing US Driver's License PDF417 barcodes. Simple, fast and easy to use.",
    h1: "US Driver's License Barcode Generator",
    intro: "Create and customize PDF417 AAMVA barcode data for US Driver's License formats with PDF417.LIVE, an easy-to-use online barcode generation platform.",
    robots: "index,follow",
  },
  "/generator": {
    title: "US Driver's License PDF417 Generator | PDF417.LIVE",
    description: "Create and preview structured PDF417 test data in the PDF417.LIVE generator, then download a PNG or JPEG for authorized education and software testing.",
    h1: "US Driver's License PDF417 Generator",
    intro: "Select a supported format, enter authorized test data, preview the PDF417 symbol, and download the resulting image.",
    robots: "index,follow",
  },
  "/states": {
    title: "USA & Canada PDF417 Barcode Formats | PDF417.LIVE",
    description: "Browse the U.S. state, District of Columbia, Canadian province, and territory formats available in the PDF417.LIVE barcode generator.",
    h1: "USA & Canada PDF417 Barcode Formats",
    intro: "Browse available state, province, and territory revisions before opening the PDF417 generator.",
    robots: "index,follow",
  },
  "/features": {
    title: "PDF417 Barcode Generator Features | PDF417.LIVE",
    description: "Explore PDF417.LIVE features including structured fields, format revisions, barcode previews, PNG and JPEG downloads, and free Code 128 generation.",
    h1: "PDF417 Barcode Generator Features",
    intro: "Review the supported workflow, output formats, and browser-based tools available in PDF417.LIVE.",
    robots: "index,follow",
  },
  "/account": {
    title: "Account & Credits | PDF417.LIVE",
    description: "Manage your PDF417.LIVE account, credits, payments, and private barcode generation history.",
    h1: "Your PDF417.LIVE Account",
    intro: "Sign in to manage credits and private barcode history.",
    robots: "noindex,nofollow",
  },
  "/admin": {
    title: "Admin Dashboard | PDF417.LIVE",
    description: "Private administration dashboard for PDF417.LIVE.",
    h1: "PDF417.LIVE Admin Dashboard",
    intro: "This private area is not intended for search indexing.",
    robots: "noindex,nofollow",
  },
};

const escapeHtml = (value = "") => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

function bodyFor(page, route) {
  if (page.kind === "blog") {
    return `<main><p>PDF417.LIVE learning center</p><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.intro)}</p><h2>Browse the learning guides</h2><ul>${pages.filter((item) => item.kind === "article").map((item) => `<li><a href="${item.path}">${escapeHtml(item.h1)}</a></li>`).join("")}</ul></main>`;
  }
  const sections = (page.sections || []).map((section) => `<section><h2>${escapeHtml(section.heading)}</h2>${section.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("")}</section>`).join("");
  const faqs = (page.faqs || []).map((faq) => `<details><summary>${escapeHtml(faq.question)}</summary><p>${escapeHtml(faq.answer)}</p></details>`).join("");
  const cta = page.cta ? `<p><a href="${page.cta.path}">${escapeHtml(page.cta.label)}</a></p>` : page.externalCta ? `<p><a href="${page.externalCta.href}">${escapeHtml(page.externalCta.label)}</a></p>` : "";
  return `<main><p>PDF417.LIVE resource</p><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.intro)}</p>${sections}${faqs ? `<section><h2>Frequently asked questions</h2>${faqs}</section>` : ""}${cta}</main>`;
}

function coreBody(page, route) {
  const links = route === "/" ? `<p><a href="/generator">Open the PDF417 generator</a> · <a href="/learn/what-is-pdf417">Learn what PDF417 is</a> · <a href="/faq">Read frequently asked questions</a></p>` : `<p><a href="/generator">Open the PDF417 generator</a> · <a href="/blog">Browse PDF417 guides</a></p>`;
  return `<main><p>PDF417.LIVE resource</p><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.intro)}</p>${links}</main>`;
}

function structuredData(route, page) {
  const canonical = route === "/" ? `${origin}/` : `${origin}${route}`;
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${origin}/#organization`, name: "PDF417.LIVE", url: `${origin}/` },
      { "@type": "WebSite", "@id": `${origin}/#website`, name: "PDF417.LIVE", url: `${origin}/` },
      { "@type": "WebPage", "@id": `${canonical}#webpage`, name: page.title, description: page.description, url: canonical },
      { "@type": "BreadcrumbList", "@id": `${canonical}#breadcrumb`, itemListElement: route === "/" ? [{ "@type": "ListItem", position: 1, name: "PDF417.LIVE", item: `${origin}/` }] : [{ "@type": "ListItem", position: 1, name: "PDF417.LIVE", item: `${origin}/` }, { "@type": "ListItem", position: 2, name: page.h1, item: canonical }] },
      ...(page.kind === "article" ? [{ "@type": "Article", "@id": `${canonical}#article`, headline: page.h1, description: page.description, mainEntityOfPage: canonical, author: { "@id": `${origin}/#organization` }, publisher: { "@id": `${origin}/#organization` } }] : []),
      ...(route === "/" || route === "/generator" ? [{ "@type": "WebApplication", name: "PDF417.LIVE PDF417 Barcode Generator", url: `${origin}/generator`, applicationCategory: "BusinessApplication", operatingSystem: "Web", description: "Browser-based PDF417 barcode generation and preview tool for authorized educational, testing, and development workflows." }] : []),
    ],
  }).replace(/</g, "\\u003c");
}

function renderTemplate(template, route, page, body) {
  const canonical = route === "/" ? `${origin}/` : `${origin}${route}`;
  let html = template
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(page.title)}</title>`)
    .replace(/<meta name="description"[^>]*>/i, `<meta name="description" content="${escapeHtml(page.description)}" />`)
    .replace(/<meta name="keywords"[^>]*>/i, `<meta name="keywords" content="PDF417 barcode generator, ${escapeHtml(page.h1.toLowerCase())}, PDF417.LIVE" />`)
    .replace(/<meta name="robots"[^>]*>/i, `<meta name="robots" content="${page.robots || "index,follow"}" />`)
    .replace(/<link rel="canonical"[^>]*>/i, `<link rel="canonical" href="${canonical}" />`)
    .replace(/<meta property="og:title"[^>]*>/i, `<meta property="og:title" content="${escapeHtml(page.title)}" />`)
    .replace(/<meta property="og:description"[^>]*>/i, `<meta property="og:description" content="${escapeHtml(page.description)}" />`)
    .replace(/<meta property="og:url"[^>]*>/i, `<meta property="og:url" content="${canonical}" />`)
    .replace(/<meta name="twitter:title"[^>]*>/i, `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`)
    .replace(/<meta name="twitter:description"[^>]*>/i, `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`)
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/i, `<script id="pdf417-seo-jsonld" type="application/ld+json">${structuredData(route, page)}</script>`)
    .replace(/<div id="root">[\s\S]*?<\/div>/i, `<div id="root">${body}</div>`);
  return html;
}

const template = await readFile(path.join(dist, "index.html"), "utf8");
const routes = [...Object.keys(corePages), ...pages.map((page) => page.path)];
const indexableRoutes = routes.filter((route) => {
  const page = corePages[route] || pages.find((item) => item.path === route);
  return page?.robots !== "noindex,nofollow";
});

const sitemapEntries = indexableRoutes.map((route) => {
  const loc = route === "/" ? `${origin}/` : `${origin}${route}`;
  return `  <url><loc>${loc}</loc></url>`;
}).join("\n");

await writeFile(
  path.join(dist, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapEntries}\n</urlset>\n`,
  "utf8",
);

for (const route of routes) {
  const page = corePages[route] || pages.find((item) => item.path === route);
  const output = renderTemplate(template, route, page, corePages[route] ? coreBody(page, route) : bodyFor(page, route));
  const target = route === "/" ? path.join(dist, "index.html") : path.join(dist, route.slice(1), "index.html");
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, output, "utf8");
}

const notFound = renderTemplate(template, "/404", {
  title: "Page Not Found | PDF417.LIVE",
  description: "The requested PDF417.LIVE page could not be found.",
  robots: "noindex,nofollow",
  h1: "Page not found",
  intro: "The page you requested does not exist.",
}, `<main><p>PDF417.LIVE</p><h1>Page not found</h1><p>The page you requested does not exist.</p><p><a href="/">Return to PDF417.LIVE</a></p></main>`);
await writeFile(path.join(dist, "404.html"), notFound, "utf8");

console.log(`Generated ${routes.length} route snapshots plus 404.html and ${indexableRoutes.length} sitemap entries.`);
