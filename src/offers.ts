export interface ProductOffer {
  title: string;
  vendor: string;
  domain: string;
  url: string;
  price: number;
  rawPrice: string;
  currency: string;
  availability?: "in_stock" | "out_of_stock" | "preorder" | "unknown";
  rating?: number;
  reviewCount?: number;
  freeShipping?: boolean;
  shippingNote?: string;
  imageUrl?: string;
  source:
    | "bing-shopping"
    | "google-shopping"
    | "json-ld"
    | "opengraph"
    | "serp-snippet";
}

export interface AggregatedProduct {
  name: string;
  bestOffer: ProductOffer;
  minPrice: number;
  maxPrice: number;
  currency: string;
  offerCount: number;
  vendors: string[];
  offers: ProductOffer[];
}

/**
 * Derive ISO 4217 currency code from a raw price string and/or 2-letter ISO country code.
 * Uses standard currency symbols and ISO country conventions without hardcoded retailer lists.
 */
export function resolveCurrencyCode(
  rawPriceOrCurrency?: string,
  countryCode?: string
): string {
  const s = (rawPriceOrCurrency || "").trim();
  const isoMatch = s.match(/\b([A-Z]{3})\b/);
  if (isoMatch && /^[A-Z]{3}$/.test(isoMatch[1])) {
    return isoMatch[1];
  }
  if (/A\$|AU\$/i.test(s)) {
    return "AUD";
  }
  if (/NZ\$/i.test(s)) {
    return "NZD";
  }
  if (/CA\$|C\$/i.test(s)) {
    return "CAD";
  }
  if (/S\$|SG\$/i.test(s)) {
    return "SGD";
  }
  if (/HK\$/i.test(s)) {
    return "HKD";
  }
  if (s.includes("£")) {
    return "GBP";
  }
  if (s.includes("€")) {
    return "EUR";
  }
  if (s.includes("¥")) {
    return (countryCode || "").toUpperCase() === "CN" ? "CNY" : "JPY";
  }
  if (s.includes("₹")) {
    return "INR";
  }

  const cc = (countryCode || "").trim().toUpperCase();
  if (cc === "AU") {
    return "AUD";
  }
  if (cc === "GB" || cc === "UK") {
    return "GBP";
  }
  if (cc === "CA") {
    return "CAD";
  }
  if (cc === "NZ") {
    return "NZD";
  }
  if (cc === "SG") {
    return "SGD";
  }
  if (cc === "IN") {
    return "INR";
  }
  if (cc === "JP") {
    return "JPY";
  }
  if (cc === "CH") {
    return "CHF";
  }
  if (
    ["DE", "FR", "IT", "ES", "NL", "IE", "AT", "BE", "PT", "FI"].includes(cc)
  ) {
    return "EUR";
  }
  return "USD";
}

/**
 * Parse a numeric price and currency from a human price string such as "$360.41", "A$399.00", "£173.49", "1.299,00 €".
 */
export function parsePriceString(
  raw: string | number | undefined,
  countryCode?: string,
  explicitCurrency?: string,
  maxAllowedPrice = 1_000_000
): { price: number; rawPrice: string; currency: string } | null {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw <= 0) {
      return null;
    }
    const numCurrency = resolveCurrencyCode(explicitCurrency, countryCode);
    return {
      price: Number(raw.toFixed(2)),
      rawPrice: `${numCurrency} ${raw.toFixed(2)}`,
      currency: numCurrency,
    };
  }
  if (!raw || typeof raw !== "string") {
    return null;
  }
  const cleaned = raw.replace(/\s+/g, " ").trim();
  if (!cleaned) {
    return null;
  }

  const numMatch = cleaned.match(/(\d[\d,.]*)/);
  if (!numMatch) {
    return null;
  }
  let numStr = numMatch[1];

  // Handle European decimal comma (e.g. "173,49" or "1.299,00") vs thousands comma ("1,299.00")
  if (/\.\d{3},\d{1,2}$/.test(numStr)) {
    numStr = numStr.replace(/\./g, "").replace(",", ".");
  } else if (/^\d+,\d{1,2}$/.test(numStr)) {
    numStr = numStr.replace(",", ".");
  } else {
    numStr = numStr.replace(/,/g, "");
  }

  const value = Number.parseFloat(numStr);
  if (!Number.isFinite(value) || value <= 0 || value > maxAllowedPrice) {
    return null;
  }

  const currency = resolveCurrencyCode(
    explicitCurrency || cleaned,
    countryCode
  );
  return {
    price: Number(value.toFixed(2)),
    rawPrice: cleaned,
    currency,
  };
}

export function extractDomainHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}

function normalizeAvailability(raw?: string): ProductOffer["availability"] {
  if (!raw) {
    return undefined;
  }
  const s = raw.toLowerCase();
  if (
    s.includes("instock") ||
    s.includes("in_stock") ||
    s.includes("in stock")
  ) {
    return "in_stock";
  }
  if (
    s.includes("outofstock") ||
    s.includes("out_of_stock") ||
    s.includes("sold out")
  ) {
    return "out_of_stock";
  }
  if (
    s.includes("preorder") ||
    s.includes("pre-order") ||
    s.includes("backorder")
  ) {
    return "preorder";
  }
  return "unknown";
}

/**
 * Extract structured ProductOffer items from Bing Shopping HTML (`CustomData` JSON + `<li class="br-item">` seller/rating DOM).
 */
