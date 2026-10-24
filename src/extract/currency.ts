const VALID_ISO_CURRENCIES = new Set([
  "USD",
  "AUD",
  "GBP",
  "EUR",
  "CAD",
  "NZD",
  "SGD",
  "HKD",
  "JPY",
  "CNY",
  "INR",
  "CHF",
  "SEK",
  "NOK",
  "DKK",
  "ZAR",
  "BRL",
  "MXN",
  "AED",
  "SAR",
  "THB",
  "MYR",
  "IDR",
  "PHP",
  "VND",
  "KRW",
  "PLN",
  "TRY",
  "TWD",
]);

/**
 * Derive ISO 4217 currency code from a raw price string and/or 2-letter ISO country code.
 * Uses standard currency symbols and ISO country conventions without hardcoded retailer lists.
 */
export function resolveCurrencyCode(
  rawPriceOrCurrency?: string,
  countryCode?: string
): string {
  const s = (rawPriceOrCurrency || "").trim();
  const isoMatches = s.match(/\b([A-Z]{3})\b/g);
  if (isoMatches) {
    for (const code of isoMatches) {
      if (VALID_ISO_CURRENCIES.has(code)) {
        return code;
      }
    }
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
