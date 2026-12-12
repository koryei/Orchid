/**
 * Zero-dependency TypeScript SDK for the Azure Batch Management API
 * (`apisguru-apis-azure.com-batch-batchmanagement-2019-08-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every value crossing the trust boundary is validated by `./security`.
 *
 * The request engine, the operation table and the input guards live in the
 * shared `@factory/core` kit so this package only declares its surface.
 */
export {
  ApiError,
  OrchidClient,
  TokenManager,
  createClient,
  parseRetryAfter,
} from "@factory/core/kits/apisguru-apis-azure.com-batch-batchmanagement-2019-08-01-swagger/client-impl";
export {
  BODY_METHODS,
  SDK_ENDPOINTS,
} from "@factory/core/kits/apisguru-apis-azure.com-batch-batchmanagement-2019-08-01-swagger/endpoints";
export type {
  ClientMethods,
} from "@factory/core/kits/apisguru-apis-azure.com-batch-batchmanagement-2019-08-01-swagger/methods";
export type * from "@factory/core/kits/apisguru-apis-azure.com-batch-batchmanagement-2019-08-01-swagger/api-params";
export type * from "@factory/core/kits/apisguru-apis-azure.com-batch-batchmanagement-2019-08-01-swagger/models";
