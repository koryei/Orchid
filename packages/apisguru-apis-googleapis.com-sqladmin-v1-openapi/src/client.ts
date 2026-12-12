/**
 * Zero-dependency TypeScript SDK for the Cloud SQL Admin API
 * (`apisguru-apis-googleapis.com-sqladmin-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The request engine, the input guards and the operation table live in
 * `@factory/core`; this file binds the table to typed client methods.
 */
import {
  SqlAdminTransport,
  type SqlAdminFetch,
  type SqlAdminJsonObject,
  type SqlAdminJsonValue,
  type SqlAdminQueryValue,
  type SqlAdminRequestOptions,
  type SqlAdminTransportConfig,
} from "@factory/core/kits/apisguru-apis-googleapis.com-sqladmin-v1-openapi/engine";
import {
  SQLADMIN_ROWS,
  type SqlAdminSdkName,
} from "@factory/core/kits/apisguru-apis-googleapis.com-sqladmin-v1-openapi/endpoints";

export { SqlAdminApiError as ApiError } from "@factory/core/kits/apisguru-apis-googleapis.com-sqladmin-v1-openapi/engine";
export {
  encodePathParam,
  inspectJsonPayload,
  pathParamProblem,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "@factory/core/kits/apisguru-apis-googleapis.com-sqladmin-v1-openapi/guards";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = SQLADMIN_ROWS.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = SqlAdminFetch;

/** A JSON object returned by or sent to the Cloud SQL Admin API. */
export type JsonObject = SqlAdminJsonObject;

/** Any JSON value. */
export type JsonValue = SqlAdminJsonValue;

/** Value accepted as a query-string parameter. */
export type QueryValue = SqlAdminQueryValue;

/** Per-call options merged into every request. */
export type RequestOptions = SqlAdminRequestOptions;

/** Constructor options for {@link OrchidClient}. */
export type ClientOptions = SqlAdminTransportConfig;

/** Flat input object accepted by every generated method. */
export type MethodParams = Record<string, unknown>;

/** Signature shared by every generated SDK method. */
export type SdkMethod = (params?: MethodParams) => Promise<JsonObject>;

/** The generated methods, one per OpenAPI operation. */
export type GeneratedMethods = { [K in SqlAdminSdkName]: SdkMethod };

/** SDK client: the guarded transport plus one method per operation. */
export type OrchidClient = OrchidClientBase & GeneratedMethods;

class OrchidClientBase extends SqlAdminTransport {
  /** Dispatch one table row with a flat input object. */
  run(rowIndex: number, params: MethodParams = {}): Promise<JsonObject> {
    const row = SQLADMIN_ROWS[rowIndex];
    if (row === undefined) {
      throw new Error(`Unknown operation index: ${rowIndex}`);
    }
    return this.send(row.op, params);
  }
}

for (const [index, row] of SQLADMIN_ROWS.entries()) {
  Object.defineProperty(OrchidClientBase.prototype, row.sdk, {
    value(this: OrchidClientBase, params: MethodParams = {}): Promise<JsonObject> {
      return this.run(index, params);
    },
    writable: true,
    configurable: true,
    enumerable: false,
  });
}

/** Typed client for the Cloud SQL Admin API. */
export const OrchidClient: new (options?: ClientOptions) => OrchidClient =
  OrchidClientBase as unknown as new (options?: ClientOptions) => OrchidClient;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
