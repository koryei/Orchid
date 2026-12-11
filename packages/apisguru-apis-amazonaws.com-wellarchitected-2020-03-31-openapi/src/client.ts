/**
 * Zero-dependency TypeScript SDK for the AWS Well-Architected Tool API
 * (2020-03-31).
 *
 * The transport (origin locking, retry with backoff, timeouts, abort signals)
 * lives in `./transport`; this module declares the endpoint surface and the
 * `SDK_ENDPOINTS` manifest covering 100% of the operations defined in
 * `specs/valid/apisguru-apis-amazonaws.com-wellarchitected-2020-03-31-openapi.json`.
 *
 * Every endpoint is one row of the table in `./endpoints`. `SDK_ENDPOINTS` is
 * projected from those rows and each client method is installed from the same
 * row on construction, so the whole surface costs one loop rather than one
 * hand written wrapper per operation.
 */
import { ROWS } from "./endpoints";
import { fields, methodName } from "./endpoints/row";
import {
  WellArchitectedTransport,
  type EndpointSpec,
  type RequestOptions,
  type WellArchitectedClientConfig,
} from "./transport";
import type { WellArchitectedApi } from "./api";

export {
  DEFAULT_BASE_URL,
  DEFAULT_REGION,
  WellArchitectedApiError,
} from "./transport";

export { splitInput } from "./split";

export type {
  CallOptions,
  EndpointSpec,
  FieldMap,
  JsonObject,
  RequestOptions,
  WellArchitectedClientConfig,
} from "./transport";

export type { SplitInput } from "./split";

export { ROWS, ROW_LINES } from "./endpoints";

export type { Row } from "./endpoints/row";

export type { ApiResult, Fn, WellArchitectedApi } from "./api";

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map((row) => ({
  method: row.m,
  path: row.p,
  operationId: row.n,
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Arguments understood by one endpoint method. */
export interface MethodOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Flat input object accepted by a generated endpoint method. */
export type MethodInput = Record<string, unknown>;

/** A generated endpoint method. */
export type Method = (input?: MethodInput, options?: MethodOptions) => Promise<unknown>;

/**
 * Client for the AWS Well-Architected Tool API.
 *
 * Every method is a thin wrapper over the shared transport and maps
 * one-to-one onto an entry of {@link SDK_ENDPOINTS}.
 */
export class WellArchitectedClient extends WellArchitectedTransport {
  constructor(config: WellArchitectedClientConfig = {}) {
    super(config);
    for (const row of ROWS) {
      const name = methodName(row.n);
      if (Object.prototype.hasOwnProperty.call(WellArchitectedClient.prototype, name)) {
        continue;
      }
      const map = fields(row);
      Object.defineProperty(WellArchitectedClient.prototype, name, {
        value(input?: MethodInput, options?: MethodOptions): Promise<unknown> {
          return this.call(row.m, row.n, row.p, input, map, options as RequestOptions | undefined);
        },
        writable: true,
        configurable: true,
      });
    }
  }

  /** Runs one operation by operationId with a flat input object. */
  invoke(operationId: string, input?: MethodInput, options?: MethodOptions): Promise<unknown> {
    const row = ROWS.find((candidate) => candidate.n === operationId);
    if (row === undefined) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    return this.call(row.m, row.n, row.p, input, fields(row), options as RequestOptions | undefined);
  }
}

/** Endpoint methods are installed at construction time from the table. */
export interface WellArchitectedClient extends WellArchitectedApi {}

/** Creates a client with the given configuration. */
export function createClient(config: WellArchitectedClientConfig = {}): WellArchitectedClient {
  return new WellArchitectedClient(config);
}
