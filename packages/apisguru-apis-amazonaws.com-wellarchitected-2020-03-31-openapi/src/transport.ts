/**
 * Shared HTTP transport, provided by `@factory/core`.
 *
 * Re-exported under the names this package has always used so existing
 * consumers keep working.
 */
export { TableTransport as WellArchitectedTransport, SdkApiError } from "@factory/core";

export { DEFAULT_REGION, DEFAULT_BASE_URL, WellArchitectedApiError } from "./client";

export type { WellArchitectedClientConfig } from "./client";

export type {
  JsonObject,
  SdkEndpointSpec as EndpointSpec,
  SdkRequestOptions as RequestOptions,
  SdkCallOptions as CallOptions,
  RouteFields as FieldMap,
} from "@factory/core";
