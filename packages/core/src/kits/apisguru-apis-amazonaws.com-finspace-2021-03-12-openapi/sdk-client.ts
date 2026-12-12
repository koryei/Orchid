/**
 * Zero-dependency TypeScript SDK client for the Amazon FinSpace API (2021-03-12).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is one short row of the endpoint table,
 * dispatched through the transport of `./transport`, which resolves the OpenAPI
 * path template, query parameters and optional JSON body.
 */
import {
  FinSpaceTransport,
  type EndpointSpec,
  type FinSpaceClientConfig,
  type RequestOptions,
} from "./transport";
import type { JsonLimits } from "./security";
import { endpointSpecs, methodName, parseRows } from "./catalog";
import { ENDPOINT_ROWS } from "./endpoint-rows";
import type { FinSpaceOperations } from "./operations";

export * from "./types";
export {
  DEFAULT_BASE_URL,
  DEFAULT_JSON_LIMITS,
  DEFAULT_REGION,
  FinSpaceApiError,
} from "./transport";
export type { EndpointSpec, FinSpaceClientConfig, JsonLimits, RequestOptions };

/** Free-form operation input: path parameters, query parameters or JSON body fields. */
type OperationInput = object;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = endpointSpecs(parseRows(ENDPOINT_ROWS));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the Amazon FinSpace API.
 *
 * Transport concerns live in one place, and every operation method is a typed
 * one-liner over {@link FinSpaceTransport.call}, dispatched from
 * `SDK_ENDPOINTS`.
 */
export class FinSpaceClient extends FinSpaceTransport {
  static {
    const proto = FinSpaceClient.prototype as unknown as Record<string, unknown>;
    for (const endpoint of SDK_ENDPOINTS) {
      proto[methodName(endpoint.operationId)] = function dispatch(
        this: FinSpaceClient,
        input?: OperationInput,
        options?: RequestOptions
      ): Promise<unknown> {
        return this.call(endpoint.operationId, input ?? {}, options);
      };
    }
  }

  constructor(config: FinSpaceClientConfig = {}) {
    super(config, SDK_ENDPOINTS);
  }
}

/**
 * The client exposes the full typed operation surface: the interface merges
 * with the class declaration so callers get one method per endpoint while the
 * implementations stay generated.
 */
export interface FinSpaceClient extends FinSpaceOperations {}

/** Creates a client with the given configuration. */
export function createClient(config: FinSpaceClientConfig = {}): FinSpaceClient {
  return new FinSpaceClient(config);
}
