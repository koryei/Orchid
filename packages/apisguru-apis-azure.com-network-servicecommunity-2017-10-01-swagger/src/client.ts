/**
 * Zero-dependency TypeScript SDK for the Azure Network Service Community API
 * (`apisguru-apis-azure.com-network-servicecommunity-2017-10-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities",
    operationId: "BgpServiceCommunities_List",
  },
];

/** Default API version of the OpenAPI document. */
export const API_VERSION = "2017-10-01";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A BGP community offered by a service community resource. */
export interface BGPCommunity {
  readonly communityName?: string;
  readonly communityPrefixes?: readonly string[];
  readonly communityValue?: string;
  readonly isAuthorizedToUse?: boolean;
  readonly serviceGroup?: string;
  readonly serviceSupportedRegion?: string;
}

/** Properties of a service community resource. */
export interface BgpServiceCommunityPropertiesFormat {
  readonly bgpCommunities?: readonly BGPCommunity[];
  readonly serviceName?: string;
}

/** A BGP service community resource. */
export interface BgpServiceCommunity {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
  readonly properties?: BgpServiceCommunityPropertiesFormat;
}

/** Response of `BgpServiceCommunities_List`. */
export interface BgpServiceCommunityListResult {
  readonly nextLink?: string;
  readonly value?: readonly BgpServiceCommunity[];
}

/** Parameters accepted by {@link OrchidClient.listBgpServiceCommunities}. */
export interface ListBgpServiceCommunitiesParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** Client API version, defaults to {@link API_VERSION}. */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent in the `Authorization` header. */
  accessToken?: string;
  /** Default subscription id reused by every call that needs one. */
  subscriptionId?: string;
  /** Default `api-version` query value. */
  apiVersion?: string;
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const BG_COMMUNITIES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities";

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

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("/") || value.includes("..")) {
    throw new Error(`Invalid path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure Network Service Community API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId: "subid" });
 * const communities = await client.listBgpServiceCommunities({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly subscriptionId: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? API_VERSION;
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
      if (Object.prototype.hasOwnProperty.call(query ?? {}, key) && value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities`
   * — gets all the available BGP service communities.
   */
  async listBgpServiceCommunities(
    params: ListBgpServiceCommunitiesParams,
    options: RequestOptions = {}
  ): Promise<BgpServiceCommunityListResult> {
    const subscriptionId = params.subscriptionId || this.subscriptionId;
    if (!subscriptionId) {
      throw new Error("subscriptionId is required");
    }
    const path = BG_COMMUNITIES_PATH.replace("{subscriptionId}", encodeSegment(subscriptionId));
    return this.request<BgpServiceCommunityListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** Follow `nextLink` until the whole BGP service community collection is read. */
  async listAllBgpServiceCommunities(
    params: ListBgpServiceCommunitiesParams,
    options: RequestOptions = {}
  ): Promise<BgpServiceCommunity[]> {
    const collected: BgpServiceCommunity[] = [];
    let page = await this.listBgpServiceCommunities(params, options);
    collected.push(...(page.value ?? []));
    let guard = 0;
    while (page.nextLink) {
      guard += 1;
      if (guard > 100) {
        throw new Error("Pagination guard exceeded");
      }
      page = await this.requestPage(page.nextLink, options);
      collected.push(...(page.value ?? []));
    }
    return collected;
  }

  private async requestPage(nextLink: string, options: RequestOptions): Promise<BgpServiceCommunityListResult> {
    const url = this.resolveNextLink(nextLink);
    return this.send<BgpServiceCommunityListResult>("GET", url, url.pathname, options);
  }

  private resolveNextLink(nextLink: string): URL {
    const url = new URL(nextLink, this.baseUrl);
    const origin = new URL(this.baseUrl).origin;
    if (url.origin !== origin) {
      throw new Error("nextLink origin mismatch (SSRF blocked)");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    return url;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    return this.send<T>(method, this.buildUrl(path, query), path, options);
  }

  private async send<T>(method: string, url: URL, label: string, options: RequestOptions): Promise<T> {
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
        if (this.accessToken) {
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${label}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${label}`);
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
