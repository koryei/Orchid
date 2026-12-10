/**
 * Zero-dependency TypeScript SDK for the GitHub v3 REST API
 * (`apisguru-apis-github.com-ghes-3.5-1.1.4-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ROUTES } from "./routes";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  /** Upper-case HTTP method. */
  readonly method: string;
  /** OpenAPI path template, including `{parameter}` placeholders. */
  readonly path: string;
  /** Stable, unique identifier for the operation. */
  readonly operationId: string;
}

/** Derive a stable operation id from a method and path template. */
function slugFor(method: string, path: string): string {
  const cleaned = path
    .replace(/[{}]/g, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned.length > 0 ? `${method.toLowerCase()}_${cleaned}` : `${method.toLowerCase()}_root`;
}

/**
 * 100% of the operations defined in the OpenAPI document, derived from the
 * compact route table so the bundle stays small.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.flatMap((route) => {
  const split = route.indexOf(" ");
  const methods = route.slice(0, split).split(",");
  const path = route.slice(split + 1);
  return methods.map((method) => ({ method, path, operationId: slugFor(method, path) }));
});

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly string[]
  | readonly number[]
  | readonly (string | number)[];

/** Query-string parameters keyed by parameter name. */
export type QueryParams = Record<string, QueryValue>;

/** Path parameters substituted into `{placeholders}`. */
export type PathParams = Record<string, string | number>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.github.com`. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  /** Values for the `{placeholders}` of the path template. */
  params?: PathParams;
  /** Query-string parameters. */
  query?: QueryParams;
  /** Request payload; objects are JSON encoded. */
  body?: unknown;
  /** Extra headers for this call only. */
  headers?: Record<string, string>;
  /** Media type used when a body is present (default `application/json`). */
  contentType?: string;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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

const DEFAULT_BASE_URL = "https://api.github.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2_000;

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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function appendQuery(url: URL, key: string, value: QueryValue): void {
  if (value === undefined || value === null || value === "") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      url.searchParams.append(key, String(item));
    }
    return;
  }
  url.searchParams.set(key, String(value));
}

/**
 * Typed client for the GitHub v3 REST API.
 *
 * @example
 * const client = new OrchidClient();
 * const user = await client.request<{ login: string }>("GET", "/users/{username}", {
 *   params: { username: "octocat" },
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, params: PathParams = {}, query: QueryParams = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = path.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    if (filled.includes("{") || filled.includes("}")) {
      throw new Error(`Unresolved path parameters in ${path}`);
    }
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const baseUrl = new URL(base);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const basePath = baseUrl.pathname.endsWith("/") ? baseUrl.pathname : `${baseUrl.pathname}/`;
    if (!`${url.pathname}/`.startsWith(basePath)) {
      throw new Error("Path traversal blocked");
    }
    for (const [key, value] of Object.entries(query)) {
      appendQuery(url, key, value);
    }
    return url;
  }

  /** Execute one OpenAPI operation with retries, timeouts and typed decoding. */
  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.params, options.query);
    const upper = method.toUpperCase();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/vnd.github+json");

        let payload: string | undefined;
        if (options.body !== undefined) {
          payload = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
          if (!headers.has("Content-Type")) {
            headers.set("Content-Type", options.contentType ?? "application/json");
          }
        }

        const init: RequestInit = { method: upper, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upper} ${path}`, response.status, parsed);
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${upper} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, MAX_RETRY_DELAY_MS);
    }
    return Math.min(this.baseDelayMs * (attempt + 1), MAX_RETRY_DELAY_MS);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Look up a single endpoint descriptor by operation id. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}
