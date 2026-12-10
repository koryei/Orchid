/**
 * Zero-dependency TypeScript SDK for the Azure API Management Authorization
 * Providers API (`Microsoft.ApiManagement` 2022-04-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PROVIDER = `${SERVICE}/authorizationProviders/{authorizationProviderId}`;
const AUTHORIZATION = `${PROVIDER}/authorizations/{authorizationId}`;
const ACCESS_POLICY = `${AUTHORIZATION}/accessPolicies/{authorizationAccessPolicyId}`;

/** Path templates of every operation in the OpenAPI document. */
const PATHS = {
  providerList: `${SERVICE}/authorizationProviders`,
  providerItem: PROVIDER,
  authorizationList: `${PROVIDER}/authorizations`,
  authorizationItem: AUTHORIZATION,
  loginLinks: `${AUTHORIZATION}/getLoginLinks`,
  accessPolicyList: `${AUTHORIZATION}/accessPolicies`,
  accessPolicyItem: ACCESS_POLICY,
} as const;

/** 100% of the operations defined in the OpenAPI document (13 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PATHS.providerList, operationId: "AuthorizationProvider_ListByService" },
  { method: "GET", path: PATHS.providerItem, operationId: "AuthorizationProvider_Get" },
  { method: "PUT", path: PATHS.providerItem, operationId: "AuthorizationProvider_CreateOrUpdate" },
  { method: "DELETE", path: PATHS.providerItem, operationId: "AuthorizationProvider_Delete" },
  {
    method: "GET",
    path: PATHS.authorizationList,
    operationId: "Authorization_ListByAuthorizationProvider",
  },
  { method: "GET", path: PATHS.authorizationItem, operationId: "Authorization_Get" },
  { method: "PUT", path: PATHS.authorizationItem, operationId: "Authorization_CreateOrUpdate" },
  { method: "DELETE", path: PATHS.authorizationItem, operationId: "Authorization_Delete" },
  { method: "POST", path: PATHS.loginLinks, operationId: "AuthorizationLoginLinks_Post" },
  {
    method: "GET",
    path: PATHS.accessPolicyList,
    operationId: "AuthorizationAccessPolicy_ListByAuthorization",
  },
  { method: "GET", path: PATHS.accessPolicyItem, operationId: "AuthorizationAccessPolicy_Get" },
  {
    method: "PUT",
    path: PATHS.accessPolicyItem,
    operationId: "AuthorizationAccessPolicy_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: PATHS.accessPolicyItem,
    operationId: "AuthorizationAccessPolicy_Delete",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** HTTP verbs used by the OpenAPI document. */
export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON request/response payload. */
export type JsonBody = Readonly<Record<string, unknown>>;

