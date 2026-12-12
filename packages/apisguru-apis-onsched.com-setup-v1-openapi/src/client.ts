/**
 * Zero-dependency TypeScript SDK for the OnSched Setup API.
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`).
 * Every operation is described once in the endpoint table; the named helpers
 * and `SDK_ENDPOINTS` are derived from it, which keeps the bundle tiny. The
 * request engine, retry loop and hardening helpers live in `@factory/core`.
 */

import {
  ApiError,
  BASE_URL,
  buildUrl,
  installNamedMethods,
  requestOperation,
  type TransportConfig,
} from "@factory/core/kits/apisguru-apis-onsched.com-setup-v1-openapi/client-kit";
import { SDK_ENDPOINTS, pathParams } from "./endpoints";
import type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  JsonObject,
  OperationParams,
  PathValue,
  QueryValue,
  RequestBody,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-onsched.com-setup-v1-openapi/types";

export { ApiError, SDK_ENDPOINTS, pathParams };
export type {
  ClientOptions,
  EndpointSpec,
  FetchLike,
  JsonObject,
  OperationParams,
  PathValue,
  QueryValue,
  RequestBody,
  RequestOptions,
};

/** Typed client for the OnSched Setup API. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly config: TransportConfig;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.config = {
      baseUrl: this.baseUrl,
      token: options.accessToken,
      headers: options.headers ?? {},
      timeout: options.timeoutMs ?? 15_000,
      retries: options.maxRetries ?? 2,
      baseDelay: options.baseDelayMs ?? 50,
      fetchFn: options.fetch ?? globalThis.fetch,
    };
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    return buildUrl(this.baseUrl, path, query);
  }

  /** Execute any operation in {@link SDK_ENDPOINTS}. */
  call<T = unknown>(
    method: string,
    pathTemplate: string,
    params: OperationParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    return requestOperation<T>(this.config, method, pathTemplate, params, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Named helpers installed on the prototype from the endpoint table. */
export interface OrchidClient {
  listAppointments(query?: Record<string, QueryValue>, options?: RequestOptions): Promise<JsonObject>;
  getCompany(options?: RequestOptions): Promise<JsonObject>;
  getCustomer(id: PathValue): Promise<JsonObject>;
  deleteBusinessUser(id: PathValue): Promise<unknown>;
  getEmailTemplate(templateName: PathValue): Promise<JsonObject>;
  listLocations(query?: Record<string, QueryValue>, options?: RequestOptions): Promise<JsonObject>;
  createLocation(
    body: RequestBody,
    query?: Record<string, QueryValue>,
    options?: RequestOptions
  ): Promise<JsonObject>;
  getLocation(id: PathValue, options?: RequestOptions): Promise<JsonObject>;
  updateLocation(
    id: PathValue,
    body: RequestBody,
    query?: Record<string, QueryValue>,
    options?: RequestOptions
  ): Promise<JsonObject>;
  getResource(id: PathValue, query?: Record<string, QueryValue>): Promise<JsonObject>;
  getService(id: PathValue): Promise<JsonObject>;
}

installNamedMethods(OrchidClient.prototype, SDK_ENDPOINTS);
