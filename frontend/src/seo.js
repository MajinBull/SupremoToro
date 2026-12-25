import { TRANSLATIONS } from "./i18n/translations.js";

/* Usato sia dal browser (SeoHead) sia dalla build (scripts/prerender.mjs). */

export const SITE_URL = "https://www.quota.finance";
export const LOCALES = ["en", "it"];
export const PAGES = [
  { key: "home", path: "/" },
  { key: "listings", path: "/listings" },
  { key: "charts", path: "/charts" },
];

/** "/it/listings/" → { locale: "it", path: "/listings" } */
export function splitPath(pathname) {
  const clean = pathname.replace(/\/+$/, "") || "/";
  if (clean === "/it") return { locale: "it", path: "/" };
  if (clean.startsWith("/it/")) return { locale: "it", path: clean.slice(3) };
  return { locale: "en", path: clean };
}

/** ("/listings", "it") → "/it/listings" */
export function localizedPath(path, locale) {
  return locale === "it" ? `/it${path}` : path;
}

export function pageSeo(path, locale) {
  const { key } = PAGES.find((p) => p.path === path) ?? PAGES[0];
  const seo = TRANSLATIONS[locale].seo;
  return {
    title: seo[`${key}Title`],
    heading: seo[`${key}Heading`],
    description: seo[`${key}Desc`],
  };
}

/** Tag di <head> per una pagina, come coppie [tag, attributi]; <title> è a parte. */
export function headTags(path, locale) {
  const { title, description } = pageSeo(path, locale);
  const urlFor = (l) => SITE_URL + localizedPath(path, l);
  const image = `${SITE_URL}/og-image.png`;
  return [
    ["meta", { name: "description", content: description }],
    ["link", { rel: "canonical", href: urlFor(locale) }],
    ...LOCALES.map((l) => ["link", { rel: "alternate", hreflang: l, href: urlFor(l) }]),
    ["link", { rel: "alternate", hreflang: "x-default", href: urlFor("en") }],
    ["meta", { property: "og:site_name", content: "Quota Finance" }],
    ["meta", { property: "og:type", content: "website" }],
    ["meta", { property: "og:title", content: title }],
    ["meta", { property: "og:description", content: description }],
    ["meta", { property: "og:url", content: urlFor(locale) }],
    ["meta", { property: "og:locale", content: locale === "it" ? "it_IT" : "en_US" }],
    ["meta", { property: "og:image", content: image }],
    ["meta", { property: "og:image:width", content: "1200" }],
    ["meta", { property: "og:image:height", content: "630" }],
    ["meta", { property: "og:image:alt", content: "Quota Finance" }],
    ["meta", { name: "twitter:card", content: "summary_large_image" }],
  ];
}
