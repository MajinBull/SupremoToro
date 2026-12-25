/* Dopo `vite build`: un HTML per ogni pagina e lingua, più sitemap.xml. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { TRANSLATIONS } from "../src/i18n/translations.js";
import { LOCALES, PAGES, SITE_URL, headTags, localizedPath, pageSeo } from "../src/seo.js";

const dist = new URL("../dist/", import.meta.url);
const template = readFileSync(new URL("index.html", dist), "utf8");

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function fill(html, marker, value) {
  if (!html.includes(marker)) throw new Error(`index.html: manca ${marker}`);
  return html.replace(marker, () => value);
}

const NAV_KEYS = { home: "dashboard", listings: "listings", charts: "charts" };

function renderPage(path, locale) {
  const { title, heading, description } = pageSeo(path, locale);
  const head = [
    `<title>${esc(title)}</title>`,
    ...headTags(path, locale).map(([tag, attrs]) => {
      const list = Object.entries(attrs).map(([k, v]) => `${k}="${esc(v)}"`);
      return `<${tag} ${list.join(" ")} data-seo />`;
    }),
  ];
  if (path === "/") {
    const site = {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Quota Finance",
      url: `${SITE_URL}/`,
    };
    head.push(`<script type="application/ld+json">${JSON.stringify(site)}</script>`);
  }
  const nav = PAGES.map(
    (p) =>
      `<a class="nav-link${p.path === path ? " active" : ""}" href="${localizedPath(p.path, locale)}">${esc(TRANSLATIONS[locale].nav[NAV_KEYS[p.key]])}</a>`,
  ).join("");
  // Stessa testata di Layout.jsx: React la sostituisce all'avvio.
  const body =
    `<div class="app-shell"><header class="app-header"><div class="app-title">Quota</div><nav class="main-nav">${nav}</nav></header>` +
    `<div class="page-intro"><h1>${esc(heading)}</h1><p>${esc(description)}</p></div></div>`;

  let html = fill(template, '<html lang="en">', `<html lang="${locale}">`);
  html = fill(html, "<!--seo-head-->", head.join("\n    "));
  return fill(html, "<!--seo-body-->", body);
}

const urls = [];
for (const locale of LOCALES) {
  for (const { path } of PAGES) {
    const url = localizedPath(path, locale);
    const dir = new URL(`.${url.replace(/\/?$/, "/")}`, dist);
    mkdirSync(dir, { recursive: true });
    writeFileSync(new URL("index.html", dir), renderPage(path, locale));
    urls.push(`  <url><loc>${SITE_URL}${url}</loc></url>`);
  }
}

writeFileSync(
  new URL("sitemap.xml", dist),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
);
console.log(`prerender: ${urls.length} pagine`);