export function parseBingShoppingHtml(
  html: string,
  countryCode?: string
): ProductOffer[] {
  if (!html) {
    return [];
  }

  const sellerByOfferId = new Map<
    string,
    {
      seller?: string;
      rating?: number;
      reviewCount?: number;
      freeShipping?: boolean;
    }
  >();

  const cardRegex =
    /<li[^>]+class=["'][^"']*\bbr-item\b[^"']*["'][^>]*data-offerId=["']([^"']+)["']([\s\S]*?)<\/li>/gi;
  let cardMatch: RegExpExecArray | null;
  while ((cardMatch = cardRegex.exec(html)) !== null) {
    const offerId = cardMatch[1];
    const body = cardMatch[2];
    const sellerRaw =
      (body.match(
        /class=["'][^"']*\bbr-seller(?:\s|["'])[^>]*>([\s\S]*?)<\/div>/i
      ) ||
        body.match(
          /class=["']l2_seller_lgfb[^"']*["'][^>]*title=["']([^"']+)["']/i
        ) ||
        [])[1]
        ?.replace(/<[^>]+>/g, "")
        .trim() || undefined;
    const ratingStr = (body.match(
      /class=["']rating-num["'][^>]*>([\d.]+)<\/div>/i
    ) || [])[1];
    const rating = ratingStr ? Number.parseFloat(ratingStr) : undefined;
    const freeShipping = /Free shipping/i.test(body);
    sellerByOfferId.set(offerId, {
      seller: sellerRaw,
      rating: Number.isFinite(rating) ? rating : undefined,
      freeShipping,
    });
  }

  const offers: ProductOffer[] = [];
  const seenKey = new Set<string>();
  const customDataRegex =
    /"CustomData":"(\{\\u0022MediaUrl\\u0022:[\s\S]*?\})"/g;
  let m: RegExpExecArray | null;

  while ((m = customDataRegex.exec(html)) !== null) {
    try {
      const unescaped = JSON.parse(`"${m[1]}"`) as string;
      const obj = JSON.parse(unescaped) as {
        MediaUrl?: string;
        PageUrl?: string;
        ToolTip?: string;
        GlobalOfferId?: string;
        Price?: string;
        Stars?: number;
      };
      if (!obj.PageUrl || !obj.ToolTip || !obj.Price) {
        continue;
      }
      const parsedPrice = parsePriceString(obj.Price, countryCode);
      if (!parsedPrice) {
        continue;
      }
      const domain = extractDomainHost(obj.PageUrl);
      if (!domain) {
        continue;
      }
      const extra = sellerByOfferId.get(String(obj.GlobalOfferId || "")) || {};
      const vendor = extra.seller || domain;
      const dedupeKey = `${domain}::${parsedPrice.price}::${obj.ToolTip.slice(0, 48).toLowerCase()}`;
      if (seenKey.has(dedupeKey)) {
        continue;
      }
      seenKey.add(dedupeKey);

      offers.push({
        title: obj.ToolTip.trim(),
        vendor,
        domain,
        url: obj.PageUrl,
        price: parsedPrice.price,
        rawPrice: parsedPrice.rawPrice,
        currency: parsedPrice.currency,
        availability: "in_stock",
        ...(extra.rating
          ? { rating: extra.rating }
          : obj.Stars && obj.Stars > 0
            ? { rating: obj.Stars }
            : {}),
        ...(extra.freeShipping
          ? { freeShipping: true, shippingNote: "Free shipping" }
          : {}),
        ...(obj.MediaUrl ? { imageUrl: obj.MediaUrl } : {}),
        source: "bing-shopping",
      });
    } catch {
      // Ignore malformed CustomData block
    }
  }

  return offers;
}

/**
 * Extract structured ProductOffer items from arbitrary retailer or price-aggregator HTML
 * using Schema.org JSON-LD (`Product`, `Offer`, `AggregateOffer`), OpenGraph `product:price:*`, and microdata.
 */
