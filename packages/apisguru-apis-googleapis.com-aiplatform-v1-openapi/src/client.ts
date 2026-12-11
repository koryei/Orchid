/** One OpenAPI operation of the Vertex AI API. */
export interface EndpointRow {
  /** HTTP method, upper case. */
  readonly method: string;
  /** Templated path, e.g. `/v1/{parent}/models`. */
  readonly path: string;
  /** OpenAPI operation id. */
  readonly operationId: string;
}

/** JSON object shape used for request and response bodies. */
export type JsonObject = Record<string, unknown>;

/** Scalar values accepted as query parameters. */
export type QueryValue = string | number | boolean | ReadonlyArray<string | number | boolean>;

/** Values accepted as path parameters. */
export type PathValue = string | number;

/** Per-call options accepted by the generic request function. */
export interface CallOptions {
  readonly path?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue | undefined>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
}

/** Client configuration. */
export interface ClientOptions {
  readonly baseUrl?: string;
  readonly accessToken?: string;
  readonly apiKey?: string;
  readonly fetch?: typeof fetch;
  readonly headers?: Record<string, string>;
}

/** Error raised for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly payload: unknown;
  constructor(status: number, message: string, payload: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
  }
}

const DEFAULT_BASE_URL = "https://aiplatform.googleapis.com";

/**
 * Replace `{name}` segments of a templated path with encoded values. Slashes
 * are preserved because most parameters are hierarchical resource names such
 * as `projects/p/locations/l/models/m`.
 */
export function fillPath(template: string, values: Record<string, PathValue> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (match, key: string) => {
    const value = values?.[key];
    if (value === undefined) return match;
    return encodeURIComponent(String(value)).replace(/%2F/gi, "/");
  });
}

/** Collect the `{name}` placeholders of a templated path. */
export function pathParams(template: string): string[] {
  const out: string[] = [];
  for (const m of template.matchAll(/\{([^}]+)\}/g)) {
    const key = m[1];
    if (key !== undefined && !out.includes(key)) out.push(key);
  }
  return out;
}

function appendQuery(url: URL, query: Record<string, QueryValue | undefined> | undefined): void {
  if (!query) return;
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, String(item));
    } else {
      url.searchParams.append(key, String(value));
    }
  }
}

/**
 * Zero-dependency client for the Vertex AI API built on the Web Standards
 * `fetch`, `URL`, `Headers` and `AbortController`.
 */
export class AiplatformClient {
  readonly baseUrl: string;
  private readonly options: ClientOptions;

  constructor(options: ClientOptions = {}) {
    this.options = options;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  /** Build the absolute URL for an operation without sending a request. */
  buildUrl(path: string, options: CallOptions = {}): URL {
    const url = new URL(this.baseUrl + fillPath(path, options.path));
    appendQuery(url, options.query);
    return url;
  }

  /** Build the headers for an operation. */
  buildHeaders(options: CallOptions = {}): Headers {
    const headers = new Headers(this.options.headers);
    for (const [key, value] of Object.entries(options.headers ?? {})) headers.set(key, value);
    if (this.options.accessToken && !headers.has("authorization")) {
      headers.set("authorization", `Bearer ${this.options.accessToken}`);
    }
    if (this.options.apiKey && !headers.has("x-goog-api-key")) {
      headers.set("x-goog-api-key", this.options.apiKey);
    }
    if (!headers.has("accept")) headers.set("accept", "application/json");
    return headers;
  }

  /** Perform one HTTP request and parse the JSON response. */
  async request<T = JsonObject>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const doFetch = this.options.fetch ?? fetch;
    const url = this.buildUrl(path, options);
    const headers = this.buildHeaders(options);
    const init: RequestInit = { method, headers };
    if (options.body !== undefined) {
      headers.set("content-type", "application/json");
      init.body = JSON.stringify(options.body);
    }
    if (options.signal) init.signal = options.signal;
    const response = await doFetch(url.toString(), init);
    const text = await response.text();
    let payload: unknown = undefined;
    if (text.length > 0) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = text;
      }
    }
    if (!response.ok) {
      const message = typeof payload === "string" ? payload : text || response.statusText;
      throw new ApiError(response.status, message || `HTTP ${response.status}`, payload);
    }
    return payload as T;
  }

  /** Invoke an operation by its operation id using the endpoint table. */
  async call<T = JsonObject>(operationId: string, options: CallOptions = {}): Promise<T> {
    const row = ENDPOINT_BY_ID.get(operationId);
    if (!row) throw new Error(`Unknown operation id: ${operationId}`);
    return this.request<T>(row.method, row.path, options);
  }
}

export { ENDPOINT_BY_ID, ENDPOINT_ROWS, SDK_ENDPOINTS } from "./endpoints";
import { ENDPOINT_BY_ID } from "./endpoints";
