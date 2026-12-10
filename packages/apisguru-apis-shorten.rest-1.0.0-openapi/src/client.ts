/**
 * Zero-dependency TypeScript SDK for the Shorten.REST API
 * (`apisguru-apis-shorten.rest-1.0.0-openapi`).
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
  { method: "DELETE", path: "/aliases", operationId: "DeleteAlias" },
  { method: "GET", path: "/aliases", operationId: "GetAlias" },
  { method: "POST", path: "/aliases", operationId: "CreateAlias" },
  { method: "PUT", path: "/aliases", operationId: "UpdateAlias" },
  { method: "GET", path: "/aliases/all", operationId: "GetAliases" },
  { method: "GET", path: "/clicks", operationId: "GetClicks" },
  { method: "POST", path: "/clicks/pg", operationId: "GetStatistics" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A geo/OS specific redirect target for an alias. */
export interface DestinationModel {
  /** ISO alpha-2 country code. */
  country?: string;
  /** Operating system name (see the supported OS list). */
  os?: string;
  /** Destination URL. */
  url: string;
}

/** Meta tag injected into the redirect page. */
export interface MetaTagModel {
  name: string;
  content: string;
}

/** Tracking/retargeting snippet attached to an alias. */
export interface SnippetModel {
  /** Snippet identifier from the supported snippets list. */
  id: string;
  parameters?: Record<string, string>;
}

/** Payload accepted by create and update alias calls. */
export interface CreateAliasModel {
  destinations?: DestinationModel[];
  metatags?: MetaTagModel[];
  snippets?: SnippetModel[];
}

/** Full alias record returned by the get alias endpoint. */
export interface AliasModel {
  createdAt?: number;
  destinations?: DestinationModel[];
  domainName?: string;
  metatags?: MetaTagModel[];
  name: string;
  snippets?: SnippetModel[];
  updatedAt?: number;
}

/** Response returned after creating an alias. */
export interface CreateAliasResponseModel {
  aliasName?: string;
  domainName?: string;
  shortUrl?: string;
}

/** Paged list of alias names. */
export interface GetAliasesModel {
  aliases?: string[];
  lastId?: string;
}

/** One raw click record. */
export interface ClickModel {
  alias?: string;
  aliasId?: string;
  browser?: string;
  country?: string;
  createdAt?: number;
  destination?: string;
  domain?: string;
  os?: string;
  referrer?: string;
  userAgent?: string;
}

/** One persisted click record with identifiers. */
export interface ClickModelPg extends ClickModel {
  accountId?: string;
  id?: number;
}

/** Paged list of click records. */
export interface GetClicksModel {
  clicks?: ClickModel[];
  lastId?: string;
}

/** Filter accepted by the click statistics endpoint. */
export interface ClicksFilterModel {
  aliasId?: string;
  dateFrom?: string;
  dateTo?: string;
  domain?: string;
  lastId?: number;
}

/** Query parameters shared by the single-alias operations. */
export interface AliasKeyParams {
  /** Domain the alias belongs to, defaults to `short.fyi`. */
  domainName?: string;
  /** Alias value without a leading slash. */
  aliasName: string;
}

/** Query parameters accepted by the create alias operation. */
export interface CreateAliasParams {
  domainName?: string;
  aliasName?: string;
}

/** Query parameters accepted by the alias list operation. */
export interface ListAliasesParams {
  domainName?: string;
  continueFrom?: string;
  limit?: number;
}

/** Query parameters accepted by the click list operation. */
export interface ListClicksParams {
  continueFrom?: string;
  limit?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `x-api-key` credential sent with every request. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://api.shorten.rest";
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
 * Typed client for the Shorten.REST URL shortening API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.SHORTEN_API_KEY });
 * const created = await client.createAlias({ aliasName: "promo" }, {
 *   destinations: [{ url: "https://example.com" }],
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey ?? "";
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

  /** `GET /aliases` — detailed information for a single alias. */
  async getAlias(params: AliasKeyParams, options: RequestOptions = {}): Promise<AliasModel | null> {
    return this.request<AliasModel | null>("GET", "/aliases", aliasQuery(params), options);
  }

  /** `POST /aliases` — create a new alias under a domain. */
  async createAlias(
    params: CreateAliasParams,
    body: CreateAliasModel,
    options: RequestOptions = {}
  ): Promise<CreateAliasResponseModel> {
    return this.request<CreateAliasResponseModel>(
      "POST",
      "/aliases",
      { domainName: params.domainName, aliasName: params.aliasName },
      options,
      body
    );
  }

  /** `PUT /aliases` — update the properties of an existing alias. */
  async updateAlias(
    params: AliasKeyParams,
    body: CreateAliasModel,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PUT", "/aliases", aliasQuery(params), options, body);
  }

  /** `DELETE /aliases` — delete a single alias. */
  async deleteAlias(params: AliasKeyParams, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/aliases", aliasQuery(params), options);
  }

  /** `GET /aliases/all` — all alias names for a domain, newest first. */
  async getAliases(params: ListAliasesParams = {}, options: RequestOptions = {}): Promise<GetAliasesModel> {
    return this.request<GetAliasesModel>(
      "GET",
      "/aliases/all",
      { domainName: params.domainName, continueFrom: params.continueFrom, limit: params.limit },
      options
    );
  }

  /** `GET /clicks` — raw click data for the account, newest first. */
  async getClicks(params: ListClicksParams = {}, options: RequestOptions = {}): Promise<GetClicksModel> {
    return this.request<GetClicksModel>(
      "GET",
      "/clicks",
      { continueFrom: params.continueFrom, limit: params.limit },
      options
    );
  }

  /** `POST /clicks/pg` — filtered click statistics. */
  async getStatistics(filter: ClicksFilterModel, options: RequestOptions = {}): Promise<ClickModelPg> {
    return this.request<ClickModelPg>("POST", "/clicks/pg", {}, options, filter);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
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
        headers.set("Accept", "application/json");
        if (this.apiKey.length > 0) {
          headers.set("x-api-key", sanitizeHeaderValue(this.apiKey));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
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

function aliasQuery(params: AliasKeyParams): Record<string, QueryValue> {
  return { domainName: params.domainName, aliasName: params.aliasName };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
