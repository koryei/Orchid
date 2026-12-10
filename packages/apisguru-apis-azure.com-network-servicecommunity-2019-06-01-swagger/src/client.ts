/**
 * Zero-dependency TypeScript SDK for the Azure Network Management service
 * community API (`apisguru-apis-azure.com-network-servicecommunity-2019-06-01-swagger`).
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

/** Service root taken from the OpenAPI `servers` block. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default `api-version` query value for the 2019-06-01 API surface. */
export const DEFAULT_API_VERSION = "2019-06-01";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Synchronous or asynchronous bearer-token source. */
export type TokenProvider = () => string | Promise<string>;

/** Contains bgp community information offered in Service Community resources. */
export interface BGPCommunity {
  readonly communityName?: string;
  readonly communityPrefixes?: readonly string[];
  readonly communityValue?: string;
  readonly isAuthorizedToUse?: boolean;
  readonly serviceGroup?: string;
  readonly serviceSupportedRegion?: string;
}

/** Properties of a Service Community resource. */
export interface BgpServiceCommunityPropertiesFormat {
  readonly bgpCommunities?: readonly BGPCommunity[];
  readonly serviceName?: string;
}

/** A Service Community resource. */
export interface BgpServiceCommunity {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
  readonly properties?: BgpServiceCommunityPropertiesFormat;
}

/** Response for the ListServiceCommunity API service call. */
export interface BgpServiceCommunityListResult {
  readonly value?: readonly BgpServiceCommunity[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default Azure subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Default `api-version` query value (default 2019-06-01). */
  apiVersion?: string;
  /** Static OAuth2 bearer token. */
  accessToken?: string;
  /** Bearer-token provider refreshed on demand (e.g. Azure AD). */
  getAccessToken?: TokenProvider;
  /** Extra headers merged into every request. */
  headers?: Readonly<Record<string, string>>;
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

/** Parameters accepted by {@link OrchidClient.listBgpServiceCommunities}. */
export interface ListBgpServiceCommunitiesParams {
  readonly subscriptionId?: string;
  readonly apiVersion?: string;
}

/** Options accepted by {@link OrchidClient.listAllBgpServiceCommunities}. */
export interface PaginateOptions extends RequestOptions, ListBgpServiceCommunitiesParams {
  /** Hard cap on the number of pages fetched (default 100). */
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

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SUBSCRIPTION_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function encodeSubscriptionId(subscriptionId: string): string {
  if (!SUBSCRIPTION_ID_PATTERN.test(subscriptionId) || subscriptionId === "." || subscriptionId === "..") {
    throw new Error(`Invalid subscriptionId: ${subscriptionId}`);
  }
  return encodeURIComponent(subscriptionId);
}

/**
 * Typed client for the Azure Network Management service community API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const communities = await client.listAllBgpServiceCommunities();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly getAccessToken: TokenProvider | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private inflightToken: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path (or an absolute paging link). */
  buildUrl(pathOrUrl: string, query: Readonly<Record<string, QueryValue>> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    const absolute = /^https?:\/\//i.test(pathOrUrl);
    const relative = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
    const url = new URL(absolute ? pathOrUrl : `${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities`. */
  async listBgpServiceCommunities(
    params: ListBgpServiceCommunitiesParams = {},
    options: RequestOptions = {}
  ): Promise<BgpServiceCommunityListResult> {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("subscriptionId is required");
    }
    return this.request<BgpServiceCommunityListResult>(
      "GET",
      `/subscriptions/${encodeSubscriptionId(subscriptionId)}/providers/Microsoft.Network/bgpServiceCommunities`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /** Follows `nextLink` paging and returns the flattened service community list. */
  async listAllBgpServiceCommunities(
    params: PaginateOptions = {},
    options: RequestOptions = {}
  ): Promise<BgpServiceCommunity[]> {
    const maxPages = params.maxPages ?? 100;
    const first = await this.listBgpServiceCommunities(params, options);
    const all: BgpServiceCommunity[] = [...(first.value ?? [])];
    let nextLink = first.nextLink;
    let pages = 1;
    while (nextLink !== undefined && nextLink.length > 0 && pages < maxPages) {
      const page = await this.request<BgpServiceCommunityListResult>("GET", nextLink, {}, options);
      all.push(...(page.value ?? []));
      nextLink = page.nextLink;
      pages += 1;
    }
    return all;
  }

  /** Resolves the bearer token, deduplicating concurrent refreshes. */
  private async resolveToken(): Promise<string | undefined> {
    if (this.accessToken !== undefined) {
      return this.accessToken;
    }
    const provider = this.getAccessToken;
    if (provider === undefined) {
      return undefined;
    }
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (this.inflightToken === undefined) {
      this.inflightToken = (async (): Promise<string> => {
        try {
          const token = await provider();
          this.cachedToken = token;
          return token;
        } finally {
          this.inflightToken = undefined;
        }
      })();
    }
    return this.inflightToken;
  }

  private async buildHeaders(): Promise<Headers> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    const token = await this.resolveToken();
    if (token !== undefined && token.length > 0) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(
    method: string,
    pathOrUrl: string,
    query: Readonly<Record<string, QueryValue>>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathOrUrl, query);
    let lastError: unknown = undefined;
    let authRetried = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, this.timeoutMs);
      const forwardAbort = (): void => {
        controller.abort();
      };
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = await this.buildHeaders();
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !authRetried && this.getAccessToken !== undefined) {
          authRetried = true;
          this.cachedToken = undefined;
          attempt -= 1;
          continue;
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
        if (options.signal?.aborted === true) {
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
    throw new Error(`Request failed: ${method} ${pathOrUrl}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
