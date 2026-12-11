/**
 * Zero-dependency TypeScript SDK for the AWS Well-Architected Tool API
 * (2020-03-31).
 *
 * The transport (origin locking, retry with backoff, timeouts, abort signals)
 * lives in `@factory/core`; this module declares only the service origin, the
 * endpoint surface and the `SDK_ENDPOINTS` manifest covering 100% of the
 * operations defined in `specs/valid/apisguru-apis-amazonaws.com-wellarchitected-2020-03-31-openapi.json`.
 *
 * Every endpoint is one row of the table in `./endpoints`. `SDK_ENDPOINTS` is
 * projected from those rows and each client method is installed from the same
 * row on construction, so the whole surface costs one loop rather than one
 * hand written wrapper per operation.
 */
import {
  SdkApiError,
  TableTransport,
  fields,
  methodName,
  type RouteFields,
  type Row,
  type SdkCallOptions,
  type SdkEndpointSpec,
  type SdkRequestOptions,
  type TableClientConfig,
} from "@factory/core";
import { ROWS } from "./endpoints";
import type { WellArchitectedApi } from "./api";

export { ROWS, ROW_LINES } from "./endpoints";

export type {
  SdkCallOptions as CallOptions,
  SdkEndpointSpec as EndpointSpec,
  RouteFields as FieldMap,
  JsonObject,
  SdkRequestOptions as RequestOptions,
} from "@factory/core";

export type { ApiResult, Fn, WellArchitectedApi } from "./api";

export type { Row } from "./endpoints/row";

/** Default AWS region of the service endpoint. */
export const DEFAULT_REGION = "us-east-1";
/** Default service endpoint. */
export const DEFAULT_BASE_URL = `https://wellarchitected.${DEFAULT_REGION}.amazonaws.com`;

/** Configuration for the client. */
export interface WellArchitectedClientConfig extends TableClientConfig {
  region?: string;
}

/**
 * Error thrown for every non-2xx response.
 *
 * The message carries only the numeric status and the operation ID; the body
 * is redacted so a credential echoed by the service never reaches a log.
 */
export class WellArchitectedApiError extends SdkApiError {
  constructor(message: string, status: number, body: unknown) {
    super(message, status, body);
    this.name = "WellArchitectedApiError";
  }
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly SdkEndpointSpec[] = ROWS.map((row) => ({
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
export class WellArchitectedClient extends TableTransport {
  constructor(config: WellArchitectedClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    super(config, {
      baseUrl: `https://wellarchitected.${region}.amazonaws.com`,
      errorClass: WellArchitectedApiError,
    });
    for (const row of ROWS) {
      const name = methodName(row.n);
      if (Object.prototype.hasOwnProperty.call(WellArchitectedClient.prototype, name)) {
        continue;
      }
      const route: RouteFields = fields(row);
      Object.defineProperty(WellArchitectedClient.prototype, name, {
        value(input?: MethodInput, options?: MethodOptions): Promise<unknown> {
          return this.call(row.m, row.n, row.p, input, route, options as SdkRequestOptions | undefined);
        },
        writable: true,
        configurable: true,
      });
    }
  }

  /** Runs one operation by operationId with a flat input object. */
  invoke(operationId: string, input?: MethodInput, options?: MethodOptions): Promise<unknown> {
    const row: Row | undefined = ROWS.find((candidate) => candidate.n === operationId);
    if (row === undefined) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    return this.call(row.m, row.n, row.p, input, fields(row), options as SdkCallOptions | undefined);
  }
}

/** Endpoint methods are installed at construction time from the table. */
export interface WellArchitectedClient extends WellArchitectedApi {}

/** Creates a client with the given configuration. */
export function createClient(config: WellArchitectedClientConfig = {}): WellArchitectedClient {
  return new WellArchitectedClient(config);
}
