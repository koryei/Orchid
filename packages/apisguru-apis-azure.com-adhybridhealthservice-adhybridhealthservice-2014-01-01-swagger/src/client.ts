import { ENDPOINT_TABLE } from "./endpoints/index.js";
import type {
  ApiResponse,
  ClientOptions,
  EndpointSpec,
  HttpMethod,
  QueryValue,
  RequestOptions,
} from "./types.js";

export type {
  ApiResponse,
  ClientOptions,
  EndpointSpec,
  HttpMethod,
  QueryValue,
  RequestOptions,
} from "./types.js";

/** The public base URL of the ADHybridHealthService resource-manager API. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** API version used when the caller does not pass one. */
export const DEFAULT_API_VERSION = "2014-01-01";

/** The API version query parameter name expected by the service. */
export const API_VERSION_PARAM = "api-version";

/** Every (method, path, operationId) triple exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = ENDPOINT_TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Builds the URL for one operation, substituting path parameters and appending the query string. */
export function buildUrl(
  baseUrl: string,
  path: string,
  options: RequestOptions = {},
  apiVersion: string = DEFAULT_API_VERSION
): string {
  const pathParams = options.pathParams ?? {};
  const rendered = path.replace(/\{([^}]+)\}/g, (_whole, name: string) => {
    const value = pathParams[name];
    if (value === undefined) {
      throw new Error(`missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const url = new URL(`${base}${rendered.startsWith("/") ? rendered : `/${rendered}`}`);
  url.searchParams.set(API_VERSION_PARAM, apiVersion);
  const query = options.query ?? {};
  for (const key of Object.keys(query)) {
    const value = query[key];
    if (value === undefined) continue;
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

/** Resolves an operation by its operationId from the static endpoint table. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}

async function parseBody(response: Response): Promise<unknown> {
  if (response.status === 204 || response.status === 205) return undefined;
  const text = await response.text();
  if (text.length === 0) return undefined;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("json") || text.startsWith("{") || text.startsWith("[")) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  return text;
}

/**
 * Zero-dependency client for ADHybridHealthService built on fetch, URL, Headers
 * and AbortController only.
 */
export class AdHybridHealthServiceClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly defaultHeaders: Record<string, string>;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.defaultHeaders = options.headers ?? {};
  }

  /** One generic request function that every operation is routed through. */
  async request<T = unknown>(
    method: HttpMethod,
    path: string,
    options: RequestOptions = {}
  ): Promise<ApiResponse<T>> {
    const url = buildUrl(this.baseUrl, path, options, this.apiVersion);
    const headers = new Headers(this.defaultHeaders);
    if (this.token !== undefined && !headers.has("authorization")) {
      headers.set("authorization", `Bearer ${this.token}`);
    }
    if (!headers.has("accept")) headers.set("accept", "application/json");
    let body: string | undefined;
    if (options.body !== undefined) {
      headers.set("content-type", "application/json");
      body = JSON.stringify(options.body);
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, value);
    }
    const init: RequestInit = { method, headers };
    if (body !== undefined) init.body = body;
    if (options.signal !== undefined) init.signal = options.signal;
    const response = await fetch(url, init);
    const data = (await parseBody(response)) as T;
    return { status: response.status, ok: response.ok, data, headers: response.headers };
  }

  /** Invokes an operation by operationId with a single options bag. */
  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const endpoint = findEndpoint(operationId);
    if (endpoint === undefined) {
      throw new Error(`unknown operationId: ${operationId}`);
    }
    return this.request<T>(endpoint.method, endpoint.path, options);
  }
}

/** Creates a client instance. */
export function createClient(options: ClientOptions = {}): AdHybridHealthServiceClient {
  return new AdHybridHealthServiceClient(options);
}

/** Typed operation map generated from the endpoint table. */
export type OperationHandlers = {
  [K in EndpointSpec["operationId"]]?: (options?: RequestOptions) => Promise<ApiResponse<unknown>>;
};
