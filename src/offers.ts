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
  extractedVia: "next-data" | "rsc-payload" | "json-ld" | "serp-snippet";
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
 * Extract structured real-estate property listings from a portal HTML page via:
 * 1. Next.js `__NEXT_DATA__` (View.com.au, Rightmove.co.uk, Trulia.com, Zillow/Redfin/OnTheMarket)
 * 2. Next.js App Router RSC payload `self.__next_f.push` (Homely.com.au)
 * 3. Schema.org JSON-LD (`RealEstateListing`, `Residence`, `SingleFamilyResidence`, `Apartment`, `House`, `Place`)
 */
export function extractPropertyListingsFromHtml(
  html: string,
  pageUrl: string,
  countryCode?: string
): PropertyListing[] {
  const listings: PropertyListing[] = [];
  const portal = extractDomainHost(pageUrl) || "unknown";

  // 1. Next.js __NEXT_DATA__ extraction
  const nextDataMatch = html.match(
    /<script[^>]+id=["']__NEXT_DATA__["'][^>]*>([\s\S]*?)<\/script>/i
  );
  if (nextDataMatch?.[1]) {
    try {
      const nextJson = JSON.parse(nextDataMatch[1]) as Record<string, unknown>;
      const props = (nextJson.props as Record<string, unknown>) || {};
      const pageProps = (props.pageProps as Record<string, unknown>) || {};

      // 1a. View.com.au: props.pageProps.data.listings[]
      const viewData = pageProps.data as Record<string, unknown> | undefined;
      const viewListings = Array.isArray(viewData?.listings)
        ? (viewData.listings as Array<Record<string, unknown>>)
        : [];
      for (const item of viewListings) {
        const unit = item.unitNumber ? `${String(item.unitNumber)}/` : "";
        const street = [
           `${unit}${item.streetNumber ? String(item.streetNumber) : ""}`.trim(),
          item.streetName ? String(item.streetName) : "",
        ]
          .filter(Boolean)
          .join(" ")
          .trim();
        const suburb = item.suburbName ? String(item.suburbName) : undefined;
        const state = item.state ? String(item.state) : undefined;
        const postcode = item.postcode ? String(item.postcode) : undefined;
        const addressParts = [
          street || (item.streetAddress ? String(item.streetAddress) : ""),
          suburb,
          [state, postcode].filter(Boolean).join(" "),
        ].filter(Boolean);
        const address = addressParts.join(", ");
        if (!address) {
          continue;
        }
        const rawPriceVal =
          typeof item.priceFrom === "number" && item.priceFrom > 0
            ? item.priceFrom
            : typeof item.rentPerWeek === "number" && item.rentPerWeek > 0
              ? item.rentPerWeek
              : undefined;
        const rawPriceText = item.priceText
          ? String(item.priceText)
          : rawPriceVal
            ? `$${rawPriceVal.toLocaleString("en-US")}`
            : "Contact Agent";
        const parsedPrice = parsePropertyPrice(
          rawPriceText || rawPriceVal,
          countryCode || "AU",
          "AUD"
        );
        const detailUrl = resolveAbsoluteUrl(
          item.listingDetailLink ? String(item.listingDetailLink) : undefined,
          pageUrl
        );
        const listingType = inferListingType(
          detailUrl || pageUrl,
          item.saleMethod ? String(item.saleMethod) : item.status ? String(item.status) : undefined,
          rawPriceText
        );
        const propTypes = Array.isArray(item.propertyTypes)
          ? (item.propertyTypes as string[])
          : [];
        const agencyObj = item.agency as Record<string, unknown> | undefined;
        const locObj = item.location as Record<string, unknown> | undefined;

        listings.push({
          title: `${address}${propTypes[0] ? ` - ${propTypes[0]}` : ""}`,
          address,
          suburb,
          state,
          postcode,
          country: "AU",
          price: parsedPrice.price ?? rawPriceVal,
          priceText: parsedPrice.priceText,
          currency: parsedPrice.currency,
          pricePeriod:
            typeof item.rentPerWeek === "number" && item.rentPerWeek > 0
              ? "week"
              : inferPricePeriod(rawPriceText, listingType),
          listingType,
          propertyType: propTypes[0] || (item.primaryPropertyType ? String(item.primaryPropertyType) : undefined),
          bedrooms: typeof item.bedrooms === "number" ? item.bedrooms : undefined,
          bathrooms: typeof item.bathrooms === "number" ? item.bathrooms : undefined,
          parking: typeof item.carparks === "number" ? item.carparks : undefined,
          landSize:
            typeof item.landSizeInSqm === "number" && item.landSizeInSqm > 0
              ? `${item.landSizeInSqm} sqm`
              : undefined,
          url: detailUrl,
          portal,
          agency: agencyObj?.name ? String(agencyObj.name) : undefined,
          image: item.heroImageUrl ? String(item.heroImageUrl) : undefined,
          latitude: typeof locObj?.lat === "number" ? locObj.lat : undefined,
          longitude: typeof locObj?.lon === "number" ? locObj.lon : undefined,
          extractedVia: "next-data",
        });
      }

      // 1b. Rightmove.co.uk: props.pageProps.searchResults.properties[]
      const rmSearchResults = pageProps.searchResults as Record<string, unknown> | undefined;
      const rmProperties = Array.isArray(rmSearchResults?.properties)
        ? (rmSearchResults.properties as Array<Record<string, unknown>>)
        : [];
      for (const prop of rmProperties) {
        const address = prop.displayAddress
          ? String(prop.displayAddress).replace(/\s+/g, " ").trim()
          : "";
        if (!address) {
          continue;
        }
        const priceObj = prop.price as Record<string, unknown> | undefined;
        const displayPrices = Array.isArray(priceObj?.displayPrices)
          ? (priceObj.displayPrices as Array<Record<string, unknown>>)
          : [];
        const displayPriceStr = displayPrices[0]?.displayPrice
          ? String(displayPrices[0].displayPrice)
          : priceObj?.amount
            ? `£${Number(priceObj.amount).toLocaleString("en-GB")}`
            : "POA";
        const amount =
          typeof priceObj?.amount === "number" && priceObj.amount > 0
            ? priceObj.amount
            : undefined;
        const currency = priceObj?.currencyCode
          ? String(priceObj.currencyCode)
          : "GBP";
        const detailUrl = resolveAbsoluteUrl(
          prop.propertyUrl ? String(prop.propertyUrl) : undefined,
          pageUrl
        );
        const listingType = inferListingType(
          detailUrl || pageUrl,
          prop.transactionType ? String(prop.transactionType) : undefined,
          displayPriceStr
        );
        const customer = prop.customer as Record<string, unknown> | undefined;
        const propImages = prop.propertyImages as Record<string, unknown> | undefined;
        const loc = prop.location as Record<string, unknown> | undefined;

        listings.push({
          title: `${prop.bedrooms ? `${prop.bedrooms} bed ` : ""}${prop.propertySubType ? `${prop.propertySubType} ` : "Property "}at ${address}`,
          address,
          country: "GB",
          price: amount,
          priceText: displayPriceStr,
          currency,
          pricePeriod:
            priceObj?.frequency === "monthly"
              ? "month"
              : priceObj?.frequency === "weekly"
                ? "week"
                : inferPricePeriod(displayPriceStr, listingType),
          listingType,
          propertyType: prop.propertySubType ? String(prop.propertySubType) : undefined,
          bedrooms: typeof prop.bedrooms === "number" ? prop.bedrooms : undefined,
          bathrooms: typeof prop.bathrooms === "number" ? prop.bathrooms : undefined,
          url: detailUrl,
          portal,
          agency: customer?.brandTradingName ? String(customer.brandTradingName) : undefined,
          image: propImages?.mainImageSrc ? String(propImages.mainImageSrc) : undefined,
          latitude: typeof loc?.latitude === "number" ? loc.latitude : undefined,
          longitude: typeof loc?.longitude === "number" ? loc.longitude : undefined,
          extractedVia: "next-data",
        });
      }

      // 1c. Trulia.com: props.searchData.homes[]
      const truliaSearch =
        (props.searchData as Record<string, unknown> | undefined) ||
        (pageProps.searchData as Record<string, unknown> | undefined);
      const truliaHomes = Array.isArray(truliaSearch?.homes)
        ? (truliaSearch.homes as Array<Record<string, unknown>>)
        : [];
      for (const home of truliaHomes) {
        const loc = home.location as Record<string, unknown> | undefined;
        const address = loc?.fullLocation
          ? String(loc.fullLocation)
          : loc?.formattedLocation
            ? String(loc.formattedLocation)
            : "";
        if (!address) {
          continue;
        }
        const priceObj = home.price as Record<string, unknown> | undefined;
        const rawFormatted = priceObj?.formattedPrice
          ? String(priceObj.formattedPrice)
          : "";
        const parsedPrice = parsePropertyPrice(
          rawFormatted || (typeof priceObj?.price === "number" ? priceObj.price : undefined),
          countryCode || "US",
          priceObj?.currencyCode ? String(priceObj.currencyCode) : "USD"
        );
        const bedsObj = home.bedrooms as Record<string, unknown> | undefined;
        const bathsObj = home.bathrooms as Record<string, unknown> | undefined;
        const floorObj = home.floorSpace as Record<string, unknown> | undefined;
        const propTypeObj = home.propertyType as Record<string, unknown> | undefined;
        const mediaObj = home.media as Record<string, unknown> | undefined;
        const coords = loc?.coordinates as Record<string, unknown> | undefined;
        const detailUrl = resolveAbsoluteUrl(
          home.url ? String(home.url) : undefined,
          pageUrl
        );
        const listingType = inferListingType(
          `${detailUrl} ${pageUrl}`,
          home.currentStatus ? String(home.currentStatus) : undefined,
          rawFormatted
        );

        listings.push({
          title: address,
          address,
          suburb: loc?.city ? String(loc.city) : undefined,
          state: loc?.stateCode ? String(loc.stateCode) : undefined,
          postcode: loc?.zipCode ? String(loc.zipCode) : undefined,
          country: "US",
          price:
            typeof priceObj?.price === "number" && priceObj.price > 0
              ? priceObj.price
              : parsedPrice.price,
          priceText: parsedPrice.priceText,
          currency: parsedPrice.currency,
          pricePeriod: inferPricePeriod(parsedPrice.priceText, listingType),
          listingType,
          propertyType: propTypeObj?.value
            ? String(propTypeObj.value).replace(/_/g, " ")
            : undefined,
          bedrooms: typeof bedsObj?.value === "number" ? bedsObj.value : undefined,
          bathrooms: typeof bathsObj?.value === "number" ? bathsObj.value : undefined,
          buildingSize: floorObj?.formattedDimension
            ? String(floorObj.formattedDimension)
            : undefined,
          url: detailUrl,
          portal,
          image: mediaObj?.medium
            ? String(mediaObj.medium)
            : mediaObj?.small
              ? String(mediaObj.small)
              : undefined,
          latitude: typeof coords?.latitude === "number" ? coords.latitude : undefined,
          longitude: typeof coords?.longitude === "number" ? coords.longitude : undefined,
          extractedVia: "next-data",
        });
      }

      // 1d. ColdwellBanker.com: pageProps.propertiesData.properties[]
      const cbPropsData = pageProps.propertiesData as
        | Record<string, unknown>
        | undefined;
      const cbProperties = Array.isArray(cbPropsData?.properties)
        ? (cbPropsData.properties as Array<Record<string, unknown>>)
        : [];
      for (const prop of cbProperties) {
        const address = prop.propertyAddress
          ? String(prop.propertyAddress).trim()
          : "";
        if (!address) {
          continue;
        }
        const rawPriceText = prop.price ? String(prop.price) : "";
        const markerPrice =
          typeof prop.markerPrice === "number" && prop.markerPrice > 0
            ? prop.markerPrice
            : undefined;
        const parsedPrice = parsePropertyPrice(
          rawPriceText || markerPrice,
          countryCode || "US",
          "USD"
        );
        const detailUrl = resolveAbsoluteUrl(
          prop.propertyDetailsRoutePath
            ? String(prop.propertyDetailsRoutePath)
            : undefined,
          pageUrl
        );
        const statusStr = prop.standardStatus
          ? String(prop.standardStatus)
          : prop.displayStatus
            ? String(prop.displayStatus)
            : undefined;
        const listingType = inferListingType(
          `${detailUrl} ${pageUrl}`,
          statusStr,
          rawPriceText
        );
        const gis = prop.gis as Record<string, unknown> | undefined;
        const photos = Array.isArray(prop.photos)
          ? (prop.photos as Array<Record<string, unknown>>)
          : [];
        const addrParts = address.split(",").map((s) => s.trim());
        const stateZip = addrParts[addrParts.length - 1] || "";
        const stateZipMatch = stateZip.match(/^([A-Z]{2})\s+(\d{5})/);

        listings.push({
          title: address,
          address,
          suburb: addrParts.length >= 2 ? addrParts[addrParts.length - 2] : undefined,
          state: stateZipMatch?.[1],
          postcode: stateZipMatch?.[2],
          country: "US",
          price: markerPrice ?? parsedPrice.price,
          priceText: rawPriceText || parsedPrice.priceText,
          currency: "USD",
          pricePeriod: inferPricePeriod(rawPriceText || parsedPrice.priceText, listingType),
          listingType: listingType === "unknown" ? "sale" : listingType,
          propertyType: prop.propertyTypeValue
            ? String(prop.propertyTypeValue)
            : undefined,
          bedrooms: typeof prop.beds === "number" ? prop.beds : undefined,
          bathrooms: typeof prop.baths === "number" ? prop.baths : undefined,
          buildingSize: prop.squareFeet ? `${prop.squareFeet} sqft` : undefined,
          url: detailUrl,
          portal,
          agency: prop.isCbrListing ? "Coldwell Banker Realty" : undefined,
          image: photos[0]?.mediaUrl ? String(photos[0].mediaUrl) : undefined,
          latitude: typeof gis?.latitude === "number" ? gis.latitude : undefined,
          longitude: typeof gis?.longitude === "number" ? gis.longitude : undefined,
          extractedVia: "next-data",
        });
      }
    } catch {
      // Ignore malformed __NEXT_DATA__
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
      if (obj.mainEntity && typeof obj.mainEntity === "object") {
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
        const offersNode =
          typeof node.offers === "object" && node.offers !== null
            ? (node.offers as Record<string, unknown>)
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
    address: title.replace(/\s*[|-]\s*(?:Domain|realestate\.com\.au|Zillow|Redfin|Realtor\.com|Trulia|Rightmove|Zoopla|Homely|View\.com\.au).*$/i, "").trim(),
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

export function dedupePropertyListings(
  listings: PropertyListing[],
  maxListings = 30
): PropertyListing[] {
  const sourceOrder: Record<PropertyListing["extractedVia"], number> = {
    "next-data": 0,
    "rsc-payload": 1,
    "json-ld": 2,
    "serp-snippet": 3,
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
