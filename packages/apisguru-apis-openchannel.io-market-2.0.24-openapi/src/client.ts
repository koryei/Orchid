/**
 * Zero-dependency TypeScript SDK for the OpenChannel Market API.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController` and
 * `FormData`. Every operation is described once in the route table of the kit,
 * and `SDK_ENDPOINTS` is derived from it, so the bundle stays small. The shared
 * request, retry, guard and schema helpers live in `@factory/core`.
 */
export {
  DEFAULT_BASE_URL,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
} from "@factory/core/kits/apisguru-apis-openchannel.io-market-2.0.24-openapi/client-kit";
export { ApiError } from "@factory/core/kits/apisguru-apis-openchannel.io-market-2.0.24-openapi/errors";
export { ValidationError } from "@factory/core/kits/apisguru-apis-openchannel.io-market-2.0.24-openapi/errors";
export type {
  ClientOptions,
  DeveloperFields,
  EndpointSpec,
  FetchLike,
  FileDownload,
  JsonObject,
  JsonPage,
  ListParams,
  PathParams,
  QueryParams,
  QueryValue,
  RequestOptions,
  StatSeries,
  TokenProvider,
} from "@factory/core/kits/apisguru-apis-openchannel.io-market-2.0.24-openapi/types";
