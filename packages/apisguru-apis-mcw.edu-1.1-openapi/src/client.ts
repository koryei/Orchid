/**
 * Zero-dependency TypeScript SDK for the Rat Genome Database (RGD) REST API.
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`), so
 * the same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */
export {
  ApiError,
  buildUrl,
  parseBase,
  pathParamNames,
  safeHeaders,
  DEFAULT_BASE_URL,
} from "./core.js";

export type {
  ClientConfig,
  EndpointSpec,
  FetchLike,
  HttpMethod,
  Json,
  OperationSpec,
  Params,
  RequestOptions,
} from "./core.js";

export { ALL_OPERATIONS, SDK_ENDPOINTS, XDB_SOURCES, getOperation } from "./endpoints/operations.js";
export { SDK_METHODS, SDK_METHOD_NAMES } from "./endpoints/methods.js";
export { RgdClient, createClient } from "./client-impl.js";
export type { AuthConfig, RgdClientOptions } from "./client-impl.js";
export { SingleFlight } from "./single-flight.js";
export {
  assertBounded,
  assertLinearInput,
  assertSafeHeader,
  encodePathSegment,
  fullyDecode,
  isPollutingKey,
  isSensitiveHeader,
  redactSecrets,
  sanitizeRecord,
} from "./security.js";
