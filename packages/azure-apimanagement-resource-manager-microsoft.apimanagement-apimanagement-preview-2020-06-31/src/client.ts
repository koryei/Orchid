/**
 * Zero-dependency TypeScript SDK for the Azure API Management OpenID Connect
 * Provider API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2020-06-31`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PROVIDERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/openidConnectProviders";
const PROVIDER_PATH = `${PROVIDERS_PATH}/{opid}`;
const PROVIDER_SECRETS_PATH = `${PROVIDER_PATH}/listSecrets`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PROVIDERS_PATH, operationId: "OpenIdConnectProvider_ListByService" },
  { method: "HEAD", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_GetEntityTag" },
  { method: "GET", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Get" },
  { method: "PUT", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_CreateOrUpdate" },
  { method: "PATCH", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Update" },
  { method: "DELETE", path: PROVIDER_PATH, operationId: "OpenIdConnectProvider_Delete" },
  { method: "POST", path: PROVIDER_SECRETS_PATH, operationId: "OpenIdConnectProvider_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or path parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an OpenAPI path template. */
export type PathParams = Record<string, string | number | boolean>;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Caller cancellation signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OpenIdConnectProviderClient}. */
export interface ClientOptions {
  /** Management-plane root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure subscription identifier used by every operation path. */
  subscriptionId: string;
  /** Resource group name used by every operation path. */
  resourceGroupName: string;
  /** API Management service name used by every operation path. */
  serviceName: string;
  /** Value of the mandatory `api-version` query parameter (default `2020-06-01-preview`). */
  apiVersion?: string;
  /** Static bearer token sent as `Authorization`. */
  accessToken?: string;
  /** Async token provider invoked before every attempt (OAuth refresh friendly). */
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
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

/** OpenID Connect Provider contract properties. */
export interface OpenIdConnectProviderContractProperties {
  /** Client ID of the developer portal application registered in the identity provider. */
  clientId: string;
  /** Client secret of the developer portal application. */
  clientSecret?: string;
  /** User-friendly name of the OpenID Connect Provider. */
  displayName?: string;
  /** Metadata endpoint URI of the identity provider. */
  metadataEndpoint?: string;
  /** Optional description of the OpenID Connect Provider. */
  description?: string;
}

/** OpenID Connect Provider details. */
export interface OpenIdConnectProviderContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: OpenIdConnectProviderContractProperties;
}

/** Parameters supplied to the Create OpenID Connect Provider operation. */
export interface OpenIdConnectProviderCreateContract {
  properties: OpenIdConnectProviderContractProperties;
}

/** Parameters supplied to the Update OpenID Connect Provider operation. */
export interface OpenIdConnectProviderUpdateContract {
  properties?: Partial<OpenIdConnectProviderContractProperties>;
}

/** Paged OpenID Connect Provider list representation. */
export interface OpenIdConnectProviderCollection {
  nextLink?: string;
  value?: OpenIdConnectProviderContract[];
}

/** Client secret details of an OpenID Connect Provider. */
export interface ClientSecretContract {
  clientSecret?: string;
}

/** Error field contract returned by the service. */
export interface ErrorFieldContract {
  code?: string;
  message?: string;
  target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  code?: string;
  details?: ErrorFieldContract[];
  message?: string;
}

/** Error response describing why the operation failed. */
export interface ErrorResponse {
  error?: ErrorBodyContract;
}

/** Entity state returned by the HEAD operation. */
export interface EntityTagResult {
  etag: string | null;
}

/** OData paging parameters shared by the collection operations. */
export interface PagedParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Parameters of the provider deletion operation. */
export interface DeleteProviderParams {
  /** ETag of the entity, `*` for an unconditional update. */
  ifMatch: string;
}

/** Error raised for non-2xx responses or malformed payloads. */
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
const DEFAULT_API_VERSION = "2020-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const PATH_PARAM_NAMES = ["subscriptionId", "resourceGroupName", "serviceName", "opid"] as const;

