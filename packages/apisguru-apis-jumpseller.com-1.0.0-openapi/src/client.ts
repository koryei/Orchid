/**
 * Zero-dependency TypeScript SDK for the Jumpseller API
 * (`apisguru-apis-jumpseller.com-1.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { ENDPOINT_ROWS, SDK_ENDPOINTS, operationIdFor, pathParams, type EndpointSpec } from "./endpoints/index";

export { SDK_ENDPOINTS, ENDPOINT_ROWS, operationIdFor, pathParams };
export type { EndpointSpec };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Constructor options for {@link JumpsellerClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Store login sent as the `login` query parameter. */
  login?: string;
  /** API auth token sent as the `authtoken` query parameter. */
  authtoken?: string;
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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Options for the generic {@link JumpsellerClient.call} entry point. */
export interface CallOptions extends RequestOptions {
  /** Values for the `{name}` segments of the path template. */
  pathParams?: Record<string, string | number>;
  /** Extra query-string parameters. */
  query?: Record<string, QueryValue>;
  /** JSON request body (serialized with `JSON.stringify`). */
  body?: unknown;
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

const DEFAULT_BASE_URL = "https://api.jumpseller.com/v1";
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

function fillPath(template: string, values: Record<string, string | number>): string {
  const filled = template.replace(/\{([^{}]+)\}/g, (_match: string, name: string) => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
  if (filled.includes("{") || filled.includes("}")) {
    throw new Error(`Unresolved path template: ${template}`);
  }
  return filled;
}

/**
 * Typed client for the Jumpseller API.
 *
 * @example
 * const client = new JumpsellerClient({ login, authtoken });
 * const products = await client.call("GET", "/products.json", { query: { page: 1 } });
 */
export class JumpsellerClient {
  readonly baseUrl: string;
  private readonly login: string | undefined;
  private readonly authtoken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.login = options.login;
    this.authtoken = options.authtoken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const params: Record<string, QueryValue> = { login: this.login, authtoken: this.authtoken, ...(query ?? {}) };
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation of the endpoint table. */
  async call<T = unknown>(method: string, path: string, options: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(fillPath(path, options.pathParams ?? {}), options.query);
    return this.request<T>(method.toUpperCase(), path, url, options);
  }

  /** Execute every operation of the endpoint table by its deterministic operation id. */
  async callOperation<T = unknown>(
    operationId: string,
    options: CallOptions = {}
  ): Promise<T> {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.call<T>(endpoint.method, endpoint.path, options);
  }

  private async request<T>(method: string, path: string, url: URL, options: CallOptions): Promise<T> {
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
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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

/** Convenience factory mirroring `new JumpsellerClient(options)`. */
export function createClient(options: ClientOptions = {}): JumpsellerClient {
  return new JumpsellerClient(options);
}
