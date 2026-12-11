import { ENDPOINT_TABLE, fillTemplate, operationIdOf, splitPath, templateNames } from "./endpoints/index.ts";
import type { ParamValue } from "./endpoints/index.ts";

/** Declared API version path segment used by every Weatherbit route. */
export const API_VERSION = "v2.0";

/** Default public API origin. */
export const DEFAULT_BASE_URL = "https://api.weatherbit.io";

/** One entry of the exported endpoint manifest. */
export interface EndpointManifestEntry {
  method: string;
  path: string;
  operationId: string;
}

/** Options accepted by the client constructor. */
export interface ClientOptions {
  /** Registered API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Override the origin, e.g. `http://localhost:1234` in tests. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Injected fetch implementation (defaults to the global fetch). */
  fetch?: typeof fetch;
}

/** Parameters accepted by {@link WeatherbitClient.request}. */
export interface RequestParams {
  pathParams?: Record<string, ParamValue>;
  query?: Record<string, ParamValue | undefined>;
  body?: unknown;
  signal?: AbortSignal;
}

/** Parsed response returned to callers. */
export interface ApiResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T;
  url: string;
}

/** Raised when the API answers with a non 2xx status. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly url: string;

  constructor(status: number, body: unknown, url: string) {
    super(`Weatherbit request failed with status ${status} for ${url}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.url = url;
  }
}

function decodeBody(text: string, contentType: string): unknown {
  if (!text) return undefined;
  if (contentType.includes("json") || text.startsWith("{") || text.startsWith("[")) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
}

/**
 * Zero-dependency Weatherbit SDK built on the Web Standards
 * `fetch`, `URL`, `Headers` and `AbortController` only.
 */
export class WeatherbitClient {
  private readonly apiKey?: string;
  private readonly baseUrl: string;
  private readonly headers: Record<string, string>;
  private readonly fetchImpl: typeof fetch;

  constructor(options: ClientOptions = {}) {
    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.headers = { ...options.headers };
    this.fetchImpl = options.fetch ?? globalThis.fetch;
  }

  /** Build the fully qualified URL for an operation without sending it. */
  buildUrl(pathTemplate: string, params: RequestParams = {}): string {
    const { path, query } = splitPath(pathTemplate);
    const pathParams = params.pathParams ?? {};
    const url = new URL(`${this.baseUrl}/${API_VERSION}${fillTemplate(path, pathParams)}`);

    for (const name of templateNames(query)) {
      const value = params.query?.[name] ?? pathParams[name];
      if (value !== undefined && value !== null) url.searchParams.set(name, String(value));
    }
    for (const [name, value] of Object.entries(params.query ?? {})) {
      if (value !== undefined && value !== null) url.searchParams.set(name, String(value));
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    return url.toString();
  }

  /** Send one table-driven operation and return the parsed response. */
  async request<T = unknown>(method: string, pathTemplate: string, params: RequestParams = {}): Promise<ApiResponse<T>> {
    const url = this.buildUrl(pathTemplate, params);
    const headers = new Headers(this.headers);
    let payload: string | undefined;

    if (params.body !== undefined) {
      headers.set("content-type", "application/json");
      payload = JSON.stringify(params.body);
    }

    const init: RequestInit = { method: method.toUpperCase(), headers };
    if (payload !== undefined) init.body = payload;
    if (params.signal) init.signal = params.signal;

    const response = await this.fetchImpl(url, init);
    const text = await response.text();
    const data = decodeBody(text, response.headers.get("content-type") ?? "") as T;

    if (!response.ok) {
      throw new ApiError(response.status, data, url);
    }

    return {
      status: response.status,
      ok: response.ok,
      headers: response.headers,
      data,
      url,
    };
  }

  /** Invoke an operation by its `operationId` from the endpoint table. */
  async call<T = unknown>(operationId: string, params: RequestParams = {}): Promise<ApiResponse<T>> {
    const row = ENDPOINT_TABLE.find(([method, path]) => operationIdOf(method, path) === operationId);
    if (!row) throw new Error(`Unknown Weatherbit operation: ${operationId}`);
    return this.request<T>(row[0], row[1], params);
  }

  /** Every supported operation as a callable name. */
  operations(): string[] {
    return ENDPOINT_TABLE.map(([method, path]) => operationIdOf(method, path));
  }
}

/** Manifest of 100% of the OpenAPI operations covered by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointManifestEntry[] = ENDPOINT_TABLE.map(([method, path]) => ({
  method,
  path,
  operationId: operationIdOf(method, path),
}));

/** Create a client with the given options. */
export function createClient(options: ClientOptions = {}): WeatherbitClient {
  return new WeatherbitClient(options);
}
