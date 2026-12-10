/**
 * Zero-dependency TypeScript SDK for the Azure API Management OpenID Connect
 * Providers data-plane API (`azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimopenidconnectproviders`).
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
  { method: "GET", path: "/openidConnectProviders", operationId: "OpenIdConnectProvider_List" },
  { method: "GET", path: "/openidConnectProviders/{opid}", operationId: "OpenIdConnectProvider_Get" },
  { method: "PUT", path: "/openidConnectProviders/{opid}", operationId: "OpenIdConnectProvider_CreateOrUpdate" },
  { method: "PATCH", path: "/openidConnectProviders/{opid}", operationId: "OpenIdConnectProvider_Update" },
  { method: "DELETE", path: "/openidConnectProviders/{opid}", operationId: "OpenIdConnectProvider_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** OpenID Connect Provider properties shared by create and update payloads. */
export interface OpenIdConnectProviderProperties {
  /** User-friendly OpenID Connect Provider name (max 50 characters). */
  name?: string;
  /** User-friendly description of the OpenID Connect Provider. */
  description?: string;
  /** Metadata endpoint URI. */
  metadataEndpoint?: string;
  /** Client ID of the developer console client application. */
  clientId?: string;
  /** Client secret of the developer console client application. */
  clientSecret?: string;
}

/** OpenID Connect Provider entity returned by the service. */
export interface OpenIdConnectProviderContract extends OpenIdConnectProviderProperties {
  /** Identifier of the OpenID Connect Provider. */
  id?: string;
}

/** Paged OpenID Connect Provider list representation. */
export interface OpenIdConnectProviderCollection {
  /** Page values. */
  value?: readonly OpenIdConnectProviderContract[];
  /** Total number of entities. */
  count?: number;
  /** Next page link if any. */
  nextLink?: string;
}

/** Parameters accepted by {@link OrchidClient.listOpenIdConnectProviders}. */
export interface ListParams {
  /** OData filter over the `id` and `name` fields. */
  filter?: string;
  /** Number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
  /** API version override, defaults to `2017-03-01`. */
  apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint of the API Management service. */
  baseUrl?: string;
  /** API Management subscription key sent in the `Authorization` header. */
  apiKey?: string;
  /** API version query parameter (default `2017-03-01`). */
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
  signal?: AbortSignal;
}

/** Options carrying the optimistic-concurrency `If-Match` entity tag. */
export interface MutatingOptions extends RequestOptions {
  /** Entity state (ETag); `*` applies unconditionally. */
  ifMatch?: string;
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

const DEFAULT_BASE_URL = "https://myapimservice.management.azure-api.net";
const DEFAULT_API_VERSION = "2017-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathSegment(value: string): string {
  if (value.length === 0 || value.length > 256) {
    throw new Error(`Invalid OpenID Connect Provider identifier length: ${value.length}`);
  }
  if (/[*#&+:<>?/\\]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid OpenID Connect Provider identifier: ${value}`);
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
 * Typed client for the API Management OpenID Connect Providers API.
 *
 * @example
 * const client = new OrchidClient({ baseUrl, apiKey });
 * const providers = await client.listOpenIdConnectProviders();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** `GET /openidConnectProviders` — lists all OpenID Connect Providers. */
  async listOpenIdConnectProviders(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderCollection> {
    return this.request<OpenIdConnectProviderCollection>(
      "GET",
      "/openidConnectProviders",
      {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      {},
      options
    );
  }

  /** `GET /openidConnectProviders/{opid}` — gets a specific provider. */
  async getOpenIdConnectProvider(
    opid: string,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    return this.request<OpenIdConnectProviderContract>(
      "GET",
      `/openidConnectProviders/${sanitizePathSegment(opid)}`,
      { "api-version": this.apiVersion },
      undefined,
      {},
      options
    );
  }

  /** `PUT /openidConnectProviders/{opid}` — creates or updates a provider. */
  async createOrUpdateOpenIdConnectProvider(
    opid: string,
    body: OpenIdConnectProviderContract,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    return this.request<OpenIdConnectProviderContract>(
      "PUT",
      `/openidConnectProviders/${sanitizePathSegment(opid)}`,
      { "api-version": this.apiVersion },
      body,
      {},
      options
    );
  }

  /** `PATCH /openidConnectProviders/{opid}` — updates a provider. */
  async updateOpenIdConnectProvider(
    opid: string,
    body: OpenIdConnectProviderProperties,
    options: MutatingOptions = {}
  ): Promise<void> {
    await this.request<void>(
      "PATCH",
      `/openidConnectProviders/${sanitizePathSegment(opid)}`,
      { "api-version": this.apiVersion },
      body,
      { "If-Match": options.ifMatch ?? "*" },
      options
    );
  }

  /** `DELETE /openidConnectProviders/{opid}` — deletes a provider. */
  async deleteOpenIdConnectProvider(opid: string, options: MutatingOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      `/openidConnectProviders/${sanitizePathSegment(opid)}`,
      { "api-version": this.apiVersion },
      undefined,
      { "If-Match": options.ifMatch ?? "*" },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Record<string, string>,
    options: RequestOptions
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
        if (this.apiKey !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.apiKey));
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
