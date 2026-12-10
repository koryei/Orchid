/**
 * Zero-dependency TypeScript SDK for the Azure API Management OpenID Connect
 * Provider API (`2021-04-01-preview`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PROVIDERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders";
const PROVIDER = `${PROVIDERS}/{opid}`;
const PROVIDER_SECRETS = `${PROVIDER}/listSecrets`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PROVIDERS, operationId: "OpenIdConnectProvider_ListByService" },
  { method: "HEAD", path: PROVIDER, operationId: "OpenIdConnectProvider_GetEntityTag" },
  { method: "GET", path: PROVIDER, operationId: "OpenIdConnectProvider_Get" },
  { method: "PUT", path: PROVIDER, operationId: "OpenIdConnectProvider_CreateOrUpdate" },
  { method: "PATCH", path: PROVIDER, operationId: "OpenIdConnectProvider_Update" },
  { method: "DELETE", path: PROVIDER, operationId: "OpenIdConnectProvider_Delete" },
  { method: "POST", path: PROVIDER_SECRETS, operationId: "OpenIdConnectProvider_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path template variables, e.g. `{ opid: "provider-1" }`. */
export type PathParams = Readonly<Record<string, string>>;

/** OpenID Connect Provider properties as returned by the service. */
export interface OpenIdConnectProviderProperties {
  readonly displayName?: string;
  readonly clientId?: string;
  readonly clientSecret?: string;
  readonly metadataEndpoint?: string;
  readonly description?: string;
  readonly [key: string]: unknown;
}

/** OpenID Connect Provider entity. */
export interface OpenIdConnectProviderContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: OpenIdConnectProviderProperties;
  readonly [key: string]: unknown;
}

/** Paged collection of OpenID Connect Providers. */
export interface OpenIdConnectProviderCollection {
  readonly value?: readonly OpenIdConnectProviderContract[];
  readonly nextLink?: string;
  readonly [key: string]: unknown;
}

/** Client secret payload returned by `listSecrets`. */
export interface ClientSecretContract {
  readonly clientSecret?: string;
  readonly [key: string]: unknown;
}

/** Error payload returned by the Azure resource manager. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
  readonly [key: string]: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value (default `2021-04-01-preview`). */
  apiVersion?: string;
  /** Subscription id applied to every path that needs one. */
  subscriptionId?: string;
  /** Bearer token, or a provider invoked per request (OAuth refresh friendly). */
  accessToken?: string | (() => string | Promise<string>);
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

/** Shared path parameters for every OpenID Connect Provider operation. */
export interface ProviderScope {
  subscriptionId?: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Scope plus the provider identifier. */
export interface ProviderIdScope extends ProviderScope {
  opid: string;
}

/** Parameters of `OpenIdConnectProvider_ListByService`. */
export interface ListProvidersParams extends ProviderScope {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Conditional request headers accepted by write operations. */
export interface ConditionalHeaders {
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

interface RawResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const TEMPLATE_VAR = /\{([^}]+)\}/g;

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
 * Typed client for the Azure API Management OpenID Connect Provider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId: sub });
 * const providers = await client.listOpenIdConnectProviders({ resourceGroupName: rg, serviceName: svc });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand a path template and attach query parameters. */
  buildUrl(path: string, pathParams: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const expanded = path.replace(TEMPLATE_VAR, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(value);
    });
    const url = new URL(`${base}${expanded.startsWith("/") ? expanded : `/${expanded}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` openidConnectProviders — lists every OpenID Connect Provider of a service. */
  async listOpenIdConnectProviders(
    params: ListProvidersParams,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderCollection> {
    const raw = await this.send("GET", PROVIDERS, this.scope(params), {
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
      signal: options.signal,
    });
    return raw.data as OpenIdConnectProviderCollection;
  }

  /** `HEAD` openidConnectProviders/{opid} — returns the entity ETag. */
  async getOpenIdConnectProviderEntityTag(
    params: ProviderIdScope,
    options: RequestOptions = {}
  ): Promise<string> {
    const raw = await this.send("HEAD", PROVIDER, this.providerScope(params), {
      signal: options.signal,
    });
    return raw.headers.get("ETag") ?? "";
  }

  /** `GET` openidConnectProviders/{opid} — fetches one provider without secrets. */
  async getOpenIdConnectProvider(
    params: ProviderIdScope,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    const raw = await this.send("GET", PROVIDER, this.providerScope(params), {
      signal: options.signal,
    });
    return raw.data as OpenIdConnectProviderContract;
  }

  /** `PUT` openidConnectProviders/{opid} — creates or replaces a provider. */
  async createOrUpdateOpenIdConnectProvider(
    params: ProviderIdScope & ConditionalHeaders,
    body: OpenIdConnectProviderContract,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    const raw = await this.send("PUT", PROVIDER, this.providerScope(params), {
      body,
      headers: conditional(params.ifMatch),
      signal: options.signal,
    });
    return raw.data as OpenIdConnectProviderContract;
  }

  /** `PATCH` openidConnectProviders/{opid} — updates an existing provider. */
  async updateOpenIdConnectProvider(
    params: ProviderIdScope & Required<ConditionalHeaders>,
    body: OpenIdConnectProviderContract,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    const raw = await this.send("PATCH", PROVIDER, this.providerScope(params), {
      body,
      headers: conditional(params.ifMatch),
      signal: options.signal,
    });
    return raw.data as OpenIdConnectProviderContract;
  }

  /** `DELETE` openidConnectProviders/{opid} — removes a provider. */
  async deleteOpenIdConnectProvider(
    params: ProviderIdScope & Required<ConditionalHeaders>,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", PROVIDER, this.providerScope(params), {
      headers: conditional(params.ifMatch),
      signal: options.signal,
    });
  }

  /** `POST` openidConnectProviders/{opid}/listSecrets — reads the client secret. */
  async listOpenIdConnectProviderSecrets(
    params: ProviderIdScope,
    options: RequestOptions = {}
  ): Promise<ClientSecretContract> {
    const raw = await this.send("POST", PROVIDER_SECRETS, this.providerScope(params), {
      signal: options.signal,
    });
    return raw.data as ClientSecretContract;
  }

  private scope(params: ProviderScope): PathParams {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("Missing subscriptionId");
    }
    return {
      subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private providerScope(params: ProviderIdScope): PathParams {
    return { ...this.scope(params), opid: params.opid };
  }

  private async send(
    method: string,
    path: string,
    pathParams: PathParams,
    init: {
      query?: Record<string, QueryValue>;
      headers?: Record<string, string>;
      body?: unknown;
      signal?: AbortSignal;
    }
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, pathParams, init.query ?? {});
    const token =
      typeof this.accessToken === "function" ? await this.accessToken() : this.accessToken;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        let payload: string | undefined;
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const data = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, data);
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
        init.signal?.removeEventListener("abort", forwardAbort);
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

function conditional(ifMatch: string | undefined): Record<string, string> {
  return ifMatch === undefined ? {} : { "If-Match": ifMatch };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
