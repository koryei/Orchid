/**
 * Zero-dependency TypeScript SDK for the WebScraping.AI API
 * (`apisguru-apis-webscraping.ai-3.0.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/account", operationId: "account" },
  { method: "GET", path: "/html", operationId: "getHTML" },
  { method: "GET", path: "/selected", operationId: "getSelected" },
  { method: "GET", path: "/selected-multiple", operationId: "getSelectedMultiple" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Proxy region accepted by the `country` parameter. */
export type Country = "us" | "gb" | "de" | "it" | "fr" | "ca" | "es" | "ru" | "jp" | "kr";

/** Device emulation accepted by the `device` parameter. */
export type Device = "desktop" | "mobile" | "tablet";

/** Proxy type accepted by the `proxy` parameter. */
export type ProxyType = "datacenter" | "residential";

/** Account quota information returned by `GET /account`. */
export interface Account {
  readonly remaining_api_calls?: number;
  readonly remaining_concurrency?: number;
  readonly resets_at?: number;
}

/** Generic error payload returned by the API. */
export interface ApiErrorBody {
  readonly message?: string;
}

/** Target page error payload returned for 502/503 responses. */
export interface PageError {
  readonly status_code?: number;
  readonly status_message?: string;
}

/** Parameters shared by every scraping operation. */
export interface ScrapeParams {
  /** URL of the target page (required by the API). */
  url: string;
  /** HTTP headers to pass to the target page. */
  headers?: Record<string, string>;
  /** Maximum processing time in ms (default 10000, max 30000). */
  timeout?: number;
  /** Execute on-page JavaScript using a headless browser (default true). */
  js?: boolean;
  /** Maximum JavaScript rendering time in ms (default 2000, max 20000). */
  jsTimeout?: number;
  /** Type of proxy (datacenter by default). */
  proxy?: ProxyType;
  /** Country of the proxy to use (us by default). */
  country?: Country;
  /** Type of device emulation. */
  device?: Device;
  /** Return error on 404 HTTP status on the target page. */
  errorOn404?: boolean;
  /** Return error on redirect on the target page. */
  errorOnRedirect?: boolean;
  /** Per-call API key overriding the client key. */
  apiKey?: string;
}

/** Parameters accepted by {@link OrchidClient.getSelected}. */
export interface SelectedParams extends ScrapeParams {
  /** CSS selector (whole page HTML when omitted). */
  selector?: string;
}

/** Parameters accepted by {@link OrchidClient.getSelectedMultiple}. */
export interface SelectedMultipleParams extends ScrapeParams {
  /** Multiple CSS selectors (whole page HTML when omitted). */
  selectors?: readonly string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `api_key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 60000). */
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

const DEFAULT_BASE_URL = "https://webscraping.ai";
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

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const looksJson =
    contentType.includes("json") || text.startsWith("{") || text.startsWith("[");
  if (!looksJson) {
    return text;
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

function encodeHeaders(headers: Record<string, string> | undefined): string | undefined {
  if (headers === undefined) {
    return undefined;
  }
  return JSON.stringify(headers);
}

function assign(target: Record<string, QueryValue>, values: Record<string, QueryValue>): void {
  for (const [key, value] of Object.entries(values)) {
    target[key] = value;
  }
}

/**
 * Typed client for the WebScraping.AI API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const html = await client.getHtml({ url: "https://example.com" });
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
    this.timeoutMs = options.timeoutMs ?? 60_000;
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /account` — information about your account calls quota. */
  async getAccount(options: RequestOptions = {}): Promise<Account> {
    return this.request<Account>("GET", "/account", { api_key: this.apiKey }, options);
  }

  /** `GET /html` — full page HTML by URL. */
  async getHtml(params: ScrapeParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/html", this.scrapeQuery(params), options);
  }

  /** `GET /selected` — HTML of a selected page area by URL and CSS selector. */
  async getSelected(params: SelectedParams, options: RequestOptions = {}): Promise<string> {
    const query = this.scrapeQuery(params);
    query["selector"] = params.selector;
    return this.request<string>("GET", "/selected", query, options);
  }

  /** `GET /selected-multiple` — HTML of multiple page areas by URL and CSS selectors. */
  async getSelectedMultiple(
    params: SelectedMultipleParams,
    options: RequestOptions = {}
  ): Promise<string[]> {
    const query = this.scrapeQuery(params);
    if (params.selectors !== undefined && params.selectors.length > 0) {
      query["selectors"] = params.selectors.join(",");
    }
    return this.request<string[]>("GET", "/selected-multiple", query, options);
  }

  private scrapeQuery(params: ScrapeParams): Record<string, QueryValue> {
    const query: Record<string, QueryValue> = {};
    assign(query, {
      url: params.url,
      headers: encodeHeaders(params.headers),
      timeout: params.timeout,
      js: params.js,
      js_timeout: params.jsTimeout,
      proxy: params.proxy,
      country: params.country,
      device: params.device,
      error_on_404: params.errorOn404,
      error_on_redirect: params.errorOnRedirect,
      api_key: params.apiKey ?? this.apiKey,
    });
    return query;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        headers.set("Accept", "application/json, text/html");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.headers.get("Content-Type") ?? "", response.ok);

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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