/** Path parameters identifying an API Management service. */
export interface ServicePath {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Path parameters identifying one authorization provider. */
export interface AuthorizationProviderPath extends ServicePath {
  authorizationProviderId: string;
}

/** Path parameters identifying one authorization. */
export interface AuthorizationPath extends AuthorizationProviderPath {
  authorizationId: string;
}

/** Path parameters identifying one authorization access policy. */
export interface AuthorizationAccessPolicyPath extends AuthorizationPath {
  authorizationAccessPolicyId: string;
}

/** OData paging/filtering parameters shared by the list operations. */
export interface ListParams {
  /** OData `$filter` expression, e.g. `name eq 'contoso'`. */
  filter?: string;
  /** Maximum number of records to return (`$top`). */
  top?: number;
  /** Number of records to skip (`$skip`). */
  skip?: number;
}

/** Optional conditional-request headers used by mutating operations. */
export interface EntityOptions {
  /** `If-Match` entity tag for optimistic concurrency. */
  ifMatch?: string;
  /** Caller abort signal. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management plane root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** API version query value, defaults to `2022-04-01-preview`. */
  apiVersion?: string;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_TOKEN = /\{([A-Za-z0-9_]+)\}/g;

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

/** Substitute `{name}` placeholders with URL-encoded path parameter values. */
export function expandPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(PATH_TOKEN, (_match: string, name: string): string => {
    const value = params[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function toQuery(params: ListParams | undefined, apiVersion: string): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = { "api-version": apiVersion };
  if (params?.filter !== undefined) {
    query["$filter"] = params.filter;
  }
  if (params?.top !== undefined) {
    query["$top"] = params.top;
  }
  if (params?.skip !== undefined) {
    query["$skip"] = params.skip;
  }
  return query;
}

/**
 * Typed client for the Azure API Management Authorization Providers API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const providers = await client.authorizationProviderListByService({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `GET .../authorizationProviders` — list authorization providers. */
  async authorizationProviderListByService(
    path: ServicePath,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      expandPath(PATHS.providerList, { ...path }),
      toQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../authorizationProviders/{authorizationProviderId}` — get one provider. */
  async authorizationProviderGet(
    path: AuthorizationProviderPath,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      expandPath(PATHS.providerItem, { ...path }),
      toQuery(undefined, this.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../authorizationProviders/{authorizationProviderId}` — create or update. */
  async authorizationProviderCreateOrUpdate(
    path: AuthorizationProviderPath,
    body: JsonBody,
    options: EntityOptions = {}
  ): Promise<unknown> {
    return this.request(
      "PUT",
      expandPath(PATHS.providerItem, { ...path }),
      toQuery(undefined, this.apiVersion),
      body,
      options
    );
  }

  /** `DELETE .../authorizationProviders/{authorizationProviderId}` — delete. */
  async authorizationProviderDelete(
    path: AuthorizationProviderPath,
    options: EntityOptions = {}
  ): Promise<void> {
    await this.request(
      "DELETE",
      expandPath(PATHS.providerItem, { ...path }),
      toQuery(undefined, this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../authorizations` — list authorizations of a provider. */
  async authorizationListByAuthorizationProvider(
    path: AuthorizationProviderPath,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      expandPath(PATHS.authorizationList, { ...path }),
      toQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../authorizations/{authorizationId}` — get one authorization. */
  async authorizationGet(path: AuthorizationPath, options: RequestOptions = {}): Promise<unknown> {
    return this.request(
      "GET",
      expandPath(PATHS.authorizationItem, { ...path }),
      toQuery(undefined, this.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../authorizations/{authorizationId}` — create or update. */
  async authorizationCreateOrUpdate(
    path: AuthorizationPath,
    body: JsonBody,
    options: EntityOptions = {}
  ): Promise<unknown> {
    return this.request(
      "PUT",
      expandPath(PATHS.authorizationItem, { ...path }),
      toQuery(undefined, this.apiVersion),
      body,
      options
    );
  }

  /** `DELETE .../authorizations/{authorizationId}` — delete. */
  async authorizationDelete(path: AuthorizationPath, options: EntityOptions = {}): Promise<void> {
    await this.request(
      "DELETE",
      expandPath(PATHS.authorizationItem, { ...path }),
      toQuery(undefined, this.apiVersion),
      undefined,
      options
    );
  }

  /** `POST .../authorizations/{authorizationId}/getLoginLinks` — login links. */
  async authorizationLoginLinksPost(
    path: AuthorizationPath,
    body: JsonBody,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "POST",
      expandPath(PATHS.loginLinks, { ...path }),
      toQuery(undefined, this.apiVersion),
      body,
      options
    );
  }

  /** `GET .../accessPolicies` — list access policies of an authorization. */
  async authorizationAccessPolicyListByAuthorization(
    path: AuthorizationPath,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      expandPath(PATHS.accessPolicyList, { ...path }),
      toQuery(params, this.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../accessPolicies/{authorizationAccessPolicyId}` — get one policy. */
  async authorizationAccessPolicyGet(
    path: AuthorizationAccessPolicyPath,
    options: RequestOptions = {}
  ): Promise<unknown> {
    return this.request(
      "GET",
      expandPath(PATHS.accessPolicyItem, { ...path }),
      toQuery(undefined, this.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../accessPolicies/{authorizationAccessPolicyId}` — create or update. */
  async authorizationAccessPolicyCreateOrUpdate(
    path: AuthorizationAccessPolicyPath,
    body: JsonBody,
    options: EntityOptions = {}
  ): Promise<unknown> {
    return this.request(
      "PUT",
      expandPath(PATHS.accessPolicyItem, { ...path }),
      toQuery(undefined, this.apiVersion),
      body,
      options
    );
  }

  /** `DELETE .../accessPolicies/{authorizationAccessPolicyId}` — delete. */
  async authorizationAccessPolicyDelete(
    path: AuthorizationAccessPolicyPath,
    options: EntityOptions = {}
  ): Promise<void> {
    await this.request(
      "DELETE",
      expandPath(PATHS.accessPolicyItem, { ...path }),
      toQuery(undefined, this.apiVersion),
      undefined,
      options
    );
  }

  private async request(
    method: HttpMethod,
    path: string,
    query: Record<string, QueryValue>,
    body: JsonBody | undefined,
    options: EntityOptions
  ): Promise<unknown> {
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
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
