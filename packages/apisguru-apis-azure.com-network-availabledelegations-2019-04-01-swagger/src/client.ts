/**
 * Zero-dependency TypeScript SDK for the Azure Network Available Delegations API
 * (`apisguru-apis-azure.com-network-availabledelegations-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Available Delegations OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableDelegations",
    operationId: "AvailableDelegations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableDelegations",
    operationId: "AvailableResourceGroupDelegations_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The serviceName of an AvailableDelegation indicates a possible delegation for a subnet. */
export interface AvailableDelegation {
  readonly actions?: readonly string[];
  readonly id?: string;
  readonly name?: string;
  readonly serviceName?: string;
  readonly type?: string;
}

/** An array of available delegations. */
export interface AvailableDelegationsResult {
  readonly nextLink?: string;
  readonly value?: readonly AvailableDelegation[];
}

/** Constructor options for {@link NetworkAvailableDelegationsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-04-01`. */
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

/** Options accepted by the paged listing helpers. */
export interface ListOptions extends RequestOptions {
  /** Maximum number of pages to follow through `nextLink` (default 1). */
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
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure Network available delegations API.
 *
 * @example
 * const client = new NetworkAvailableDelegationsClient({ token: process.env.AZURE_TOKEN });
 * const delegations = await client.listAvailableDelegations(subscriptionId, "westus");
 */
export class NetworkAvailableDelegationsClient {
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
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableDelegations`
   * - gets all available subnet delegations for a subscription in a region.
   */
  async listAvailableDelegations(
    subscriptionId: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<AvailableDelegationsResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/availableDelegations",
      { subscriptionId, location }
    );
    return this.send<AvailableDelegationsResult>("GET", path, { signal: options.signal });
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableDelegations`
   * - gets all available subnet delegations for a resource group in a region.
   */
  async listAvailableResourceGroupDelegations(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    options: RequestOptions = {}
  ): Promise<AvailableDelegationsResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/availableDelegations",
      { subscriptionId, resourceGroupName, location }
    );
    return this.send<AvailableDelegationsResult>("GET", path, { signal: options.signal });
  }

  /** Subscription-scoped listing that follows `nextLink` for up to `maxPages` pages. */
  async listAvailableDelegationsPaged(
    subscriptionId: string,
    location: string,
    options: ListOptions = {}
  ): Promise<readonly AvailableDelegation[]> {
    const maxPages = options.maxPages ?? 1;
    const collected: AvailableDelegation[] = [];
    let page: AvailableDelegationsResult = await this.listAvailableDelegations(subscriptionId, location, options);
    let pages = 1;
    collected.push(...(page.value ?? []));
    while (page.nextLink !== undefined && pages < maxPages) {
      page = await this.followNextLink(page.nextLink, options.signal);
      collected.push(...(page.value ?? []));
      pages += 1;
    }
    return collected;
  }

  /** Resource-group-scoped listing that follows `nextLink` for up to `maxPages` pages. */
  async listAvailableResourceGroupDelegationsPaged(
    subscriptionId: string,
    resourceGroupName: string,
    location: string,
    options: ListOptions = {}
  ): Promise<readonly AvailableDelegation[]> {
    const maxPages = options.maxPages ?? 1;
    const collected: AvailableDelegation[] = [];
    let page: AvailableDelegationsResult = await this.listAvailableResourceGroupDelegations(
      subscriptionId,
      resourceGroupName,
      location,
      options
    );
    let pages = 1;
    collected.push(...(page.value ?? []));
    while (page.nextLink !== undefined && pages < maxPages) {
      page = await this.followNextLink(page.nextLink, options.signal);
      collected.push(...(page.value ?? []));
      pages += 1;
    }
    return collected;
  }

  /** Fetch an absolute `nextLink` returned by the service, restricted to the API origin. */
  private async followNextLink(nextLink: string, signal?: AbortSignal): Promise<AvailableDelegationsResult> {
    const target = new URL(nextLink, this.baseUrl);
    const origin = new URL(this.baseUrl).origin;
    if (target.origin !== origin) {
      throw new Error("nextLink origin mismatch (SSRF blocked)");
    }
    return this.sendUrl<AvailableDelegationsResult>("GET", target, signal);
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...options.query });
    return this.sendUrl<T>(method, url, options.signal);
  }

  private async sendUrl<T>(method: string, url: URL, signal?: AbortSignal): Promise<T> {
    const result = await this.sendRaw(method, url, signal);
    return result.data as T;
  }

  private async sendRaw(method: string, url: URL, signal?: AbortSignal): Promise<RawResult> {
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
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

/** Convenience factory mirroring `new NetworkAvailableDelegationsClient(options)`. */
export function createClient(options: ClientOptions = {}): NetworkAvailableDelegationsClient {
  return new NetworkAvailableDelegationsClient(options);
}
