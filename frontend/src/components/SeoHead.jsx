import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { headTags, pageSeo, splitPath } from "../seo.js";

/** La build scrive già questi tag nell'HTML: qui si aggiornano al cambio pagina. */
export default function SeoHead() {
  const { locale, path } = splitPath(useLocation().pathname);

  useEffect(() => {
    document.title = pageSeo(path, locale).title;
    document.head.querySelectorAll("[data-seo]").forEach((el) => el.remove());
    for (const [tag, attrs] of headTags(path, locale)) {
      const el = document.createElement(tag);
      for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
      el.setAttribute("data-seo", "");
      document.head.appendChild(el);
    }
  }, [path, locale]);

  return null;
}
