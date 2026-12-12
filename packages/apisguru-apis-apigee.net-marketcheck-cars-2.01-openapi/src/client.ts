/**
 * Marketcheck Cars SDK entry point.
 *
 * The implementation lives in the shared core kit so several packages can
 * reuse the same request, retry, hardening and MCP plumbing.
 */
export { ApiError, OrchidClient, SDK_ENDPOINTS, createClient } from "@factory/core/kits/apisguru-apis-apigee.net-marketcheck-cars-2.01-openapi/client";
export type {
  EndpointSpec,
  QueryParams,
  QueryValue,
} from "@factory/core/kits/apisguru-apis-apigee.net-marketcheck-cars-2.01-openapi/client";
export type { OperationId } from "@factory/core/kits/apisguru-apis-apigee.net-marketcheck-cars-2.01-openapi/endpoints";
export type {
  AutoCompleteParams,
  AutoCompleteResponse,
  Build,
  CRMResponse,
  CacheImageResponse,
  CarRankResponse,
  CarSearchParams,
  ClientOptions,
  DailyStats,
  Dealer,
  DealerSearchParams,
  DealersResponse,
  FareValue,
  FetchLike,
  HistoricalListing,
  HistoryParams,
  JsonObject,
  Listing,
  ListingExtraAttributes,
  ListingMedia,
  ListingParams,
  Mds,
  NeoVIN,
  OperationRequest,
  PopularCars,
  PricePrediction,
  RequestOptions,
  Sales,
  SearchResponse,
  UkCarSearchParams,
  UkSearchResponse,
} from "@factory/core/kits/apisguru-apis-apigee.net-marketcheck-cars-2.01-openapi/types";
