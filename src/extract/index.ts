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
  resolveAbsoluteUrl,
  type PropertyListing,
} from "./real-estate.js";

export {
  dedupeFlightOffers,
  extractFlightOfferFromSerpResult,
  extractFlightOffersFromHtml,
  inferCabinClass,
  inferDurationAndStops,
  inferRouteFromText,
  inferTripType,
  parseFlightPrice,
  type FlightOffer,
} from "./flights.js";

export {
  dedupeHotelListings,
  extractHotelListingFromSerpResult,
  extractHotelListingsFromHtml,
  parseHotelPrice,
  type HotelListing,
} from "./hotels.js";

export {
  dedupeBusinessListings,
  extractBusinessListingFromSerpResult,
  extractBusinessListingsFromHtml,
  type BusinessListing,
} from "./business.js";

export {
  extractBusinessListingsWithScaleDown,
  extractFlightOffersWithScaleDown,
  extractHotelListingsWithScaleDown,
  extractPropertyListingsWithScaleDown,
} from "./scaledown.js";
