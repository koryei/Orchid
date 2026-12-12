/**
 * Zero-dependency TypeScript SDK for AWS Directory Service (2015-04-16).
 *
 * The transport, the endpoint table and the method installation live in
 * `@factory/core`; this module keeps only the service identity, the typed
 * surface and the error type of the package.
 */
import {
  AwsJsonApiError,
  AwsJsonTargetClient,
  installEndpointMethods,
  type Callable,
  type JsonObject,
  type RequestOptions,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/client";
import {
  BARE_OPERATIONS,
  OPERATION_IDS,
  ROUTES,
  SERVICE_TARGET_PREFIX,
  SDK_ENDPOINTS,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/endpoints";
import type { OperationTypes } from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/api-types";

export { OPERATION_IDS, ROUTES, SDK_ENDPOINTS, SERVICE_TARGET_PREFIX };
export type {
  Callable,
  EndpointSpec,
  JsonObject,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/client";
export type { OperationId } from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/operation-id";
export type { Route } from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/endpoints";

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://ds.${DEFAULT_REGION}.amazonaws.com`;

/** Configuration for DsClient. */
export interface DsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class DsApiError extends AwsJsonApiError {
  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message, status, body, code);
    this.name = "DsApiError";
  }
}

/**
 * Client for AWS Directory Service.
 *
 * One method per operation is installed from the shared endpoint table, so the
 * class only carries configuration; the typed surface is merged in by
 * {@link EndpointMethods}.
 */
export class DsClient extends AwsJsonTargetClient {
  constructor(config: DsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    super({
      baseUrl: config.baseUrl ?? `https://ds.${region}.amazonaws.com`,
      serviceTargetPrefix: SERVICE_TARGET_PREFIX,
      headers: config.headers,
      fetch: config.fetch,
      timeoutMs: config.timeoutMs,
      maxRetries: config.maxRetries,
      signal: config.signal,
    });
  }

  /** Creates the package error type for a non-2xx response. */
  protected override makeError(message: string, status: number, body: unknown, code?: string): Error {
    return new DsApiError(message, status, body, code);
  }
}

/**
 * Typed method surface generated from {@link OperationTypes}: one method per
 * operation, named after the operation with a lower-case first letter.
 * The methods exist at runtime on the prototype; this type makes them visible
 * to TypeScript without 67 hand-written declarations.
 */
export type EndpointMethods = {
  [K in keyof OperationTypes as Uncapitalize<K & string>]: (
    body?: OperationTypes[K][0],
    options?: RequestOptions
  ) => Promise<OperationTypes[K][1]>;
};

export interface DsClient extends EndpointMethods {}

installEndpointMethods(
  DsClient.prototype as unknown as Record<string, unknown>,
  OPERATION_IDS,
  BARE_OPERATIONS
);

/** Creates a client with the given configuration. */
export function createClient(config: DsClientConfig = {}): DsClient & Record<string, Callable> {
  return new DsClient(config) as DsClient & Record<string, Callable>;
}

/**
 * `GetDirectoryLimits` carries no body, so its first argument is request
 * options rather than a payload.
 */
const proto = DsClient.prototype as unknown as Record<string, unknown>;
proto.getDirectoryLimits = function (
  this: DsClient,
  body?: JsonObject | RequestOptions,
  options?: RequestOptions
): Promise<JsonObject> {
  return this.call("GetDirectoryLimits", undefined, options ?? (body as RequestOptions | undefined));
};
