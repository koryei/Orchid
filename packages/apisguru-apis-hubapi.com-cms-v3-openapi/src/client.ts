/**
 * Zero-dependency TypeScript SDK for the HubSpot CMS Domains API
 * (`apisguru-apis-hubapi.com-cms-v3-openapi`).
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
  { method: "GET", path: "/cms/v3/domains/", operationId: "get-/cms/v3/domains/_getPage" },
  {
    method: "GET",
    path: "/cms/v3/domains/{domainId}",
    operationId: "get-/cms/v3/domains/{domainId}_getById",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number)[];

/** Cursor pointing at the next page of a paged collection. */
export interface NextPage {
  readonly after: string;
  readonly link?: string;
}

/** Forward-only paging envelope. */
export interface ForwardPaging {
  readonly next?: NextPage;
}

/** A domain connected to a HubSpot account. */
export interface Domain {
  readonly correctCname?: string;
  readonly created?: string;
  readonly domain: string;
  readonly id: string;
  readonly isResolving: boolean;
  readonly isSslEnabled?: boolean;
  readonly isSslOnly?: boolean;
  readonly isUsedForBlogPost: boolean;
  readonly isUsedForEmail: boolean;
  readonly isUsedForKnowledge: boolean;
  readonly isUsedForLandingPage: boolean;
  readonly isUsedForSitePage: boolean;
  readonly manuallyMarkedAsResolving?: boolean;
  readonly primaryBlogPost?: boolean;
  readonly primaryEmail?: boolean;
  readonly primaryKnowledge?: boolean;
  readonly primaryLandingPage?: boolean;
  readonly primarySitePage?: boolean;
  readonly secondaryToDomain?: string;
  readonly updated?: string;
}

/** Paged collection of domains returned by `GET /cms/v3/domains/`. */
export interface DomainPage {
  readonly results: readonly Domain[];
  readonly total: number;
  readonly paging?: ForwardPaging;
}

/** Detail entry of a HubSpot error payload. */
export interface ErrorDetail {
  readonly code?: string;
  readonly context?: Record<string, readonly string[]>;
  readonly in?: string;
  readonly message: string;
  readonly subCategory?: string;
}

/** Error payload returned by the HubSpot API on failure. */
export interface HubSpotError {
  readonly category: string;
  readonly correlationId: string;
  readonly message: string;
  readonly context?: Record<string, readonly string[]>;
  readonly errors?: readonly ErrorDetail[];
  readonly links?: Record<string, string>;
  readonly subCategory?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth / private-app access token sent as a bearer credential. */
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

/** Filters accepted by `GET /cms/v3/domains/`. */
export interface ListDomainsParams {
  /** Only return domains created at this date. */
  createdAt?: string;
  /** Only return domains created after this date. */
  createdAfter?: string;
  /** Only return domains created before this date. */
  createdBefore?: string;
  /** Only return domains updated at this date. */
  updatedAt?: string;
  /** Only return domains updated after this date. */
  updatedAfter?: string;
  /** Only return domains updated before this date. */
  updatedBefore?: string;
  /** Sort fields, repeated in the query string when given as a list. */
  sort?: string | readonly string[];
  /** Paging cursor taken from `paging.next.after`. */
  after?: string;
  /** Maximum number of results per page. */
  limit?: number;
  /** Whether to return only archived results. */
  archived?: boolean;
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

const DEFAULT_BASE_URL = "https://api.hubapi.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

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

function retryDelay(response: Response, baseDelayMs: number, attempt: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Typed client for the HubSpot CMS Domains API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.HUBSPOT_TOKEN });
 * const page = await client.listDomains({ limit: 10 });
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

  /** Build a same-origin URL, substituting `{param}` segments and query values. */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = path.replace(PATH_PARAM, (_match: string, name: string): string => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const origin = new URL(base).origin;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) {
        continue;
      }
      if (typeof value === "object") {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else if (value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /cms/v3/domains/` - page through the domains connected to the account. */
  async listDomains(
    params: ListDomainsParams = {},
    options: RequestOptions = {}
  ): Promise<DomainPage> {
    return this.request<DomainPage>(
      "GET",
      "/cms/v3/domains/",
      {},
      {
        createdAt: params.createdAt,
        createdAfter: params.createdAfter,
        createdBefore: params.createdBefore,
        updatedAt: params.updatedAt,
        updatedAfter: params.updatedAfter,
        updatedBefore: params.updatedBefore,
        sort: params.sort,
        after: params.after,
        limit: params.limit,
        archived: params.archived,
      },
      options
    );
  }

  /** `GET /cms/v3/domains/{domainId}` - fetch a single domain by id. */
  async getDomain(domainId: string, options: RequestOptions = {}): Promise<Domain> {
    if (domainId.length === 0) {
      throw new Error("domainId must be a non-empty string");
    }
    return this.request<Domain>("GET", "/cms/v3/domains/{domainId}", { domainId }, {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal) {
        if (options.signal.aborted) {
          controller.abort();
        } else {
          options.signal.addEventListener("abort", forwardAbort, { once: true });
        }
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, this.baseDelayMs, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt >= this.maxRetries) {
          throw error instanceof Error ? error : new Error(`Request failed: ${method} ${path}`);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