export function extractOffersFromHtml(
  html: string,
  pageUrl: string,
  fallbackTitle?: string,
  countryCode?: string
): ProductOffer[] {
  if (!html || !pageUrl) {
    return [];
  }
  const domain = extractDomainHost(pageUrl);
  if (!domain) {
    return [];
  }
  const offers: ProductOffer[] = [];
  const seen = new Set<string>();

  const pushOffer = (
    candidate: Omit<ProductOffer, "domain"> & { domain?: string }
  ) => {
    const d = candidate.domain || extractDomainHost(candidate.url) || domain;
    const key = `${d}::${candidate.price}::${candidate.url}`;
    if (seen.has(key)) {
      return;
    }
    seen.add(key);
    offers.push({ ...candidate, domain: d });
  };

  // 1. Schema.org JSON-LD (<script type="application/ld+json">)
  const ldRegex =
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let ldMatch: RegExpExecArray | null;
  while ((ldMatch = ldRegex.exec(html)) !== null) {
    const rawJson = ldMatch[1].trim();
    if (!rawJson) {
      continue;
    }
    try {
      const parsed = JSON.parse(rawJson) as unknown;
      const visit = (
        node: unknown,
        inheritedTitle?: string,
        inheritedRating?: number
      ) => {
        if (!node || typeof node !== "object") {
          return;
        }
        if (Array.isArray(node)) {
          for (const item of node) {
            visit(item, inheritedTitle, inheritedRating);
          }
          return;
        }
        const rec = node as Record<string, unknown>;
        if (Array.isArray(rec["@graph"])) {
          visit(rec["@graph"], inheritedTitle, inheritedRating);
        }
        const typeVal = String(rec["@type"] || "").toLowerCase();
        const nodeName =
          typeof rec.name === "string" && rec.name.trim()
            ? rec.name.trim()
            : inheritedTitle || fallbackTitle || domain;
        const aggRatingObj = rec.aggregateRating as
          | Record<string, unknown>
          | undefined;
        const ratingVal =
          aggRatingObj &&
          (typeof aggRatingObj.ratingValue === "number" ||
            typeof aggRatingObj.ratingValue === "string")
            ? Number.parseFloat(String(aggRatingObj.ratingValue))
            : inheritedRating;

        if (typeVal.includes("product") && rec.offers) {
          visit(
            rec.offers,
            nodeName,
            Number.isFinite(ratingVal) ? ratingVal : undefined
          );
        } else if (
          typeVal.includes("offer") ||
          rec.price !== undefined ||
          rec.lowPrice !== undefined
        ) {
          const rawPrice = (rec.price ?? rec.lowPrice) as
            | string
            | number
            | undefined;
          const priceCurrency =
            typeof rec.priceCurrency === "string"
              ? rec.priceCurrency
              : undefined;
          const p = parsePriceString(rawPrice, countryCode, priceCurrency);
          if (p) {
            const offerUrl =
              typeof rec.url === "string" && rec.url.startsWith("http")
                ? rec.url
                : pageUrl;
            const sellerObj = rec.seller as Record<string, unknown> | undefined;
            const sellerName =
              sellerObj &&
              typeof sellerObj.name === "string" &&
              sellerObj.name.trim()
                ? sellerObj.name.trim()
                : extractDomainHost(offerUrl) || domain;
            pushOffer({
              title: nodeName,
              vendor: sellerName,
              url: offerUrl,
              price: p.price,
              rawPrice: p.rawPrice,
              currency: p.currency,
              availability: normalizeAvailability(
                typeof rec.availability === "string"
                  ? rec.availability
                  : undefined
              ),
              ...(Number.isFinite(ratingVal) ? { rating: ratingVal } : {}),
              source: "json-ld",
            });
          }
          if (Array.isArray(rec.offers)) {
            visit(rec.offers, nodeName, ratingVal);
          }
        }
      };
      visit(parsed, fallbackTitle);
    } catch {
      // Ignore malformed JSON-LD script
    }
  }

  // 2. OpenGraph / meta product price tags
  if (offers.length === 0) {
    const ogAmount = (html.match(
      /<meta[^>]+(?:property|name)=["'](?:product|og):price:amount["'][^>]+content=["']([^"']+)["']/i
    ) ||
      html.match(
        /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:product|og):price:amount["']/i
      ) ||
      html.match(/itemprop=["']price["'][^>]+content=["']([^"']+)["']/i) ||
      [])[1];
    const ogCurrency = (html.match(
      /<meta[^>]+(?:property|name)=["'](?:product|og):price:currency["'][^>]+content=["']([^"']+)["']/i
    ) ||
      html.match(
        /itemprop=["']priceCurrency["'][^>]+content=["']([^"']+)["']/i
      ) ||
      [])[1];

    if (ogAmount) {
      const p = parsePriceString(ogAmount, countryCode, ogCurrency);
      if (p) {
        pushOffer({
          title: fallbackTitle || domain,
          vendor: domain,
          url: pageUrl,
          price: p.price,
          rawPrice: p.rawPrice,
          currency: p.currency,
          source: "opengraph",
        });
      }
    }
  }

  return offers;
}

/**
 * Extract fallback price offer from a SERP result title/description when a snippet explicitly states a price
 * (e.g. "Buy Sony WH-1000XM5 from £173.49", "Sony WH-1000XM5 - $399.00 at JB Hi-Fi").
 */
export function extractOfferFromSerpSnippet(
  title: string,
  description: string,
  url: string,
  countryCode?: string
): ProductOffer | null {
  const combined = `${title} ${description}`;
  const priceMatch = combined.match(
    /(?:from\s+|price\s+|now\s+|sale\s+)?((?:A\$|AU\$|NZ\$|CA\$|US\$|\$|£|€|¥|₹)\s?\d[\d,]*(?:\.\d{2})?)/i
  );
  if (!priceMatch) {
    return null;
  }
  const parsed = parsePriceString(priceMatch[1], countryCode);
  if (!parsed) {
    return null;
  }
  const domain = extractDomainHost(url);
  if (!domain) {
    return null;
  }
  return {
    title: title.trim(),
    vendor: domain,
    domain,
    url,
    price: parsed.price,
    rawPrice: parsed.rawPrice,
    currency: parsed.currency,
    source: "serp-snippet",
  };
}

function normalizeProductNameTokens(title: string): string[] {
  const stop = new Set([
    "the",
    "and",
    "with",
    "for",
    "from",
    "buy",
    "new",
    "brand",
    "sealed",
    "official",
    "free",
    "shipping",
    "delivery",
    "sale",
    "deal",
    "deals",
    "price",
    "prices",
    "online",
    "australia",
    "uk",
    "usa",
  ]);
  return title
    .toLowerCase()
    .replace(/[^a-z0-9+]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !stop.has(t));
}

function tokenJaccard(a: string[], b: string[]): number {
  if (a.length === 0 || b.length === 0) {
    return 0;
  }
  const setA = new Set(a);
  const setB = new Set(b);
  let inter = 0;
  for (const t of setA) {
    if (setB.has(t)) {
      inter++;
    }
  }
  const union = setA.size + setB.size - inter;
  return union > 0 ? inter / union : 0;
}

/**
 * Group extracted ProductOffer items into normalized AggregatedProduct clusters and compute `bestOffer` (lowest in-stock price).
 */
export function groupOffersIntoProducts(
  offers: ProductOffer[],
  query: string,
  maxProducts = 10
): AggregatedProduct[] {
  if (offers.length === 0) {
    return [];
  }

  const queryTokens = normalizeProductNameTokens(query);

  // Deduplicate identical (domain, price, url) offers
  const uniqueOffers: ProductOffer[] = [];
  const seen = new Set<string>();
  for (const o of offers) {
    const key = `${o.domain}::${o.price}::${o.url}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    uniqueOffers.push(o);
  }

  interface Cluster {
    name: string;
    tokens: string[];
    offers: ProductOffer[];
  }

  const clusters: Cluster[] = [];

  for (const offer of uniqueOffers) {
    const tokens = normalizeProductNameTokens(offer.title);
    let bestCluster: Cluster | null = null;
    let bestSim = 0;

    for (const c of clusters) {
      const sim = tokenJaccard(tokens, c.tokens);
      if (sim > bestSim) {
        bestSim = sim;
        bestCluster = c;
      }
    }

    if (bestCluster && bestSim >= 0.42) {
      bestCluster.offers.push(offer);
      if (
        offer.title.length < bestCluster.name.length &&
        offer.title.length >= 12
      ) {
        bestCluster.name = offer.title;
      }
    } else {
      clusters.push({
        name: offer.title,
        tokens,
        offers: [offer],
      });
    }
  }

  const products: AggregatedProduct[] = clusters.map((c) => {
    const sorted = [...c.offers].sort((a, b) => {
      const aOut = a.availability === "out_of_stock" ? 1 : 0;
      const bOut = b.availability === "out_of_stock" ? 1 : 0;
      if (aOut !== bOut) {
        return aOut - bOut;
      }
      return a.price - b.price;
    });
    const bestOffer = sorted[0];
    const prices = sorted.map((o) => o.price);
    const vendors = Array.from(new Set(sorted.map((o) => o.vendor)));
    return {
      name: c.name,
      bestOffer,
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
      currency: bestOffer.currency,
      offerCount: sorted.length,
      vendors,
      offers: sorted,
    };
  });

  // Sort clusters by relevance to query tokens + multi-vendor offer count + lowest price
  products.sort((a, b) => {
    const relA = tokenJaccard(normalizeProductNameTokens(a.name), queryTokens);
    const relB = tokenJaccard(normalizeProductNameTokens(b.name), queryTokens);
    const scoreA = relA * 2 + Math.min(a.offerCount, 6) * 0.25;
    const scoreB = relB * 2 + Math.min(b.offerCount, 6) * 0.25;
    if (Math.abs(scoreB - scoreA) > 0.15) {
      return scoreB - scoreA;
    }
    return a.minPrice - b.minPrice;
  });

  return products.slice(0, maxProducts);
}

export interface PropertyListing {
  title: string;
  address: string;
  suburb?: string;
  state?: string;
  postcode?: string;
  country?: string;
  price?: number;
  priceText: string;
  currency?: string;
  pricePeriod?: "total" | "week" | "month" | "year";
  listingType: "sale" | "rent" | "sold" | "unknown";
  propertyType?: string;
  bedrooms?: number;
  bathrooms?: number;
  parking?: number;
  landSize?: string;
  buildingSize?: string;
  url: string;
  portal: string;
  agency?: string;
  agent?: string;
  image?: string;
  latitude?: number;
  longitude?: number;
  extractedVia:
    | "json-state"
    | "rsc-payload"
    | "json-ld"
    | "scaledown-extract-1"
    | "serp-snippet";
}

function inferListingType(
  rawUrl: string,
  rawStatus?: string,
  rawPriceText?: string
): "sale" | "rent" | "sold" | "unknown" {
  const combined = `${rawUrl} ${rawStatus || ""} ${rawPriceText || ""}`.toLowerCase();
  if (
    /\b(sold|recently[\s_-]sold)\b/.test(combined) ||
    /\/(sold|recently_sold)\//.test(rawUrl.toLowerCase())
  ) {
    return "sold";
  }
  if (
    /\b(for[\s_-]rent|to[\s_-]rent|rental|lease|per\s*week|\/wk|\bpw\b|\bpcm\b|\/mo)\b/.test(
      combined
    ) ||
    /\/(rent|for-rent|for_rent|to-rent)\//.test(rawUrl.toLowerCase())
  ) {
    return "rent";
  }
  if (
    /\b(for[\s_-]sale|sale|buy|auction|offers|guide)\b/.test(combined) ||
    /\/(sale|for-sale|for_sale|buy|property-for-sale)\//.test(rawUrl.toLowerCase())
  ) {
    return "sale";
  }
  return "unknown";
}

function inferPricePeriod(
  rawPriceText: string,
  listingType: "sale" | "rent" | "sold" | "unknown"
): "total" | "week" | "month" | "year" {
  const lower = rawPriceText.toLowerCase();
  if (/\b(pw|p\/w|per\s*week|\/wk|\/week|weekly)\b/.test(lower)) {
    return "week";
  }
  if (/\b(pcm|p\/m|per\s*month|\/mo|\/month|monthly)\b/.test(lower)) {
    return "month";
  }
  if (/\b(pa|p\.a\.|per\s*annum|\/yr|\/year|yearly)\b/.test(lower)) {
    return "year";
  }
  return listingType === "rent" ? "week" : "total";
}

function parsePropertyPrice(
  rawPriceText: string | number | undefined | null,
  countryCode?: string,
  explicitCurrency?: string
): { price?: number; priceText: string; currency: string } {
  const defaultCurrency = resolveCurrencyCode(explicitCurrency, countryCode);
  if (typeof rawPriceText === "number" && Number.isFinite(rawPriceText) && rawPriceText > 0) {
    return {
      price: Math.round(rawPriceText),
      priceText: `${defaultCurrency} ${Math.round(rawPriceText).toLocaleString("en-US")}`,
      currency: defaultCurrency,
    };
  }
  const cleaned = String(rawPriceText || "")
    .replace(/\$\$/g, "$")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) {
    return { priceText: "Contact Agent", currency: defaultCurrency };
  }
  // Handle shorthand like "$880k" or "$1.45m"
  const shortMatch = cleaned.match(
    /(?:A\$|AU\$|US\$|\$|£|€)\s*(\d+(?:\.\d+)?)\s*([km])\b/i
  );
  if (shortMatch) {
    const mult = shortMatch[2].toLowerCase() === "m" ? 1_000_000 : 1_000;
    const val = Math.round(Number.parseFloat(shortMatch[1]) * mult);
    const symMatch = cleaned.match(/A\$|AU\$|US\$|\$|£|€/);
    const currency = resolveCurrencyCode(
      explicitCurrency || (symMatch ? symMatch[0] : undefined),
      countryCode
    );
    return {
      price: val,
      priceText: cleaned,
      currency,
    };
  }
  const fullMatch = parsePriceString(
    cleaned,
    countryCode,
    explicitCurrency,
    250_000_000
  );
  if (fullMatch && fullMatch.price > 10) {
    return {
      price: fullMatch.price,
      priceText: cleaned,
      currency: fullMatch.currency,
    };
  }
  return {
    priceText: cleaned,
    currency: defaultCurrency,
  };
}

function resolveAbsoluteUrl(href: string | undefined, baseUrl: string): string {
  if (!href) {
    return baseUrl;
  }
  try {
    return new URL(href, baseUrl).toString();
  } catch {
    return baseUrl;
  }
}

/**
 * Generic recursive JSON-tree walker that discovers property listing objects inside any
 * SSR hydration state (`__NEXT_DATA__`, `<script type="application/json">`, Apollo/Relay state)
 * without hardcoding any portal domain or site-specific JSON path.
 */
function extractPropertyListingsFromJsonTree(
  root: unknown,
  pageUrl: string,
  portal: string,
  countryCode?: string
): PropertyListing[] {
  const results: PropertyListing[] = [];
  const visited = new Set<object>();

  const pickString = (
    obj: Record<string, unknown>,
    keys: string[]
  ): string | undefined => {
    for (const k of keys) {
      const val = obj[k];
      if (typeof val === "string" && val.trim().length > 0) {
        return val.trim();
      }
      if (typeof val === "number" && Number.isFinite(val)) {
        return String(val);
      }
      if (val && typeof val === "object" && !Array.isArray(val)) {
        const nested =
          (val as Record<string, unknown>).value ??
          (val as Record<string, unknown>).formattedValue;
        if (typeof nested === "string" && nested.trim().length > 0) {
          return nested.trim();
        }
      }
    }
    return undefined;
  };

  const pickNumber = (
    obj: Record<string, unknown>,
    keys: string[]
  ): number | undefined => {
    for (const k of keys) {
      const val = obj[k];
      if (typeof val === "number" && Number.isFinite(val) && val >= 0) {
        return val;
      }
      if (typeof val === "string" && /^\d+(?:\.\d+)?$/.test(val.trim())) {
        return Number.parseFloat(val.trim());
      }
      if (val && typeof val === "object" && !Array.isArray(val)) {
        const nestedVal = (val as Record<string, unknown>).value;
        if (
          typeof nestedVal === "number" &&
          Number.isFinite(nestedVal) &&
          nestedVal >= 0
        ) {
          return nestedVal;
        }
        const fmt = (val as Record<string, unknown>).formattedValue;
        if (typeof fmt === "string") {
          const m = fmt.match(/(\d+)/);
          if (m) {
            return Number.parseInt(m[1], 10);
          }
        }
      }
    }
    return undefined;
  };

  const tryConvertCandidateObject = (
    node: Record<string, unknown>
  ): PropertyListing | null => {
    const locObj =
      typeof node.location === "object" && node.location !== null
        ? (node.location as Record<string, unknown>)
        : typeof node.address === "object" && node.address !== null
          ? (node.address as Record<string, unknown>)
          : undefined;
    const priceObj =
      typeof node.price === "object" && node.price !== null
        ? (node.price as Record<string, unknown>)
        : undefined;
    const featuresObj =
      typeof node.features === "object" && node.features !== null
        ? (node.features as Record<string, unknown>)
        : undefined;

    const beds =
      pickNumber(node, [
        "bedrooms",
        "beds",
        "bedroomCount",
        "numberOfBedrooms",
        "bed",
      ]) ?? (featuresObj ? pickNumber(featuresObj, ["bedrooms", "beds", "bed"]) : undefined);
    const baths =
      pickNumber(node, [
        "bathrooms",
        "baths",
        "bathroomCount",
        "numberOfBathroomsTotal",
        "bath",
      ]) ?? (featuresObj ? pickNumber(featuresObj, ["bathrooms", "baths", "bath"]) : undefined);
    const parking =
      pickNumber(node, [
        "carparks",
        "parking",
        "carSpaces",
        "garages",
        "cars",
        "parkingSpaces",
      ]) ??
      (featuresObj
        ? pickNumber(featuresObj, ["carparks", "parking", "cars", "garages"])
        : undefined);

    const hasPriceSignal =
      node.price !== undefined ||
      node.priceText !== undefined ||
      node.priceFrom !== undefined ||
      node.rentPerWeek !== undefined ||
      node.listPrice !== undefined ||
      node.markerPrice !== undefined ||
      node.displayPrice !== undefined;

    if (beds === undefined && baths === undefined && !hasPriceSignal) {
      return null;
    }

    const directAddress =
      pickString(node, [
        "displayAddress",
        "propertyAddress",
        "fullAddress",
        "formattedAddress",
        "streetAddress",
        "addressText",
      ]) ||
      (typeof node.address === "string" ? node.address.trim() : undefined) ||
      (locObj
        ? pickString(locObj, [
            "displayAddress",
            "fullLocation",
            "formattedLocation",
            "formattedAddress",
            "streetAddress",
            "address",
          ])
        : undefined);

    const unitNum = pickString(node, ["unitNumber", "aptNumber", "flatNumber"]);
    const streetNum = pickString(node, ["streetNumber", "houseNumber"]);
    const streetName =
      pickString(node, ["streetName", "street", "thoroughfare"]) ||
      (locObj ? pickString(locObj, ["streetName", "street"]) : undefined);
    const composedStreet = [
      unitNum ? `${unitNum}/${streetNum || ""}`.replace(/\/$/, "") : streetNum,
      streetName,
    ]
      .filter(Boolean)
      .join(" ")
      .trim();

    const suburb =
      pickString(node, [
        "suburbName",
        "suburb",
        "city",
        "locality",
        "addressLocality",
        "town",
      ]) ||
      (locObj
        ? pickString(locObj, [
            "suburbName",
            "suburb",
            "city",
            "locality",
            "addressLocality",
            "neighborhood",
          ])
        : undefined);
    const state =
      pickString(node, [
        "state",
        "stateCode",
        "region",
        "addressRegion",
        "province",
      ]) ||
      (locObj
        ? pickString(locObj, ["state", "stateCode", "region", "addressRegion"])
        : undefined);
    const postcode =
      pickString(node, ["postcode", "postalCode", "zipCode", "zip"]) ||
      (locObj
        ? pickString(locObj, ["postcode", "postalCode", "zipCode", "zip"])
        : undefined);

    const addressParts = [
      directAddress || composedStreet,
      suburb &&
      (!directAddress ||
        !directAddress.toLowerCase().includes(suburb.toLowerCase()))
        ? suburb
        : undefined,
      [
        state &&
        (!directAddress ||
          !directAddress.toLowerCase().includes(state.toLowerCase()))
          ? state
          : undefined,
        postcode && (!directAddress || !directAddress.includes(postcode))
          ? postcode
          : undefined,
      ]
        .filter(Boolean)
        .join(" "),
    ].filter(Boolean);

    const address = addressParts.join(", ").replace(/\s+/g, " ").trim();
    if (!address || address.length < 5 || /^https?:\/\//i.test(address)) {
      return null;
    }
    if (beds === undefined && baths === undefined && !/\d/.test(address)) {
      return null;
    }

    const displayPrices = Array.isArray(priceObj?.displayPrices)
      ? (priceObj.displayPrices as Array<Record<string, unknown>>)
      : [];
    const rawPriceText =
      pickString(node, [
        "priceText",
        "displayPrice",
        "formattedPrice",
        "priceLabel",
      ]) ||
      (priceObj
        ? pickString(priceObj, [
            "formattedPrice",
            "displayPrice",
            "text",
            "label",
          ])
        : undefined) ||
      (displayPrices[0]
        ? pickString(displayPrices[0], ["displayPrice"])
        : undefined) ||
      (typeof node.price === "string" ? node.price.trim() : undefined);

    const rawPriceNum =
      pickNumber(node, [
        "price",
        "priceFrom",
        "markerPrice",
        "listPrice",
        "rentPerWeek",
        "amount",
      ]) ??
      (priceObj
        ? pickNumber(priceObj, ["amount", "price", "value", "minPrice"])
        : undefined);

    const explicitCurrency =
      pickString(node, ["currency", "currencyCode", "priceCurrency"]) ||
      (priceObj
        ? pickString(priceObj, ["currencyCode", "currency"])
        : undefined);

    const parsedPrice = parsePropertyPrice(
      rawPriceText ?? rawPriceNum,
      countryCode,
      explicitCurrency
    );

    const rawHref =
      pickString(node, [
        "url",
        "propertyUrl",
        "listingDetailLink",
        "propertyDetailsRoutePath",
        "detailUrl",
        "canonicalUrl",
        "permalink",
        "slug",
      ]) ||
      (locObj ? pickString(locObj, ["url", "propertyUrl"]) : undefined);
    const detailUrl = resolveAbsoluteUrl(
      rawHref && !rawHref.startsWith("http") && !rawHref.startsWith("/")
        ? `/${rawHref}`
        : rawHref,
      pageUrl
    );

    const statusHint = pickString(node, [
      "saleMethod",
      "status",
      "standardStatus",
      "displayStatus",
      "currentStatus",
      "transactionType",
      "listingType",
      "channel",
    ]);
    const listingType = inferListingType(
      `${detailUrl} ${pageUrl}`,
      statusHint,
      parsedPrice.priceText
    );

    const propTypesArr = Array.isArray(node.propertyTypes)
      ? (node.propertyTypes as unknown[]).map((x) => String(x))
      : [];
    const rawPropType =
      propTypesArr[0] ||
      pickString(node, [
        "propertyType",
        "propertySubType",
        "primaryPropertyType",
        "propertyTypeValue",
        "homeType",
        "buildingType",
      ]);
    const propertyType = rawPropType
      ? rawPropType.replace(/_/g, " ")
      : undefined;

    const agencyObj =
      typeof node.agency === "object" && node.agency !== null
        ? (node.agency as Record<string, unknown>)
        : typeof node.customer === "object" && node.customer !== null
          ? (node.customer as Record<string, unknown>)
          : typeof node.broker === "object" && node.broker !== null
            ? (node.broker as Record<string, unknown>)
            : undefined;
    const agency =
      pickString(node, ["agencyName", "brokerName", "officeName"]) ||
      (agencyObj
        ? pickString(agencyObj, ["name", "brandTradingName", "companyName"])
        : undefined);

    const mediaObj =
      typeof node.media === "object" && node.media !== null
        ? (node.media as Record<string, unknown>)
        : typeof node.propertyImages === "object" &&
            node.propertyImages !== null
          ? (node.propertyImages as Record<string, unknown>)
          : undefined;
    const photosArr = Array.isArray(node.photos)
      ? (node.photos as Array<Record<string, unknown>>)
      : [];
    const image =
      pickString(node, [
        "heroImageUrl",
        "imageUrl",
        "mainImageSrc",
        "thumbnailUrl",
        "photoUrl",
      ]) ||
      (typeof node.image === "string" ? node.image : undefined) ||
      (mediaObj
        ? pickString(mediaObj, [
            "mainImageSrc",
            "heroImageUrl",
            "medium",
            "small",
            "url",
          ])
        : undefined) ||
      (photosArr[0]
        ? pickString(photosArr[0], ["mediaUrl", "url", "src"])
        : undefined);

    const coordsObj =
      typeof locObj?.coordinates === "object" && locObj.coordinates !== null
        ? (locObj.coordinates as Record<string, unknown>)
        : typeof node.gis === "object" && node.gis !== null
          ? (node.gis as Record<string, unknown>)
          : undefined;
    const latitude =
      pickNumber(node, ["latitude", "lat"]) ??
      (locObj ? pickNumber(locObj, ["latitude", "lat"]) : undefined) ??
      (coordsObj ? pickNumber(coordsObj, ["latitude", "lat"]) : undefined);
    const longitude =
      pickNumber(node, ["longitude", "lon", "lng"]) ??
      (locObj ? pickNumber(locObj, ["longitude", "lon", "lng"]) : undefined) ??
      (coordsObj ? pickNumber(coordsObj, ["longitude", "lon", "lng"]) : undefined);

    const landSqm = pickNumber(node, ["landSizeInSqm", "landArea", "lotSize"]);
    const landSize =
      pickString(node, ["landSize", "formattedLandSize"]) ||
      (landSqm && landSqm > 0 ? `${landSqm} sqm` : undefined);
    const sqft = pickNumber(node, ["squareFeet", "floorArea", "buildingArea"]);
    const floorObj =
      typeof node.floorSpace === "object" && node.floorSpace !== null
        ? (node.floorSpace as Record<string, unknown>)
        : undefined;
    const buildingSize =
      (floorObj ? pickString(floorObj, ["formattedDimension"]) : undefined) ||
      (sqft && sqft > 0 ? `${sqft} sqft` : undefined);

    return {
      title:
        pickString(node, ["title", "headline"]) ||
        `${beds ? `${beds} bed ` : ""}${propertyType ? `${propertyType} ` : ""}at ${address}`
          .replace(/\s+/g, " ")
          .trim(),
      address,
      suburb,
      state,
      postcode,
      country: countryCode,
      price: parsedPrice.price ?? rawPriceNum,
      priceText: parsedPrice.priceText,
      currency: parsedPrice.currency,
      pricePeriod:
        typeof node.rentPerWeek === "number" && node.rentPerWeek > 0
          ? "week"
          : priceObj?.frequency === "monthly"
            ? "month"
            : priceObj?.frequency === "weekly"
              ? "week"
              : inferPricePeriod(parsedPrice.priceText, listingType),
      listingType,
      propertyType,
      bedrooms: beds,
      bathrooms: baths,
      parking,
      landSize,
      buildingSize,
      url: detailUrl,
      portal,
      agency,
      image,
      latitude,
      longitude,
      extractedVia: "json-state",
    };
  };

  const walk = (node: unknown, depth: number): void => {
    if (
      depth > 9 ||
      results.length >= 40 ||
      !node ||
      typeof node !== "object"
    ) {
      return;
    }
    if (visited.has(node as object)) {
      return;
    }
    visited.add(node as object);

    if (Array.isArray(node)) {
      for (const el of node) {
        walk(el, depth + 1);
      }
      return;
    }

    const record = node as Record<string, unknown>;
    const candidate = tryConvertCandidateObject(record);
    if (candidate) {
      results.push(candidate);
      return;
    }

    for (const val of Object.values(record)) {
      if (val && typeof val === "object") {
        walk(val, depth + 1);
      }
    }
  };

  walk(root, 0);
  return results;
}

/**
 * Extract structured real-estate property listings from any HTML page via:
 * 1. Generic recursive JSON-tree discovery over `<script id="__NEXT_DATA__">` and `<script type="application/json">`
 * 2. Next.js App Router Flight RSC payload (`self.__next_f.push`)
 * 3. Schema.org JSON-LD (`RealEstateListing`, `Residence`, `SingleFamilyResidence`, `Apartment`, `House`)
 */
export function extractPropertyListingsFromHtml(
  html: string,
  pageUrl: string,
  countryCode?: string
): PropertyListing[] {
  const listings: PropertyListing[] = [];
  const portal = extractDomainHost(pageUrl) || "unknown";

  // 1. Generic SSR JSON state extraction (`__NEXT_DATA__` or any `<script type="application/json">`)
  const jsonScriptRegex =
    /<script[^>]+(?:id=["']__NEXT_DATA__["']|type=["']application\/json["'])[^>]*>([\s\S]*?)<\/script>/gi;
  let scriptMatch: RegExpExecArray | null;
  while ((scriptMatch = jsonScriptRegex.exec(html)) !== null) {
    const rawJson = scriptMatch[1]?.trim();
    if (!rawJson || rawJson.length < 50) {
      continue;
    }
    try {
      const parsedJson = JSON.parse(rawJson);
      const discovered = extractPropertyListingsFromJsonTree(
        parsedJson,
        pageUrl,
        portal,
        countryCode
      );
      if (discovered.length > 0) {
        listings.push(...discovered);
      }
    } catch {
      // Ignore non-JSON script blocks
    }
  }

  // 2. Next.js App Router RSC payload (`self.__next_f.push`) — e.g. Homely.com.au
  if (listings.length === 0 && html.includes('\\"canonicalUri\\":\\"/homes/')) {
    try {
      const rscUnescaped = html.replace(/\\"/g, '"').replace(/\\\\/g, "\\");
      const cardRegex =
        /\{"id":\d+,"statusType":"[^"]+","listingType":"([^"]+)"[\s\S]*?"canonicalUri":"(\/homes\/[^"]+)"[\s\S]*?"priceDetails":\{"longDescription":"([^"]*)"[\s\S]*?"address":\{"streetAddress":"([^"]*)","longAddress":"([^"]*)"[\s\S]*?"features":\{"bathrooms":(\d+|null),"bedrooms":(\d+|null),"cars":(\d+|null)/g;
      for (const m of rscUnescaped.matchAll(cardRegex)) {
        const [, rawListingType, canonicalUri, rawLongPrice, , longAddress, bathsStr, bedsStr, carsStr] = m;
        if (!longAddress) {
          continue;
        }
        const cleanedPriceText = rawLongPrice.replace(/\$\$/g, "$").trim();
        const parsedPrice = parsePropertyPrice(cleanedPriceText, countryCode || "AU", "AUD");
        const detailUrl = resolveAbsoluteUrl(canonicalUri, pageUrl);
        const listingType = inferListingType(detailUrl, rawListingType, cleanedPriceText);
        listings.push({
          title: longAddress,
          address: longAddress,
          country: countryCode || "AU",
          price: parsedPrice.price,
          priceText: parsedPrice.priceText,
          currency: parsedPrice.currency,
          pricePeriod: inferPricePeriod(cleanedPriceText, listingType),
          listingType,
          bedrooms: bedsStr !== "null" ? Number.parseInt(bedsStr, 10) : undefined,
          bathrooms: bathsStr !== "null" ? Number.parseInt(bathsStr, 10) : undefined,
          parking: carsStr !== "null" ? Number.parseInt(carsStr, 10) : undefined,
          url: detailUrl,
          portal,
          extractedVia: "rsc-payload",
        });
      }
    } catch {
      // Ignore RSC regex errors
    }
  }

  // 3. Schema.org JSON-LD (`Residence`, `RealEstateListing`, `SingleFamilyResidence`, `Apartment`, `House`, `Place`)
  if (listings.length === 0) {
    const jsonLdScriptRegex =
      /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
    const ldBlocks: unknown[] = [];
    let ldMatch: RegExpExecArray | null;
    while ((ldMatch = jsonLdScriptRegex.exec(html)) !== null) {
      try {
        ldBlocks.push(JSON.parse(ldMatch[1].trim()));
      } catch {
        // ignore invalid JSON-LD
      }
    }
    const flattenLd = (item: unknown): Array<Record<string, unknown>> => {
      if (!item || typeof item !== "object") {
        return [];
      }
      if (Array.isArray(item)) {
        // When a JSON-LD block is a small tuple array pairing a Residence/RealEstateListing
        // with a sibling Product/Offer object (e.g. `[{ "@type": "SingleFamilyResidence", ... }, { "@type": "Product", "offers": { "price": ... } }]`),
        // propagate the sibling's `offers` / `price` onto the residence object.
        const objs = item.filter(
          (x): x is Record<string, unknown> => Boolean(x && typeof x === "object" && !Array.isArray(x))
        );
        const offerHolder = objs.find((x) => x.offers !== undefined || x.price !== undefined);
        if (offerHolder && objs.length <= 4) {
          return objs.flatMap((x) =>
            flattenLd({
              ...x,
              offers: x.offers ?? offerHolder.offers,
              price: x.price ?? offerHolder.price,
            })
          );
        }
        return item.flatMap(flattenLd);
      }
      const obj = item as Record<string, unknown>;
      const out: Array<Record<string, unknown>> = [obj];
      if (Array.isArray(obj["@graph"])) {
        out.push(...obj["@graph"].flatMap(flattenLd));
      }
      if (Array.isArray(obj.itemListElement)) {
        for (const el of obj.itemListElement) {
          if (el && typeof el === "object") {
            const inner = (el as Record<string, unknown>).item ?? el;
            out.push(...flattenLd(inner));
          }
        }
      }
      if (obj.mainEntity && typeof obj.mainEntity === "object" && !Array.isArray(obj.mainEntity)) {
        const mergedChild: Record<string, unknown> = {
          ...(obj.mainEntity as Record<string, unknown>),
        };
        if (mergedChild.offers === undefined && obj.offers !== undefined) {
          mergedChild.offers = obj.offers;
        }
        if (mergedChild.price === undefined && obj.price !== undefined) {
          mergedChild.price = obj.price;
        }
        if (mergedChild.url === undefined && obj.url !== undefined) {
          mergedChild.url = obj.url;
        }
        if (mergedChild.image === undefined && obj.image !== undefined) {
          mergedChild.image = obj.image;
        }
        out.push(...flattenLd(mergedChild));
      } else if (obj.mainEntity && typeof obj.mainEntity === "object") {
        out.push(...flattenLd(obj.mainEntity));
      }
      return out;
    };
    for (const root of ldBlocks) {
      const nodes = flattenLd(root);
      for (const node of nodes) {
        const rawType = node["@type"];
        const types = Array.isArray(rawType)
          ? rawType.map((t) => String(t))
          : rawType
            ? [String(rawType)]
            : [];
        const isPropertyType = types.some((t) =>
          /^(RealEstateListing|Residence|SingleFamilyResidence|Apartment|House|Accommodation|GatedResidenceCommunity)$/i.test(
            t
          )
        );
        if (!isPropertyType) {
          continue;
        }
        const name = typeof node.name === "string" ? node.name.trim() : "";
        const addrObj =
          typeof node.address === "object" && node.address !== null
            ? (node.address as Record<string, unknown>)
            : undefined;
        const street =
          typeof addrObj?.streetAddress === "string" && addrObj.streetAddress !== "property"
            ? addrObj.streetAddress
            : "";
        const locality =
          typeof addrObj?.addressLocality === "string" ? addrObj.addressLocality : undefined;
        const region =
          typeof addrObj?.addressRegion === "string" ? addrObj.addressRegion : undefined;
        const postalCode =
          typeof addrObj?.postalCode === "string" ? addrObj.postalCode : undefined;
        const address =
          [street, locality, [region, postalCode].filter(Boolean).join(" ")]
            .filter(Boolean)
            .join(", ") || name;
        if (!address || address.length < 5) {
          continue;
        }
        const itemUrl =
          typeof node.url === "string" ? resolveAbsoluteUrl(node.url, pageUrl) : pageUrl;
        const rawOffers = node.offers;
        const offersNode = Array.isArray(rawOffers)
          ? (rawOffers[0] as Record<string, unknown> | undefined)
          : typeof rawOffers === "object" && rawOffers !== null
            ? (rawOffers as Record<string, unknown>)
            : undefined;
        const parsedPrice = parsePropertyPrice(
          (offersNode?.price as string | number | undefined) ||
            (node.price as string | number | undefined),
          countryCode,
          typeof offersNode?.priceCurrency === "string" ? offersNode.priceCurrency : undefined
        );
        const geo =
          typeof node.geo === "object" && node.geo !== null
            ? (node.geo as Record<string, unknown>)
            : undefined;
        const listingType = inferListingType(
          `${itemUrl} ${pageUrl}`,
          typeof node.description === "string" ? node.description : undefined,
          parsedPrice.priceText
        );

        listings.push({
          title: name || address,
          address,
          suburb: locality,
          state: region,
          postcode: postalCode,
          country:
            typeof addrObj?.addressCountry === "string"
              ? addrObj.addressCountry
              : countryCode,
          price: parsedPrice.price,
          priceText: parsedPrice.priceText,
          currency: parsedPrice.currency,
          pricePeriod: inferPricePeriod(parsedPrice.priceText, listingType),
          listingType,
          propertyType: types[0],
          bedrooms:
            typeof node.numberOfBedrooms === "number"
              ? node.numberOfBedrooms
              : typeof node.numberOfRooms === "number"
                ? node.numberOfRooms
                : undefined,
          bathrooms:
            typeof node.numberOfBathroomsTotal === "number"
              ? node.numberOfBathroomsTotal
              : undefined,
          url: itemUrl,
          portal,
          image: typeof node.image === "string" ? node.image : undefined,
          latitude: typeof geo?.latitude === "number" ? geo.latitude : undefined,
          longitude: typeof geo?.longitude === "number" ? geo.longitude : undefined,
          extractedVia: "json-ld",
        });
      }
    }
  }

  return listings;
}

/**
 * Fallback extractor for SERP result snippets when a real-estate result describes a property
 * or suburb listing summary in its title/description.
 */
export function extractPropertyListingFromSerpResult(
  title: string,
  description: string,
  url: string,
  countryCode?: string
): PropertyListing | null {
  const combined = `${title} ${description}`;
  const bedsMatch = combined.match(/(\d+)\s*(?:bed(?:room)?s?|bd|br)\b/i);
  const bathsMatch = combined.match(/(\d+)\s*(?:bath(?:room)?s?|ba)\b/i);
  const carsMatch = combined.match(/(\d+)\s*(?:car(?:\s*spaces?)?|parking|garage)\b/i);
  const priceMatch = combined.match(
    /((?:A\$|AU\$|US\$|\$|£|€)\s?\d[\d,]*(?:\.\d+)?(?:\s*(?:k|m|pw|per\s*week|\/wk|pcm|\/mo))?)/i
  );

  // Require either a price or bed+bath mention to qualify as a property listing
  if (!priceMatch && !(bedsMatch && bathsMatch)) {
    return null;
  }

  const portal = extractDomainHost(url);
  if (!portal) {
    return null;
  }
  const parsedPrice = parsePropertyPrice(priceMatch?.[1], countryCode);
  const listingType = inferListingType(url, title, parsedPrice.priceText);
  const propTypeMatch = combined.match(
    /\b(house|apartment|unit|flat|townhouse|villa|terrace|penthouse|studio|duplex|land|acreage)\b/i
  );

  return {
    title: title.trim(),
    address: title.replace(/\s*[|-]\s*[^|-]+$/, "").trim(),
    country: countryCode,
    price: parsedPrice.price,
    priceText: parsedPrice.priceText,
    currency: parsedPrice.currency,
    pricePeriod: inferPricePeriod(parsedPrice.priceText, listingType),
    listingType,
    propertyType: propTypeMatch ? propTypeMatch[1] : undefined,
    bedrooms: bedsMatch ? Number.parseInt(bedsMatch[1], 10) : undefined,
    bathrooms: bathsMatch ? Number.parseInt(bathsMatch[1], 10) : undefined,
    parking: carsMatch ? Number.parseInt(carsMatch[1], 10) : undefined,
    url,
    portal,
    extractedVia: "serp-snippet",
  };
}

/**
 * Tier-2 ultra-cheap RLCD-class structured extraction using `scaledown/scaledown-extract-1`
 * via Vercel AI Gateway ($0.05 / 1M input tokens, $0.00 / 1M output tokens).
 * Extracts structured `PropertyListing[]` from clean page markdown or SERP snippets when
 * deterministic JSON-state / JSON-LD extraction yields insufficient results.
 */
export async function extractPropertyListingsWithScaleDown(
  text: string,
  pageUrl: string,
  countryCode?: string,
  timeoutMs = 3000
): Promise<PropertyListing[]> {
  const apiKey =
    process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN || "";
  const trimmed = text.trim().slice(0, 6_000);
  if (!apiKey || trimmed.length < 40) {
    return [];
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const portal = extractDomainHost(pageUrl) || "unknown";

  try {
    const res = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "scaledown/scaledown-extract-1",
        messages: [
          {
            role: "system",
            content:
              "Extract distinct residential or commercial property listings with street or suburb addresses, prices, bedrooms, bathrooms, parking, and property types.",
          },
          {
            role: "user",
            content: trimmed,
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "property_listings",
            schema: {
              type: "object",
              properties: {
                listings: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      address: {
                        type: "string",
                        description:
                          "street address, suburb, city, state, and postcode of the property",
                      },
                      price: {
                        type: "string",
                        description:
                          "property price, price guide, or weekly/monthly rent amount",
                      },
                      bedrooms: {
                        type: "string",
                        description: "number of bedrooms",
                      },
                      bathrooms: {
                        type: "string",
                        description: "number of bathrooms",
                      },
                      parking: {
                        type: "string",
                        description: "number of car spaces or garages",
                      },
                      property_type: {
                        type: "string",
                        description:
                          "property type such as House, Apartment, Townhouse, Unit, Villa, or Land",
                      },
                      listing_url: {
                        type: "string",
                        description: "URL or path to the property listing if present",
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return [];
    }

    const payload = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = payload.choices?.[0]?.message?.content;
    if (!rawContent) {
      return [];
    }

    const parsed = JSON.parse(rawContent) as {
      structured_result?: {
        listings?: Array<Record<string, unknown>>;
      };
      listings?: Array<Record<string, unknown>>;
    };
    const items =
      parsed.structured_result?.listings ??
      (Array.isArray(parsed.listings) ? parsed.listings : []);
    if (!Array.isArray(items) || items.length === 0) {
      return [];
    }

    const out: PropertyListing[] = [];
    for (const item of items) {
      const address =
        typeof item.address === "string" ? item.address.trim() : "";
      if (!address || address.length < 5) {
        continue;
      }
      const rawPrice =
        typeof item.price === "string" ? item.price.trim() : undefined;
      const parsedPrice = parsePropertyPrice(rawPrice, countryCode);
      const rawUrl =
        typeof item.listing_url === "string" && item.listing_url.trim()
          ? resolveAbsoluteUrl(item.listing_url.trim(), pageUrl)
          : pageUrl;
      const listingType = inferListingType(
        rawUrl,
        undefined,
        parsedPrice.priceText
      );
      const bedsMatch =
        typeof item.bedrooms === "string" || typeof item.bedrooms === "number"
          ? String(item.bedrooms).match(/(\d+)/)
          : null;
      const bathsMatch =
        typeof item.bathrooms === "string" || typeof item.bathrooms === "number"
          ? String(item.bathrooms).match(/(\d+)/)
          : null;
      const carsMatch =
        typeof item.parking === "string" || typeof item.parking === "number"
          ? String(item.parking).match(/(\d+)/)
          : null;
      const propType =
        typeof item.property_type === "string" && item.property_type.trim()
          ? item.property_type.trim()
          : undefined;

      out.push({
        title: `${bedsMatch ? `${bedsMatch[1]} bed ` : ""}${propType ? `${propType} ` : ""}at ${address}`
          .replace(/\s+/g, " ")
          .trim(),
        address,
        country: countryCode,
        price: parsedPrice.price,
        priceText: parsedPrice.priceText,
        currency: parsedPrice.currency,
        pricePeriod: inferPricePeriod(parsedPrice.priceText, listingType),
        listingType,
        propertyType: propType,
        bedrooms: bedsMatch ? Number.parseInt(bedsMatch[1], 10) : undefined,
        bathrooms: bathsMatch ? Number.parseInt(bathsMatch[1], 10) : undefined,
        parking: carsMatch ? Number.parseInt(carsMatch[1], 10) : undefined,
        url: rawUrl,
        portal: extractDomainHost(rawUrl) || portal,
        extractedVia: "scaledown-extract-1",
      });
    }
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

export function dedupePropertyListings(
  listings: PropertyListing[],
  maxListings = 30
): PropertyListing[] {
  const sourceOrder: Record<PropertyListing["extractedVia"], number> = {
    "json-state": 0,
    "rsc-payload": 1,
    "json-ld": 2,
    "scaledown-extract-1": 3,
    "serp-snippet": 4,
  };
  const sorted = [...listings].sort(
    (a, b) => sourceOrder[a.extractedVia] - sourceOrder[b.extractedVia]
  );
  const seen = new Set<string>();
  const out: PropertyListing[] = [];
  for (const item of sorted) {
    const normAddr = item.address.toLowerCase().replace(/[^a-z0-9]+/g, "");
    const key = `${normAddr}::${item.portal}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    out.push(item);
    if (out.length >= maxListings) {
      break;
    }
  }
  return out;
}
