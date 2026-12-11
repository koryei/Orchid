
/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Every operation of the OpenAPI document, keyed by its `operationId` (which is
 * also the SDK method name) and mapped to its path template. This single table
 * is the only place a path or an operation id is stored: the manifest below and
 * the client methods both derive from it.
 */
export const P = {
  getDealerInventoryActive: "/car/dealer/inventory/active",
  getRecallHistory: "/car/recall/{vin}",
  getClientFilters: "/client/configure/get",
  setClientFilters: "/client/configure/set",
  crmCheck: "/crm_check/car/{vin}",
  getUkDealer: "/dealer/car/uk/{id}",
  getDealer: "/dealer/car/{id}",
  getHeavyEquipmentDealer: "/dealer/heavy-equipment/{id}",
  getMotorcycleDealer: "/dealer/motorcycle/{id}",
  getRvDealer: "/dealer/rv/{id}",
  dealerSearch: "/dealers/car",
  dealerSearchUk: "/dealers/car/uk",
  dealerSearchHeavyEquipment: "/dealers/heavy-equipment",
  dealerSearchMotorcycle: "/dealers/motorcycle",
  dealerSearchRv: "/dealers/rv",
  decodeViaEPI: "/decode/car/epi/{vin}/specs",
  decodeViaNeoVIN: "/decode/car/neovin/{vin}/specs",
  decode: "/decode/car/{vin}/specs",
  getUkCarHistory: "/history/car/uk/{vrm}",
  getCarHistory: "/history/car/{vin}",
  getCachedImage: "/image/cache/car/{listingID}/{imageID}",
  getAuctionListing: "/listing/car/auction/{id}",
  getAuctionListingExtra: "/listing/car/auction/{id}/extra",
  getAuctionListingMedia: "/listing/car/auction/{id}/media",
  getFsboListing: "/listing/car/fsbo/{id}",
  getFsboListingExtra: "/listing/car/fsbo/{id}/extra",
  getFsboListingMedia: "/listing/car/fsbo/{id}/media",
  getUkListing: "/listing/car/uk/{id}",
  getUkListingExtra: "/listing/car/uk/{id}/extra",
  getUkListingMedia: "/listing/car/uk/{id}/media",
  getListing: "/listing/car/{id}",
  getListingExtra: "/listing/car/{id}/extra",
  getListingMedia: "/listing/car/{id}/media",
  getHeavyEquipmentListing: "/listing/heavy-equipment/{id}",
  getHeavyEquipmentListingExtra: "/listing/heavy-equipment/{id}/extra",
  getHeavyEquipmentListingMedia: "/listing/heavy-equipment/{id}/media",
  getMotorcycleListing: "/listing/motorcycle/{id}",
  getMotorcycleListingExtra: "/listing/motorcycle/{id}/extra",
  getMotorcycleListingMedia: "/listing/motorcycle/{id}/media",
  getUkRvListing: "/listing/rv/uk/{id}",
  getUkRvListingExtra: "/listing/rv/uk/{id}/extra",
  getUkRvListingMedia: "/listing/rv/uk/{id}/media",
  getRvListing: "/listing/rv/{id}",
  getRvListingExtra: "/listing/rv/{id}/extra",
  getRvListingMedia: "/listing/rv/{id}/media",
  getMDS: "/mds/car",
  getPopularCars: "/popular/cars",
  predictCarPrice: "/predict/car/price",
  fareValue: "/predict/car/uk/fmv",
  predictUkCarPrice: "/predict/car/uk/price",
  getSalesCount: "/sales/car",
  searchActiveCars: "/search/car/active",
  searchAndRankCar: "/search/car/active/rank",
  rankCar: "/search/car/active/rank/listings",
  searchAuctionCars: "/search/car/auction/active",
  autoComplete: "/search/car/auto-complete",
  searchFsboCars: "/search/car/fsbo/active",
  oemSearch: "/search/car/incentive/oem",
  searchRecentCars: "/search/car/recents",
  searchUkCars: "/search/car/uk/active",
  searchRecentUkCars: "/search/car/uk/recents",
  searchHeavyEquipment: "/search/heavy-equipment/active",
  heavyEquipmentAutoComplete: "/search/heavy-equipment/auto-complete",
  searchMotorcycles: "/search/motorcycle/active",
  motorcycleAutoComplete: "/search/motorcycle/auto-complete",
  searchRvs: "/search/rv/active",
  rvAutoComplete: "/search/rv/auto-complete",
  searchUkRvs: "/search/rv/uk/active",
  specsAutoComplete: "/specs/car/auto-complete",
  getTaxonomyTerms: "/specs/car/terms",
  getDailyStats: "/stats/car",
} as const;

/** Every operation id of the API. */
export type OperationId = keyof typeof P;

/** The only operations that write; everything else is a GET. */
const POST_OPS = new Set<string>(["setClientFilters", "searchAndRankCar", "rankCar"]);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.entries(P).map(([operationId, path]) => ({
  method: POST_OPS.has(operationId) ? "POST" : "GET",
  path,
  operationId,
}));
