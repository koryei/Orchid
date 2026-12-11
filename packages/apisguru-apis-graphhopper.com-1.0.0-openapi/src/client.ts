/**
 * Zero-dependency TypeScript SDK for the GraphHopper Directions API
 * (`apisguru-apis-graphhopper.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described once in the `ENDPOINTS` table and dispatched
 * through the single generic `request` function below.
 */
import { ENDPOINTS, type EndpointRow, type HttpMethod } from "./endpoints";

export { ENDPOINTS, pathParamNames } from "./endpoints";
export type { EndpointRow, HttpMethod } from "./endpoints";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS.map((row) => ({
  method: row.method,
  path: row.path,
  operationId: row.operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string parameters, where repeated names become arrays. */
export type QueryParams = Record<string, QueryValue | readonly QueryValue[]>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter (the spec's `api_key` scheme). */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Arguments of one {@link OrchidClient.call} invocation. */
export interface CallArgs extends RequestOptions {
  /** Query parameters; array values are repeated (OpenAPI `explode` style). */
  query?: QueryParams;
  /** Values for `{placeholders}` in the path template. */
  pathParams?: Record<string, string | number>;
  /** JSON request body for operations that accept one. */
  body?: unknown;
  /** Content type override, e.g. `application/gpx+xml` for `POST /match`. */
  contentType?: string;
}

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Response envelope for raw (non-JSON) payloads such as GPX. */
export interface RawResponse {
  readonly status: number;
  readonly contentType: string;
  readonly text: string;
}

const DEFAULT_BASE_URL = "https://graphhopper.com/api/1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parse JSON when possible, otherwise return the raw text. */
function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Replace `{name}` placeholders and reject missing values. */
export function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null || String(value).length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the GraphHopper Directions API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.GRAPHHOPPER_KEY });
 * const info = await client.call("GET", "/route/info");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    this.appendQuery(url, query);
    return url;
  }

  private appendQuery(url: URL, query?: QueryParams): void {
    for (const [key, value] of Object.entries(query ?? {})) {
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item !== undefined && item !== null && item !== "") {
            url.searchParams.append(key, String(item));
          }
        }
      } else if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    if (this.apiKey !== undefined && !url.searchParams.has("key")) {
      url.searchParams.set("key", this.apiKey);
    }
  }

  /** Look up the table row for a `(method, path)` pair. */
  endpoint(method: HttpMethod, path: string): EndpointRow {
    const row = ENDPOINTS.find((entry) => entry.method === method && entry.path === path);
    if (!row) {
      throw new Error(`Unknown endpoint: ${method} ${path}`);
    }
    return row;
  }

  /** Invoke one operation by its `(method, path)` pair. */
  async call(method: HttpMethod, path: string, args: CallArgs = {}): Promise<unknown> {
    this.endpoint(method, path);
    const url = this.buildUrl(fillPath(path, args.pathParams ?? {}), args.query);
    const raw = await this.requestRaw(method, path, url, args);
    return parseBody(raw.text);
  }

  /** Invoke one operation by its `operationId`. */
  async callOperation(operationId: string, args: CallArgs = {}): Promise<unknown> {
    const row = ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!row) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.call(row.method, row.path, args);
  }

  /** Like {@link call} but returns the unparsed response text. */
  async callRaw(method: HttpMethod, path: string, args: CallArgs = {}): Promise<RawResponse> {
    this.endpoint(method, path);
    const url = this.buildUrl(fillPath(path, args.pathParams ?? {}), args.query);
    return this.requestRaw(method, path, url, args);
  }

  private async requestRaw(
    method: HttpMethod,
    path: string,
    url: URL,
    args: CallArgs
  ): Promise<RawResponse> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      args.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (args.body !== undefined) {
          headers.set("Content-Type", args.contentType ?? "application/json");
          init.body = typeof args.body === "string" ? args.body : JSON.stringify(args.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();

        if (response.ok) {
          return {
            status: response.status,
            contentType: response.headers.get("content-type") ?? "",
            text,
          };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        args.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
