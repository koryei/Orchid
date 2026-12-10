/**
 * Zero-dependency TypeScript SDK for the Azure Network BGP Service Communities
 * API (`apisguru-apis-azure.com-network-servicecommunity-2017-03-01-swagger`).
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

/** Contains bgp community information offered in Service Community resources. */
export interface BgpCommunity {
  /** The name of the bgp community, e.g. Skype. */
  readonly communityName?: string;
  /** The prefixes that the bgp community contains. */
  readonly communityPrefixes?: readonly string[];
  /** The value of the bgp community. */
  readonly communityValue?: string;
  /** The region which the service supports, e.g. Global for O365. */
  readonly serviceSupportedRegion?: string;
}

/** Properties of a Service Community. */
export interface BgpServiceCommunityPropertiesFormat {
  /** The list of bgp communities. */
  readonly bgpCommunities?: readonly BgpCommunity[];
  /** The name of the bgp community, e.g. Skype. */
  readonly serviceName?: string;
}

/** Service Community resource. */
export interface BgpServiceCommunity {
  /** Resource ID. */
  readonly id?: string;
  /** Resource location. */
  readonly location?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource tags. */
  readonly tags?: Record<string, string>;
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

/** Parameters of `BgpServiceCommunities_List`. */
export interface ListBgpServiceCommunitiesParams {
  /** The subscription credentials which uniquely identify the Azure subscription. */
  subscriptionId: string;
  /** Client API version, defaults to the version of the OpenAPI document. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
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

const BGP_SERVICE_COMMUNITIES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities";

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure Network BGP Service Communities API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const communities = await client.listBgpServiceCommunities({ subscriptionId: "subid" });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bgpServiceCommunities` — gets all the available bgp service communities. */
  async listBgpServiceCommunities(
    params: ListBgpServiceCommunitiesParams
  ): Promise<BgpServiceCommunityListResult> {
    const path = BGP_SERVICE_COMMUNITIES_PATH.replace(
      "{subscriptionId}",
      encodeSegment(params.subscriptionId, "subscriptionId")
    );
    const response = await this.send(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.signal
    );
    return decode<BgpServiceCommunityListResult>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
        });
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (signal?.aborted === true) {
          throw error;
        }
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
