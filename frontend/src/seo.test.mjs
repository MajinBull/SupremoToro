import assert from "node:assert/strict";
import { LOCALES, PAGES, headTags, localizedPath, pageSeo, splitPath } from "./seo.js";

for (const locale of LOCALES) {
  for (const { path } of PAGES) {
    const url = localizedPath(path, locale);
    assert.deepEqual(splitPath(url), { locale, path });
    assert.deepEqual(splitPath(`${url}/`), { locale, path });
    for (const text of Object.values(pageSeo(path, locale))) assert.ok(text);
    const canonical = headTags(path, locale).find(([, a]) => a.rel === "canonical")[1].href;
    assert.equal(canonical, `https://www.quota.finance${url}`);
  }
}
assert.deepEqual(splitPath("/it"), { locale: "it", path: "/" });
assert.deepEqual(splitPath("/items"), { locale: "en", path: "/items" });
console.log("seo ok");
