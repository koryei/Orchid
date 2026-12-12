/**
 * Zero-dependency TypeScript SDK for the Azure Security Insights API.
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 *
 * The request engine, the operation table and the input guards live in the
 * shared `@factory/core` kit so this package only declares its surface.
 */
export {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  TimeoutError,
  createClient,
  isTransientError,
  normalizeBaseUrl,
  redactSecrets,
  redactText,
  retryAfterMs,
  safeQueryValue,
  safeSegment,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
} from "@factory/core/kits/apisguru-apis-azure.com-securityinsights-securityinsights-2019-01-01-preview-swagger/client";

export type {
  CallArgs,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  ODataOptions,
  QueryValue,
  TokenProvider,
  WorkspaceScope,
} from "@factory/core/kits/apisguru-apis-azure.com-securityinsights-securityinsights-2019-01-01-preview-swagger/client";
