import { ENDPOINT_ROWS } from "./endpoints";
import type { EndpointArgs, QueryValue, SDKEndpoint } from "./types";

export type { EndpointArgs, EndpointRow, QueryValue, SDKEndpoint } from "./types";

/** Base URL of the AdSense Management API v1.4. */
export const DEFAULT_BASE_URL = "https://www.googleapis.com/adsense/v1.4";

/** Every (METHOD, path) pair of the AdSense v1.4 specification. */
export const SDK_ENDPOINTS: SDKEndpoint[] = ENDPOINT_ROWS.map((row) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
}));

/** Configuration accepted by {@link createClient}. */
export interface ClientOptions {
  /** OAuth 2.0 access token sent as `Authorization: Bearer`. */
  accessToken?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Alternate host or mock server origin; defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** Default headers merged into every request. */
  headers?: Record<string, string>;
  /** Default abort signal merged into every request. */
  signal?: AbortSignal;
}

/** One HTTP response with its parsed payload. */
export interface ApiResponse<T> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T;
}

/** Error thrown for non 2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly data: unknown;
  readonly headers: Headers;

  constructor(status: number, data: unknown, headers: Headers) {
    super(`AdSense request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    this.headers = headers;
  }
}

/** Fill `{name}` placeholders of a path template. */
export function fillPath(template: string, params: Record<string, string | number | boolean | undefined> = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function appendQuery(url: URL, query: Record<string, QueryValue | undefined>): void {
  for (const [name, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(name, String(item));
    } else {
      url.searchParams.append(name, String(value));
    }
  }
}

/** Minimal zero-dependency client over the AdSense Management API v1.4. */
export class AdsenseClient {
  readonly baseUrl: string;
  readonly accessToken?: string;
  readonly apiKey?: string;
  readonly headers: Record<string, string>;
  readonly signal?: AbortSignal;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.signal = options.signal;
  }

  /** Build the absolute URL for one endpoint invocation. */
  url(method: string, path: string, args: EndpointArgs = {}): string {
    const url = new URL(this.baseUrl.replace(/\/+$/, "") + fillPath(path, args.params));
    appendQuery(url, args.query ?? {});
    if (this.apiKey && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
    return url.toString();
  }

  /** Execute one endpoint invocation and return the parsed response. */
  async request<T = unknown>(method: string, path: string, args: EndpointArgs = {}): Promise<ApiResponse<T>> {
    const headers: Record<string, string> = { Accept: "application/json", ...this.headers, ...(args.headers ?? {}) };
    if (this.accessToken && !headers.Authorization) {
      headers.Authorization = `Bearer ${this.accessToken}`;
    }
    const init: RequestInit = {
      method,
      headers,
      signal: args.signal ?? this.signal,
    };
    if (args.body !== undefined) {
      headers["Content-Type"] = headers["Content-Type"] ?? "application/json";
      init.body = JSON.stringify(args.body);
    }

    const response = await fetch(this.url(method, path, args), init);
    const text = await response.text();
    let data: unknown = text;
    if (text.length > 0) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    } else {
      data = null;
    }

    if (!response.ok) {
      throw new ApiError(response.status, data, response.headers);
    }
    return { status: response.status, ok: response.ok, headers: response.headers, data: data as T };
  }
}

/** Shape of the generated per-operation methods. */
export interface AdsenseApi {
  readonly client: AdsenseClient;
  readonly endpoints: SDKEndpoint[];
  call<T = unknown>(operationId: string, args?: EndpointArgs): Promise<ApiResponse<T>>;
  [methodName: string]: unknown;
}

function methodName(operationId: string): string {
  const parts = operationId.split(".").slice(1);
  return parts
    .map((part, index) => {
      const head = part.slice(0, 1).toUpperCase() + part.slice(1);
      return index === 0 ? part : head;
    })
    .join("")
    .replace(/[^A-Za-z0-9_$]/g, "_");
}

/** Create a client whose methods are generated from the endpoint table. */
export function createClient(options: ClientOptions = {}): AdsenseApi {
  const client = new AdsenseClient(options);
  const byOperation = new Map<string, SDKEndpoint>();
  const api: Record<string, unknown> = {
    client,
    endpoints: SDK_ENDPOINTS,
    call: <T = unknown>(operationId: string, args: EndpointArgs = {}) => {
      const endpoint = byOperation.get(operationId);
      if (!endpoint) {
        return Promise.reject(new Error(`Unknown operation: ${operationId}`)) as Promise<ApiResponse<T>>;
      }
      return client.request<T>(endpoint.method, endpoint.path, args);
    },
  };

  const used = new Set<string>(Object.keys(api));
  for (const endpoint of SDK_ENDPOINTS) {
    byOperation.set(endpoint.operationId, endpoint);
    let name = methodName(endpoint.operationId);
    let suffix = 2;
    while (used.has(name)) {
      name = `${methodName(endpoint.operationId)}_${suffix}`;
      suffix += 1;
    }
    used.add(name);
    api[name] = <T = unknown>(args: EndpointArgs = {}) =>
      client.request<T>(endpoint.method, endpoint.path, args);
  }

  return api as AdsenseApi;
}
