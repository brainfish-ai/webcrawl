export {
  extractDomainHost,
  parsePriceString,
  resolveCurrencyCode,
} from "./currency.js";

export {
  extractOfferFromSerpSnippet,
  extractOffersFromHtml,
  groupOffersIntoProducts,
  parseBingShoppingHtml,
  type AggregatedProduct,
  type ProductOffer,
} from "./shopping.js";

export {
  dedupePropertyListings,
  extractPropertyListingFromSerpResult,
  extractPropertyListingsFromHtml,
  inferListingType,
  inferPricePeriod,
  parsePropertyPrice,
  type PropertyListing,
} from "./real-estate.js";

export { extractPropertyListingsWithScaleDown } from "./scaledown.js";
