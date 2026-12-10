/**
 * Zero-dependency TypeScript SDK for the Azure API Management OpenID Connect
 * Provider API (`2022-04-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders";

const ENTITY_PATH = `${COLLECTION_PATH}/{opid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: COLLECTION_PATH, operationId: "OpenIdConnectProvider_ListByService" },
  { method: "HEAD", path: ENTITY_PATH, operationId: "OpenIdConnectProvider_GetEntityTag" },
  { method: "GET", path: ENTITY_PATH, operationId: "OpenIdConnectProvider_Get" },
  { method: "PUT", path: ENTITY_PATH, operationId: "OpenIdConnectProvider_CreateOrUpdate" },
  { method: "PATCH", path: ENTITY_PATH, operationId: "OpenIdConnectProvider_Update" },
  { method: "DELETE", path: ENTITY_PATH, operationId: "OpenIdConnectProvider_Delete" },
  { method: "POST", path: `${ENTITY_PATH}/listSecrets`, operationId: "OpenIdConnectProvider_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Identifiers scoping every request to one API Management instance. */
export interface ScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Properties of an OpenID Connect provider. */
export interface OpenIdConnectProviderProperties {
  readonly displayName?: string;
  readonly description?: string;
  readonly metadataEndpoint?: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
}

/** OpenID Connect provider contract returned by the service. */
export interface OpenIdConnectProviderContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: OpenIdConnectProviderProperties;
  readonly etag?: string;
}

/** Paged collection of OpenID Connect providers. */
export interface OpenIdConnectProviderCollection {
  readonly value?: readonly OpenIdConnectProviderContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Properties accepted when creating or updating a provider. */
export interface OpenIdConnectProviderUpdateProperties {
  readonly displayName?: string;
  readonly description?: string;
  readonly metadataEndpoint?: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
}

/** Body accepted by `PUT` (create or update). */
export interface OpenIdConnectProviderCreateContract {
  readonly properties?: OpenIdConnectProviderUpdateProperties;
}

/** Body accepted by `PATCH` (update). */
export interface OpenIdConnectProviderUpdateContract {
  readonly properties?: OpenIdConnectProviderUpdateProperties;
}

/** Client secret payload returned by `listSecrets`. */
export interface ClientSecretContract {
  readonly clientSecret?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions extends ScopeParams {
  /** Management endpoint, defaults to the OpenAPI server. */
  baseUrl?: string;
  /** API version query value (default `2022-04-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization`. */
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

/** Options for the paged `listByService` operation. */
export interface ListParams {
  filter?: string;
  top?: number;
  skip?: number;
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
const DEFAULT_API_VERSION = "2022-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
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

interface RawResponse {
  status: number;
  ok: boolean;
  body: unknown;
  etag: string | null;
}

/**
 * Typed client for the Azure API Management OpenID Connect Provider API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "sub", resourceGroupName: "rg", serviceName: "apim" });
 * const providers = await client.listByService();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serviceName = options.serviceName;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Absolute URL for a templated path with `{name}` placeholders. */
  buildUrl(path: string, params: Record<string, string>, query?: Record<string, QueryValue>): URL {
    let resolved = path;
    for (const [key, value] of Object.entries(params)) {
      resolved = resolved.split(`{${key}}`).join(segment(value, key));
    }
    if (resolved.includes("{")) {
      throw new Error(`Unresolved path parameter in ${path}`);
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private scope(): Record<string, string> {
    return {
      subscriptionId: this.subscriptionId,
      resourceGroupName: this.resourceGroupName,
      serviceName: this.serviceName,
    };
  }

  /** `GET` collection — lists all OpenID Connect providers of the service. */
  async listByService(
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderCollection> {
    const raw = await this.request("GET", COLLECTION_PATH, this.scope(), {
      "$filter": params.filter,
      "$top": params.top,
      "$skip": params.skip,
    }, undefined, options);
    return (raw.body ?? {}) as OpenIdConnectProviderCollection;
  }

  /** `HEAD` entity — returns the current `ETag` of a provider, if any. */
  async getEntityTag(opid: string, options: RequestOptions = {}): Promise<string | null> {
    const raw = await this.request("HEAD", ENTITY_PATH, { ...this.scope(), opid }, {}, undefined, options);
    return raw.etag;
  }

  /** `GET` entity — reads a provider without secrets. */
  async get(opid: string, options: RequestOptions = {}): Promise<OpenIdConnectProviderContract> {
    const raw = await this.request("GET", ENTITY_PATH, { ...this.scope(), opid }, {}, undefined, options);
    return (raw.body ?? {}) as OpenIdConnectProviderContract;
  }

  /** `PUT` entity — creates or replaces a provider. */
  async createOrUpdate(
    opid: string,
    body: OpenIdConnectProviderCreateContract,
    ifMatch?: string,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    const raw = await this.request(
      "PUT",
      ENTITY_PATH,
      { ...this.scope(), opid },
      {},
      body,
      options,
      ifMatch ? { "If-Match": ifMatch } : {}
    );
    return (raw.body ?? {}) as OpenIdConnectProviderContract;
  }

  /** `PATCH` entity — updates a provider. */
  async update(
    opid: string,
    body: OpenIdConnectProviderUpdateContract,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    const raw = await this.request(
      "PATCH",
      ENTITY_PATH,
      { ...this.scope(), opid },
      {},
      body,
      options,
      { "If-Match": ifMatch }
    );
    return (raw.body ?? {}) as OpenIdConnectProviderContract;
  }

  /** `DELETE` entity — removes a provider. */
  async delete(opid: string, ifMatch: string, options: RequestOptions = {}): Promise<void> {
    await this.request("DELETE", ENTITY_PATH, { ...this.scope(), opid }, {}, undefined, options, {
      "If-Match": ifMatch,
    });
  }

  /** `POST` action — reads the client secret of a provider. */
  async listSecrets(opid: string, options: RequestOptions = {}): Promise<ClientSecretContract> {
    const raw = await this.request(
      "POST",
      `${ENTITY_PATH}/listSecrets`,
      { ...this.scope(), opid },
      {},
      undefined,
      options
    );
    return (raw.body ?? {}) as ClientSecretContract;
  }

  private async request(
    method: string,
    path: string,
    params: Record<string, string>,
    query: Record<string, QueryValue>,
    body?: unknown,
    options: RequestOptions = {},
    extraHeaders: Record<string, string> = {}
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, params, query);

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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        const etag = response.headers.get("ETag");

        if (response.ok) {
          return { status: response.status, ok: true, body: parsed, etag };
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
export function createClient(options: ClientOptions): OrchidClient {
  return new OrchidClient(options);
}
