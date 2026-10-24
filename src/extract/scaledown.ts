import { extractDomainHost } from "./currency.js";
import {
  inferListingType,
  inferPricePeriod,
  parsePropertyPrice,
  resolveAbsoluteUrl,
  type PropertyListing,
} from "./real-estate.js";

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
    const res = await fetch(
      "https://ai-gateway.vercel.sh/v1/chat/completions",
      {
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
                          description:
                            "URL or path to the property listing if present",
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
      }
    );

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
        title:
          `${bedsMatch ? `${bedsMatch[1]} bed ` : ""}${propType ? `${propType} ` : ""}at ${address}`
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
