/**
 * Zero-dependency TypeScript SDK for the Cloud Deploy API
 * (`apisguru-apis-googleapis.com-clouddeploy-v1-openapi`).
 *
 * The transport, the endpoint-table helpers and the security helpers live in
 * `@factory/core`; the typed method surface lives in `./surface`. This file is
 * the SDK entry point and re-exports the pieces callers import from it.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
export { OrchidClient, SDK_ENDPOINTS, createClient } from "./surface";

export { DEFAULT_BASE_URL } from "@factory/core/kits/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/transport";
export {
  MAX_BODY_CHARS,
  MAX_BODY_DEPTH,
  assertSafeBody,
  encodePathValue,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  serializeBody,
} from "@factory/core/kits/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/security";
export { ApiError } from "@factory/core/kits/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/types";
export type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  GlobalQuery,
  Operation,
  OperationInput,
  Page,
  PageQuery,
  PathParams,
  QueryParams,
  QueryValue,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/types";
