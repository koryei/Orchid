/**
 * Zero-dependency TypeScript SDK for the Azure Compute Management API
 * (`apisguru-apis-azure.com-compute-2018-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINT_BY_ID, SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";
import {
  ApiError,
  RETRYABLE_STATUS,
  assertHeaderValue,
  attemptSignal,
  fillPath,
  parseBody,
  retryDelay,
  sleep,
  type ClientOptions,
  type FetchLike,
  type Json,
  type OperationInput,
  type QueryValue,
  type RequestOptions,
} from "./http";
import type { OperationId } from "./operations";

export { SDK_ENDPOINTS, ENDPOINT_BY_ID, type EndpointSpec } from "./endpoints";
export {
  ApiError,
  type ClientOptions,
  type FetchLike,
  type Json,
  type OperationInput,
  type QueryValue,
  type RequestOptions,
} from "./http";
export type { OperationId } from "./operations";

/**
 * Typed client for the Azure Compute Management API.
 *
 * @example
 * const client = new ComputeClient();
 * const sets = await client.call("AvailabilitySets_List", {
 *   path: { subscriptionId: "sub", resourceGroupName: "rg" },
 *   query: { "api-version": "2018-04-01" },
 * });
 */
export class ComputeClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    for (const value of Object.values(this.headers)) {
      assertHeaderValue(value);
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    params: Record<string, string | number> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(base + fillPath(pathTemplate, params).replace(/^\/?/, "/"));
    if (!/^https?:$/.test(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute a raw operation by HTTP method and path template. */
  async request(
    method: string,
    pathTemplate: string,
    input: OperationInput = {},
    options: RequestOptions = {}
  ): Promise<Json> {
    const url = this.buildUrl(pathTemplate, input.path, input.query);
    const entries = Object.entries(this.headers);

    for (let attempt = 0; ; attempt += 1) {
      // A fresh timeout signal per attempt, so retries are not killed by an
      // already-fired timer from the previous attempt.
      const signal = attemptSignal(this.timeoutMs, options.signal);
      const headers = new Headers(entries);
      headers.set("Accept", "application/json");
      const init: RequestInit = { method, headers, signal };
      if (input.body !== undefined) {
        headers.set("Content-Type", "application/json");
        init.body = JSON.stringify(input.body);
      }
      let response: Response | null = null;
      try {
        response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as Json;
        }
        if (!RETRYABLE_STATUS.has(response.status) || attempt >= this.maxRetries) {
          throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
        }
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
      }
      await sleep(retryDelay(response, attempt, this.baseDelayMs));
    }
  }

  /** Execute an operation by its OpenAPI `operationId`. */
  async call(operationId: OperationId, input: OperationInput = {}, options: RequestOptions = {}): Promise<Json> {
    const endpoint = ENDPOINT_BY_ID.get(operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.request(endpoint.method, endpoint.path, input, options);
  }
}

/** Per-operation typed methods, each bound to one OpenAPI operation. */
export type ComputeApi = {
  readonly [K in OperationId]: (input?: OperationInput, options?: RequestOptions) => Promise<Json>;
};

/** Build one typed method per OpenAPI operation over a client. */
export function createComputeApi(client: ComputeClient = new ComputeClient()): ComputeApi {
  const api: Record<string, (input?: OperationInput, options?: RequestOptions) => Promise<Json>> = {};
  for (const { method, path, operationId } of SDK_ENDPOINTS) {
    api[operationId] = (input, options) => client.request(method, path, input, options);
  }
  return api as ComputeApi;
}

/** Convenience factory mirroring `new ComputeClient(options)`. */
export function createClient(options: ClientOptions = {}): ComputeClient {
  return new ComputeClient(options);
}

/** Operations grouped by HTTP method (useful for routing and docs). */
export function endpointsByMethod(method: string): readonly EndpointSpec[] {
  return SDK_ENDPOINTS.filter((endpoint) => endpoint.method === method.toUpperCase());
}
