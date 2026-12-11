/**
 * Zero-dependency TypeScript SDK for the Bitbucket Cloud REST API 2.0.
 *
 * Every `(METHOD, path)` pair of the OpenAPI document lives in the
 * table-driven manifest ({@link SDK_ENDPOINTS}) and is callable through
 * {@link OrchidClient.request} / {@link OrchidClient.call}. The HTTP, retry and
 * abort plumbing lives in `@factory/core`.
 */
import { HttpClient, defineEndpoints, indexEndpoints } from "@factory/core/http";
import type { EndpointSpec, HttpClientOptions, PathParams, QueryParams } from "@factory/core/http";
import { ROWS } from "./endpoints";

export {
  ApiError,
  buildQueryString,
  expandPath,
  type ApiResponse,
  type FetchLike,
  type PathParams,
  type QueryParams,
  type QueryValue,
  type RequestOptions,
} from "@factory/core/http";

const DEFAULT_BASE_URL = "https://api.bitbucket.org/2.0";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = defineEndpoints(ROWS);

const ENDPOINTS_BY_OPERATION_ID = indexEndpoints(SDK_ENDPOINTS);

/** Look up an endpoint by its `operationId`, or `undefined` when unknown. */
export function getEndpoint(operationId: string): EndpointSpec | undefined {
  return ENDPOINTS_BY_OPERATION_ID.get(operationId);
}

/** Constructor options for {@link OrchidClient}. */
export type ClientOptions = Omit<HttpClientOptions, "baseUrl"> & { baseUrl?: string };

/** Per-call options accepted by {@link OrchidClient.call}. */
export interface CallOptions {
  path?: PathParams;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  parse?: (response: Response, text: string) => unknown;
}

/**
 * Client for the Bitbucket Cloud REST API 2.0.
 *
 * Operations are reachable through the generic {@link OrchidClient.request}
 * (path template plus params) or {@link OrchidClient.call} using an
 * `operationId` from {@link SDK_ENDPOINTS}.
 */
export class OrchidClient extends HttpClient {
  constructor(options: ClientOptions = {}) {
    super({ ...options, baseUrl: options.baseUrl ?? DEFAULT_BASE_URL });
  }

  /** Execute an operation by `operationId` (see {@link SDK_ENDPOINTS}). */
  async call<T = unknown>(operationId: string, options: CallOptions = {}): Promise<T> {
    const endpoint = getEndpoint(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

export type { EndpointSpec };
