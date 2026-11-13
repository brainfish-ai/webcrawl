import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  organizationJsonLd,
  softwareApplicationJsonLd,
  websiteJsonLd,
} from "../seo/jsonld";
import { getMarkdownMirror } from "../seo/markdown-mirrors";
import {
  GITHUB_ENGINE,
  HOME_DESCRIPTION,
  HOME_TITLE,
  NPM_MCP,
  NPM_WEBCRAWL,
  ORG_NAME,
  ORG_URL,
  SITE_ALTERNATE_NAME,
  SITE_NAME,
  SITE_URL,
  TITLE_BRAND_SUFFIX,
  X_PROFILE,
  brandedPageTitle,
  pageMetadata,
  stripBrandTitleSuffix,
} from "../seo/site";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const BAD_DASH = /—|--/;

describe("homepage brand metadata", () => {
  it("keeps the homepage title under about 60 characters and pairs brand with product", () => {
    assert.ok(HOME_TITLE.length <= 60, `title length ${HOME_TITLE.length}`);
    assert.match(HOME_TITLE, /^Webcrawl:/);
    assert.match(HOME_TITLE, /Firecrawl alternative/i);
    assert.match(HOME_TITLE, /AI agents/i);
    assert.equal(BAD_DASH.test(HOME_TITLE), false);
    assert.equal(BAD_DASH.test(HOME_DESCRIPTION), false);
  });

  it("describes webcrawl.app as open-source agent web access", () => {
    assert.match(HOME_DESCRIPTION, /webcrawl\.app/i);
    assert.match(HOME_DESCRIPTION, /AI agents/i);
    for (const verb of ["scrape", "crawl", "map", "search", "extract"]) {
      assert.match(HOME_DESCRIPTION, new RegExp(verb, "i"), verb);
    }
    assert.match(HOME_DESCRIPTION, /open source/i);
    assert.match(HOME_DESCRIPTION, /self-host/i);
  });

  it("uses absolute homepage title so OG and Twitter match HOME_TITLE", () => {
    const meta = pageMetadata({
      title: HOME_TITLE,
      description: HOME_DESCRIPTION,
      path: "/",
      absoluteTitle: true,
      markdownAlternate: true,
    });
    assert.deepEqual(meta.title, { absolute: HOME_TITLE });
    assert.equal(meta.openGraph.title, HOME_TITLE);
    assert.equal(meta.twitter.title, HOME_TITLE);
    assert.equal(meta.openGraph.description, HOME_DESCRIPTION);
    assert.equal(meta.twitter.description, HOME_DESCRIPTION);
    assert.equal(meta.alternates.types?.["text/markdown"], `${SITE_URL}/index.md`);
  });
});

describe("title brand suffix", () => {
  it("normalizes legacy suffixes to | Webcrawl", () => {
    assert.equal(stripBrandTitleSuffix("Docs | Webcrawl"), "Docs");
    assert.equal(stripBrandTitleSuffix("Scrape API | Webcrawl Docs"), "Scrape API");
    assert.equal(brandedPageTitle("Pricing"), `Pricing${TITLE_BRAND_SUFFIX}`);
    assert.equal(brandedPageTitle("Blog | Webcrawl"), `Blog${TITLE_BRAND_SUFFIX}`);
    assert.equal(brandedPageTitle("Map API | Webcrawl Docs"), `Map API${TITLE_BRAND_SUFFIX}`);
  });

  it("lets the root template apply | Webcrawl for normal pages", () => {
    const meta = pageMetadata({
      title: "Agents | Webcrawl",
      description: "Connect agents",
      path: "/agents",
    });
    assert.equal(meta.title, "Agents");
    assert.equal(meta.openGraph.title, `Agents${TITLE_BRAND_SUFFIX}`);
    assert.equal(meta.twitter.title, `Agents${TITLE_BRAND_SUFFIX}`);
  });
});

describe("homepage JSON-LD", () => {
  it("emits valid Organization, WebSite and SoftwareApplication JSON with sameAs links", () => {
    const org = organizationJsonLd();
    const site = websiteJsonLd();
    const app = softwareApplicationJsonLd(HOME_DESCRIPTION);

    for (const block of [org, site, app]) {
      const raw = JSON.stringify(block);
      assert.doesNotThrow(() => JSON.parse(raw));
      assert.equal(BAD_DASH.test(raw), false);
    }

    assert.equal(org["@type"], "Organization");
    assert.equal(org.name, SITE_NAME);
    assert.equal(org.alternateName, SITE_ALTERNATE_NAME);
    assert.equal(org.url, SITE_URL);
    assert.deepEqual(org.sameAs, [GITHUB_ENGINE, NPM_WEBCRAWL, NPM_MCP, X_PROFILE]);
    assert.equal(org.parentOrganization.name, ORG_NAME);
    assert.equal(org.parentOrganization.url, ORG_URL);

    assert.equal(site["@type"], "WebSite");
    assert.equal(site.name, SITE_NAME);
    assert.equal(site.alternateName, SITE_ALTERNATE_NAME);
    assert.equal(site.url, SITE_URL);

    assert.equal(app["@type"], "SoftwareApplication");
    assert.equal(app.applicationCategory, "DeveloperApplication");
    assert.equal(app.isAccessibleForFree, true);
    assert.equal(app.license, "MIT");
    assert.equal(app.codeRepository, GITHUB_ENGINE);
    assert.equal(app.offers.price, "0");
    assert.ok(app.sameAs.includes(GITHUB_ENGINE));
    assert.ok(app.sameAs.includes(NPM_WEBCRAWL));
    assert.ok(app.sameAs.includes(NPM_MCP));
  });
});

describe("homepage markdown and llms.txt", () => {
  it("names Webcrawl and what it is on the first line", () => {
    const llms = readFileSync(path.join(ROOT, "public/llms.txt"), "utf8");
    const first = llms.split("\n")[0] ?? "";
    assert.match(first, /^# Webcrawl/);
    assert.match(first, /Firecrawl alternative|AI agents|web access/i);

    const mirror = getMarkdownMirror("/");
    assert.ok(mirror);
    const mirrorFirst = mirror.split("\n")[0] ?? "";
    assert.match(mirrorFirst, /^# Webcrawl/);
    assert.match(mirror, /scrape/i);
    assert.match(mirror, /open-source|open source/i);
    assert.equal(BAD_DASH.test(mirror), false);
  });
});
