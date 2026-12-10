/**
 * Zero-dependency TypeScript SDK for the Azure Network Service Community
 * Resource Provider
 * (`apisguru-apis-azure.com-network-servicecommunity-2018-12-01-swagger`).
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Contains BGP community information offered in Service Community resources. */
export interface BgpCommunity {
  /** The name of the BGP community, e.g. Skype. */
  readonly communityName?: string;
  /** The prefixes that the BGP community contains (CIDR strings). */
  readonly communityPrefixes?: readonly string[];
  /** The value of the BGP community, e.g. `12076:5030`. */
  readonly communityValue?: string;
  /** Whether the customer is authorized to use the BGP community. */
  readonly isAuthorizedToUse?: boolean;
  /** The service group the BGP community belongs to, e.g. O365. */
  readonly serviceGroup?: string;
  /** The region the service supports, e.g. Global for O365. */
  readonly serviceSupportedRegion?: string;
}

/** Properties of a Service Community resource. */
export interface BgpServiceCommunityPropertiesFormat {
  /** The BGP communities offered by the service. */
  readonly bgpCommunities?: readonly BgpCommunity[];
  /** The name of the service, e.g. Skype. */
  readonly serviceName?: string;
}

/** Service Community resource: common Azure resource fields plus properties. */
export interface BgpServiceCommunity {
  /** Resource ID. */
  readonly id?: string;
  /** Resource location. */
  readonly location?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource tags. */
  readonly tags?: Readonly<Record<string, string>>;
  /** Resource type. */
  readonly type?: string;
  /** Service Community properties. */
  readonly properties?: BgpServiceCommunityPropertiesFormat;
}

/** Response for the ListServiceCommunity API service call. */
export interface BgpServiceCommunityListResult {
  /** The URL to get the next set of results. */
  readonly nextLink?: string;
  /** A list of service community resources. */
  readonly value?: readonly BgpServiceCommunity[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Options accepted by `bgpServiceCommunitiesList`. */
export interface BgpServiceCommunitiesListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `bgpServiceCommunitiesListAll`. */
export interface BgpServiceCommunitiesListAllParams extends BgpServiceCommunitiesListParams {
  /** Safety cap on the number of pages followed (default 100). */
  maxPages?: number;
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
const DEFAULT_API_VERSION = "2018-12-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const BGP_SERVICE_COMMUNITIES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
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

function isListResult(value: unknown): value is BgpServiceCommunityListResult {
  return typeof value === "object" && value !== null;
}

/**
 * Typed client for the Azure Network Service Community Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.bgpServiceCommunitiesList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** Resolve the concrete path of the BGP service communities endpoint. */
  bgpServiceCommunitiesPath(subscriptionId: string): string {
    return (
      `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.Network/bgpServiceCommunities"
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities`
   * — gets all the available BGP service communities.
   */
  async bgpServiceCommunitiesList(
    params: BgpServiceCommunitiesListParams,
    options: RequestOptions = {}
  ): Promise<BgpServiceCommunityListResult> {
    return this.request<BgpServiceCommunityListResult>(
      "GET",
      this.bgpServiceCommunitiesPath(params.subscriptionId),
      { "api-version": params.apiVersion ?? this.apiVersion },
      options
    );
  }

  /**
   * Follows `nextLink` across every page of the BGP service communities list
   * and returns the concatenated resources.
   */
  async bgpServiceCommunitiesListAll(
    params: BgpServiceCommunitiesListAllParams,
    options: RequestOptions = {}
  ): Promise<readonly BgpServiceCommunity[]> {
    const maxPages = params.maxPages ?? 100;
    const collected: BgpServiceCommunity[] = [];
    let page = await this.bgpServiceCommunitiesList(params, options);
    let pages = 1;
    for (const item of page.value ?? []) {
      collected.push(item);
    }
    while (page.nextLink !== undefined && page.nextLink.length > 0 && pages < maxPages) {
      const nextUrl = this.resolveNextLink(page.nextLink);
      const response = await this.send("GET", nextUrl, options);
      if (!isListResult(response)) {
        throw new ApiError("Malformed page payload", 200, response);
      }
      for (const item of response.value ?? []) {
        collected.push(item);
      }
      page = response;
      pages += 1;
    }
    return collected;
  }

  /** Validate that a server-provided `nextLink` stays on the configured origin. */
  resolveNextLink(nextLink: string): URL {
    const url = new URL(nextLink, this.baseUrl);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    return (await this.send(method, url, options)) as T;
  }

  private async send(method: string, url: URL, options: RequestOptions): Promise<unknown> {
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
          return parsed;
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
        options.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Canonical path template of the single OpenAPI operation. */
export const BGP_SERVICE_COMMUNITIES_PATH_TEMPLATE = BGP_SERVICE_COMMUNITIES_PATH;
