/**
 * Zero-dependency TypeScript SDK for the Azure Network Usage API
 * (`apisguru-apis-azure.com-network-usage-2018-07-01-swagger`).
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

/** The usage names of a network resource. */
export interface UsageName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** Describes network resource usage. */
export interface Usage {
  readonly currentValue: number;
  readonly id?: string;
  readonly limit: number;
  readonly name: UsageName;
  readonly unit: "Count";
}

/** The list usages operation response. */
export interface UsagesListResult {
  readonly nextLink?: string;
  readonly value?: readonly Usage[];
}

/** Parameters accepted by {@link OrchidClient.listUsages}. */
export interface ListUsagesParams {
  /** The subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** The location where resource usage is queried, e.g. `westus` or `West US`. */
  location: string;
  /** Client API version, defaults to `2018-07-01`. */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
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

/** The templated path of the single operation in this API. */
export const USAGES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages";

/** Default API version from the OpenAPI document. */
export const DEFAULT_API_VERSION = "2018-07-01";

const DEFAULT_BASE_URL = "https://management.azure.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Percent-encode a single path segment, rejecting traversal sequences. */
function encodeSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Invalid path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(value);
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

/**
 * Typed client for the Azure Network Usage API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const usages = await client.listUsages({ subscriptionId: "subid", location: "westus" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Expand {@link USAGES_PATH} with validated, encoded path parameters. */
  usagesPath(subscriptionId: string, location: string): string {
    return USAGES_PATH.replace("{subscriptionId}", encodeSegment("subscriptionId", subscriptionId)).replace(
      "{location}",
      encodeSegment("location", location)
    );
  }

  /**
   * `GET .../usages` — list network usages for a subscription.
   *
   * @param params Subscription, location and optional API version.
   * @param options Optional abort signal.
   * @returns The `UsagesListResult` payload (empty list when the body is omitted).
   */
  async listUsages(params: ListUsagesParams, options: RequestOptions = {}): Promise<UsagesListResult> {
    const path = this.usagesPath(params.subscriptionId, params.location);
    const result = await this.execute<UsagesListResult | undefined>(
      "GET",
      path,
      this.buildUrl(path, { "api-version": params.apiVersion ?? DEFAULT_API_VERSION }),
      options
    );
    return result ?? { value: [] };
  }

  /**
   * Follow `nextLink` pagination to exhaustion.
   *
   * @param params Subscription, location and optional API version.
   * @param options Optional abort signal.
   * @returns Every `Usage` across all pages.
   */
  async listAllUsages(params: ListUsagesParams, options: RequestOptions = {}): Promise<Usage[]> {
    const collected: Usage[] = [];
    let page = await this.listUsages(params, options);
    for (const usage of page.value ?? []) {
      collected.push(usage);
    }
    while (page.nextLink) {
      const url = this.resolveLink(page.nextLink);
      page = await this.execute<UsagesListResult>("GET", url.pathname, url, options);
      for (const usage of page.value ?? []) {
        collected.push(usage);
      }
    }
    return collected;
  }

  /** Resolve a pagination link, enforcing same-origin (SSRF guard). */
  resolveLink(href: string): URL {
    const base = new URL(this.baseUrl);
    const url = new URL(href, base);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  private async execute<T>(method: string, path: string, url: URL, options: RequestOptions): Promise<T> {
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
