/**
 * Zero-dependency TypeScript SDK for the Azure Network Usage API
 * (`apisguru-apis-azure.com-network-usage-2016-12-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Network Usage OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
    operationId: "Usages_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The unit of measurement for a usage entry. */
export type UsageUnit = "Count";

/** The usage names. */
export interface UsageName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** Describes network resource usage. */
export interface Usage {
  readonly currentValue: number;
  readonly limit: number;
  readonly name: UsageName;
  readonly unit: UsageUnit;
}

/** The list usages operation response. */
export interface UsagesListResult {
  readonly nextLink?: string;
  readonly value?: readonly Usage[];
}

/** Constructor options for {@link NetworkUsageClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-12-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
}

/** Options for the auto-paginating {@link NetworkUsageClient.listAllUsages}. */
export interface ListAllOptions extends RequestOptions {
  /** Safety cap on the number of pages followed (default 50). */
  readonly maxPages?: number;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-12-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const LOCATION_PATTERN = /^[-\w._]+$/;

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly signal?: AbortSignal;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function abortError(): Error {
  const error = new Error("Request aborted");
  error.name = "AbortError";
  return error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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

/**
 * Typed client for the Azure Network Usage management API.
 *
 * @example
 * const client = new NetworkUsageClient({ token: process.env.AZURE_TOKEN });
 * const usages = await client.listUsages("sub-id", "westus");
 */
export class NetworkUsageClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages`
   * - lists compute usages for a subscription in a location.
   */
  async listUsages(
    subscriptionId: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<UsagesListResult> {
    if (!LOCATION_PATTERN.test(location)) {
      throw new Error(`Invalid location: ${location}`);
    }
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages",
      { subscriptionId, location }
    );
    return this.send<UsagesListResult>("GET", path, { signal: options.signal });
  }

  /** Follows `nextLink` until the usages list is exhausted and returns every entry. */
  async listAllUsages(
    subscriptionId: string,
    location: string,
    options: ListAllOptions = {}
  ): Promise<readonly Usage[]> {
    const maxPages = options.maxPages ?? 50;
    const collected: Usage[] = [];
    let page = await this.listUsages(subscriptionId, location, options);
    let pages = 1;
    for (const entry of page.value ?? []) {
      collected.push(entry);
    }
    while (page.nextLink !== undefined && page.nextLink.length > 0) {
      if (pages >= maxPages) {
        throw new Error(`Exceeded maxPages (${maxPages}) while paginating usages`);
      }
      page = await this.sendUrl<UsagesListResult>(page.nextLink, options.signal);
      pages += 1;
      for (const entry of page.value ?? []) {
        collected.push(entry);
      }
    }
    return collected;
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const result = await this.execute(method, url, options.signal);
    return result.data as T;
  }

  private async sendUrl<T>(nextLink: string, signal?: AbortSignal): Promise<T> {
    const root = this.buildUrl("/");
    const target = new URL(nextLink, root);
    if (target.origin !== root.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (target.protocol !== "https:" && target.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${target.protocol}`);
    }
    const result = await this.execute("GET", target, signal);
    return result.data as T;
  }

  private async execute(method: string, url: URL, signal?: AbortSignal): Promise<RawResult> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (signal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${url.pathname}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (signal?.aborted) {
          throw abortError();
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${url.pathname}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new NetworkUsageClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkUsageClient {
  return new NetworkUsageClient(options);
}
