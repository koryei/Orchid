/**
 * Zero-dependency TypeScript SDK for the ThreatJammer.com User API
 * (`apisguru-apis-threatjammer.com-1.2.27-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is reachable through {@link OrchidClient.request} and the
 * compact {@link OrchidClient.call} route dispatcher; the few hot operations
 * get a typed convenience method on top. The transport, guards and endpoint
 * table live in `@factory/core`, shared with the other generated packages.
 */
export { ApiError, OrchidClient, createClient } from "@factory/core/kits/apisguru-apis-threatjammer.com-1.2.27-openapi/client-core";
export type {
  IpLogParams,
  OriginAnalysisParams,
  ReportedIpParams,
} from "@factory/core/kits/apisguru-apis-threatjammer.com-1.2.27-openapi/client-core";
export { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-threatjammer.com-1.2.27-openapi/routes";
export type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  JsonObject,
  PageParams,
  QueryValue,
  RequestOptions,
  RequestSpec,
} from "@factory/core/kits/apisguru-apis-threatjammer.com-1.2.27-openapi/types";
