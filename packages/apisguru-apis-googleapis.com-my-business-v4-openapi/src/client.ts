/**
 * Zero-dependency TypeScript SDK for the Google My Business API v4
 * (`apisguru-apis-googleapis.com-my-business-v4-openapi`).
 *
 * The transport, the retry/refresh loop and the hostile-input guards live in
 * `@factory/core`; this package keeps only its endpoint table and its
 * re-exports, so every operation is one short row instead of one method.
 */
import { endpointSpecs, parseRows } from "@factory/core/kits/apisguru-apis-googleapis.com-my-business-v4-openapi/rows";
import { ROWS_1 } from "./endpoints/part-1";
import { ROWS_2 } from "./endpoints/part-2";

export { ApiError, OrchidClient, createClient, decodeBody } from "@factory/core/kits/apisguru-apis-googleapis.com-my-business-v4-openapi/transport";
export type {
  ClientOptions,
  FetchLike,
  JsonValue,
  PathParams,
  QueryValue,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-googleapis.com-my-business-v4-openapi/transport";
export {
  assertSafeBaseUrl,
  assertSafePath,
  assertSafePayload,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathSegment,
} from "@factory/core/kits/apisguru-apis-googleapis.com-my-business-v4-openapi/guards";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every endpoint row of the API, parsed once at module load. */
export const ENDPOINT_ROWS = parseRows([...ROWS_1, ...ROWS_2]);

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = endpointSpecs(ENDPOINT_ROWS);