type PathParamName = (typeof PATH_PARAM_NAMES)[number];

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathValue(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

interface RequestSpec {
  pathParams?: Partial<Record<PathParamName, string | number | boolean>>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

interface AttemptResult {
  status: number;
  ok: boolean;
  headers: Headers;
  text: string;
}

/**
 * Typed client for the Azure API Management OpenID Connect Provider API.
 *
 * @example
 * const client = new OpenIdConnectProviderClient({ subscriptionId, resourceGroupName, serviceName, accessToken });
 * const providers = await client.listByService({ top: 10 });
 */
export class OpenIdConnectProviderClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly getAccessToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions) {
    if (!options.subscriptionId || !options.resourceGroupName || !options.serviceName) {
      throw new Error("subscriptionId, resourceGroupName and serviceName are required");
    }
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serviceName = options.serviceName;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(pathTemplate: string, pathParams?: RequestSpec["pathParams"], query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved: Record<PathParamName, string | number | boolean> = {
      subscriptionId: this.subscriptionId,
      resourceGroupName: this.resourceGroupName,
      serviceName: this.serviceName,
      opid: "",
    };
    for (const name of PATH_PARAM_NAMES) {
      const override = pathParams?.[name];
      if (override !== undefined) {
        resolved[name] = override;
      }
    }
    const rendered = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = resolved[key as PathParamName];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathValue(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = rendered.startsWith("/") ? rendered : `/${rendered}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const allQuery: Record<string, QueryValue> = { ...query, "api-version": this.apiVersion };
    for (const [key, value] of Object.entries(allQuery)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /openidConnectProviders` — lists all OpenID Connect Providers. */
  async listByService(params: PagedParams = {}, options: RequestOptions = {}): Promise<OpenIdConnectProviderCollection> {
    return this.request<OpenIdConnectProviderCollection>("GET", PROVIDERS_PATH, {
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
      signal: options.signal,
    });
  }

  /** `HEAD /openidConnectProviders/{opid}` — gets the entity state (ETag) of the provider. */
  async getEntityTag(opid: string, options: RequestOptions = {}): Promise<EntityTagResult> {
    const result = await this.send("HEAD", PROVIDER_PATH, { pathParams: { opid }, signal: options.signal });
    return { etag: result.headers.get("ETag") };
  }

  /** `GET /openidConnectProviders/{opid}` — gets a provider without secrets. */
  async get(opid: string, options: RequestOptions = {}): Promise<OpenIdConnectProviderContract> {
    return this.request<OpenIdConnectProviderContract>("GET", PROVIDER_PATH, {
      pathParams: { opid },
      signal: options.signal,
    });
  }

  /** `PUT /openidConnectProviders/{opid}` — creates or updates the provider. */
  async createOrUpdate(
    opid: string,
    body: OpenIdConnectProviderCreateContract,
    options: RequestOptions & { ifMatch?: string } = {}
  ): Promise<OpenIdConnectProviderContract> {
    const headers: Record<string, string> = {};
    if (options.ifMatch !== undefined) {
      headers["If-Match"] = options.ifMatch;
    }
    return this.request<OpenIdConnectProviderContract>("PUT", PROVIDER_PATH, {
      pathParams: { opid },
      body,
      headers,
      signal: options.signal,
    });
  }

  /** `PATCH /openidConnectProviders/{opid}` — updates the specific provider. */
  async update(
    opid: string,
    body: OpenIdConnectProviderUpdateContract,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<OpenIdConnectProviderContract> {
    return this.request<OpenIdConnectProviderContract>("PATCH", PROVIDER_PATH, {
      pathParams: { opid },
      body,
      headers: { "If-Match": ifMatch },
      signal: options.signal,
    });
  }

  /** `DELETE /openidConnectProviders/{opid}` — deletes the provider. */
  async delete(opid: string, params: DeleteProviderParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", PROVIDER_PATH, {
      pathParams: { opid },
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `POST /openidConnectProviders/{opid}/listSecrets` — gets the client secret details. */
  async listSecrets(opid: string, options: RequestOptions = {}): Promise<ClientSecretContract> {
    return this.request<ClientSecretContract>("POST", PROVIDER_SECRETS_PATH, {
      pathParams: { opid },
      signal: options.signal,
    });
  }

  private async request<T>(method: string, pathTemplate: string, spec: RequestSpec): Promise<T> {
    const result = await this.send(method, pathTemplate, spec);
    const parsed = parseBody(result.text, result.ok, result.status);
    if (!result.ok) {
      throw new ApiError(`HTTP ${result.status} for ${method} ${pathTemplate}`, result.status, parsed);
    }
    return parsed as T;
  }

  private async send(method: string, pathTemplate: string, spec: RequestSpec): Promise<AttemptResult> {
    const url = this.buildUrl(pathTemplate, spec.pathParams, spec.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = this.getAccessToken ? await this.getAccessToken() : this.accessToken;
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(token.startsWith("Bearer ") ? token : `Bearer ${token}`));
        }
        let payload: string | undefined;
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(spec.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = method === "HEAD" ? "" : await response.text();
        if (response.ok) {
          return { status: response.status, ok: true, headers: response.headers, text };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        return { status: response.status, ok: false, headers: response.headers, text };
      } catch (error) {
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        spec.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OpenIdConnectProviderClient(options)`. */
export function createClient(options: ClientOptions): OpenIdConnectProviderClient {
  return new OpenIdConnectProviderClient(options);
}
