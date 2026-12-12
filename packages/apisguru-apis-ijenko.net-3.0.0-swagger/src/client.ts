/**
 * Zero-dependency TypeScript SDK for the IoE² IoT API
 * (`apisguru-apis-ijenko.net-3.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The endpoint table, the request engine, the hardening guards, the token
 * refresher and the electricity vocabulary all live in `@factory/core`, so
 * this package only binds them to its own API surface.
 */
import { OrchidClient as CoreClient } from "@factory/core/kits/apisguru-apis-ijenko.net-3.0.0-swagger/transport";
import type { ClientOptions } from "@factory/core/kits/apisguru-apis-ijenko.net-3.0.0-swagger/types";

export {
  ApiError,
  DEFAULT_BASE_URL,
  METHOD_NAMES,
  OPERATION_METHODS,
  OrchidClient,
} from "@factory/core/kits/apisguru-apis-ijenko.net-3.0.0-swagger/transport";
export type { OperationName } from "@factory/core/kits/apisguru-apis-ijenko.net-3.0.0-swagger/transport";
export { SDK_ENDPOINTS, ROWS, pathKeysOf } from "@factory/core/kits/apisguru-apis-ijenko.net-3.0.0-swagger/rows";
export type { Row } from "@factory/core/kits/apisguru-apis-ijenko.net-3.0.0-swagger/rows";
export {
  MAX_BODY_CHARS,
  MAX_BODY_DEPTH,
  headerValue,
  isDangerousKey,
  parseRetryAfter,
  pathValue,
  sanitizePayload,
  serializeBody,
} from "@factory/core/kits/apisguru-apis-ijenko.net-3.0.0-swagger/guards";
export {
  TokenRefresher,
  type TokenRefresherOptions,
} from "@factory/core/kits/apisguru-apis-ijenko.net-3.0.0-swagger/token-refresher";
export {
  ELECTRICITY_FLOWS,
  type ElectricityFlowName,
  type Span,
} from "@factory/core/kits/apisguru-apis-ijenko.net-3.0.0-swagger/electricity";
export type * from "@factory/core/kits/apisguru-apis-ijenko.net-3.0.0-swagger/types";

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): CoreClient {
  return new CoreClient(options);
}

export { KIT as CORE_KIT } from "./kit-path";
