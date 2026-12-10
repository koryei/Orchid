/**
 * Zero-dependency TypeScript SDK for the Azure Network Service Community API
 * (`apisguru-apis-azure.com-network-servicecommunity-2019-04-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Service Community OpenAPI document. */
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

/** Contains bgp community information offered in Service Community resources. */
export interface BgpCommunity {
  /** The name of the bgp community. e.g. Skype. */
  readonly communityName?: string;
  /** The prefixes that the bgp community contains. */
  readonly communityPrefixes?: readonly string[];
  /** The value of the bgp community. */
  readonly communityValue?: string;
  /** Customer is authorized to use bgp community or not. */
  readonly isAuthorizedToUse?: boolean;
  /** The service group of the bgp community contains. */
  readonly serviceGroup?: string;
  /** The region which the service support. e.g. For O365, region is Global. */
  readonly serviceSupportedRegion?: string;
}

/** Properties of Service Community. */
export interface BgpServiceCommunityPropertiesFormat {
  /** Get a list of bgp communities. */
  readonly bgpCommunities?: readonly BgpCommunity[];
  /** The name of the bgp community. e.g. Skype. */
  readonly serviceName?: string;
}

/** Common resource representation. */
export interface Resource {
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
}

/** Service Community Properties. */
export interface BgpServiceCommunity extends Resource {
  /** Properties of the service community. */
  readonly properties?: BgpServiceCommunityPropertiesFormat;
}

/** Response for the ListServiceCommunity API service call. */
export interface BgpServiceCommunityListResult {
  /** The URL to get the next set of results. */
  readonly nextLink?: string;
  /** A list of service community resources. */
  readonly value?: readonly BgpServiceCommunity[];
}

/** Parameters of the `BgpServiceCommunities_List` operation. */
export interface ListParams {
  /** The subscription credentials which uniquely identify the Azure subscription. */
  readonly subscriptionId: string;
  /** Client API version. */
  readonly apiVersion?: string;
}

/** Constructor options for {@link ServiceCommunityClient}. */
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
  readonly jsonBody?: unknown;
  readonly accept?: string;
  readonly signal?: AbortSignal;
}

function rejectUnsafe(value: string, what: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${what}`);
  }
  if (value.split(/[/\\]/).includes("..")) {
    throw new Error(`Path traversal segment rejected in ${what}`);
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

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

/**
 * Typed client for the Azure Network Service Community API.
 *
 * @example
 * const client = new ServiceCommunityClient({ token });
 * const communities = await client.listBgpServiceCommunities({ subscriptionId: "subid" });
 */
export class ServiceCommunityClient {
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

  /** Build a same-origin URL for a known endpoint path or an absolute `nextLink`. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const unsafe = rejectUnsafe(path, "path");
    const url = /^https?:\/\//i.test(unsafe) ? new URL(unsafe) : new URL(`${base}${unsafe.startsWith("/") ? unsafe : `/${unsafe}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, rejectUnsafe(String(value), "query"));
      }
    }
    return url;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities`
   * - gets all the available bgp service communities.
   */
  async listBgpServiceCommunities(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<BgpServiceCommunityListResult> {
    const subscriptionId = rejectUnsafe(params.subscriptionId, "path");
    return this.send<BgpServiceCommunityListResult>(
      "GET",
      `/subscriptions/${encodeURIComponent(subscriptionId)}/providers/Microsoft.Network/bgpServiceCommunities`,
      {
        query: { "api-version": params.apiVersion ?? this.apiVersion },
        signal: options.signal,
      }
    );
  }

  /** Follow `nextLink` of a list result until every page has been collected. */
  async listAllBgpServiceCommunities(
    params: ListParams,
    options: RequestOptions = {}
  ): Promise<readonly BgpServiceCommunity[]> {
    const collected: BgpServiceCommunity[] = [];
    let page = await this.listBgpServiceCommunities(params, options);
    for (const entry of page.value ?? []) {
      collected.push(entry);
    }
    let guard = 0;
    while (typeof page.nextLink === "string" && page.nextLink.length > 0) {
      guard += 1;
      if (guard > 100) {
        throw new Error("Pagination guard exceeded while following nextLink");
      }
      const nextLink = page.nextLink;
      page = await this.send<BgpServiceCommunityListResult>("GET", nextLink, {
        signal: options.signal,
      });
      for (const entry of page.value ?? []) {
        collected.push(entry);
      }
    }
    return collected;
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, options.query);
    const bodyText = options.jsonBody === undefined ? undefined : JSON.stringify(options.jsonBody);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, rejectUnsafe(value, "header"));
        }
        headers.set("Accept", options.accept ?? "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${rejectUnsafe(this.token, "header")}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new ServiceCommunityClient(options)`. */
export function createClient(options: ClientOptions = {}): ServiceCommunityClient {
  return new ServiceCommunityClient(options);
}
