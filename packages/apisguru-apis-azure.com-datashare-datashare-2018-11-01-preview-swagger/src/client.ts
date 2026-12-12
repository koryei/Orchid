/**
 * Zero-dependency TypeScript SDK for the Azure DataShare management API
 * (`apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The request engine, the route table and the input guards live in the shared
 * `@factory/core` kit so this package only declares its surface.
 */
export {
  ApiError,
  OrchidClient,
  createClient,
} from "@factory/core/kits/apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger/client-impl";
export {
  API_PATHS,
  ROUTES,
  SDK_ENDPOINTS,
} from "@factory/core/kits/apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger/endpoints";
export {
  assertSafeKey,
  encodeSegment,
  redactSecrets,
  safeJsonBody,
  sanitizeHeaderValue,
} from "@factory/core/kits/apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger/guards";
export type * from "@factory/core/kits/apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger/models";
export type * from "@factory/core/kits/apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger/operations";
