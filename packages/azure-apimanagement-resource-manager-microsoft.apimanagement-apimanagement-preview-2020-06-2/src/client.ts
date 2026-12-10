/**
 * Zero-dependency TypeScript SDK for the Azure API Management Identity
 * Provider API (`2020-06-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Collection path shared by every Identity Provider operation. */
const SERVICE_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders";

/** Single Identity Provider path. */
const ITEM_ROOT = `${SERVICE_ROOT}/{identityProviderName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_ROOT, operationId: "IdentityProvider_ListByService" },
  { method: "HEAD", path: ITEM_ROOT, operationId: "IdentityProvider_GetEntityTag" },
  { method: "GET", path: ITEM_ROOT, operationId: "IdentityProvider_Get" },
  { method: "PUT", path: ITEM_ROOT, operationId: "IdentityProvider_CreateOrUpdate" },
  { method: "PATCH", path: ITEM_ROOT, operationId: "IdentityProvider_Update" },
  { method: "DELETE", path: ITEM_ROOT, operationId: "IdentityProvider_Delete" },
  { method: "POST", path: `${ITEM_ROOT}/listSecrets`, operationId: "IdentityProvider_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Configuration of one identity provider stored on the service. */
export interface IdentityProviderProperties {
  type?: string;
  clientId?: string;
  clientSecret?: string;
  allowedTenants?: readonly string[];
  authority?: string;
  signupPolicyName?: string;
  signinPolicyName?: string;
  profileEditingPolicyName?: string;
  passwordResetPolicyName?: string;
  [key: string]: unknown;
}

/** Identity Provider contract returned by the service. */
export interface IdentityProviderContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: IdentityProviderProperties;
  [key: string]: unknown;
}

/** Paged list of identity providers. */
export interface IdentityProviderList {
  value?: readonly IdentityProviderContract[];
  nextLink?: string;
  count?: number;
  [key: string]: unknown;
}

/** Create payload for `PUT` on a single identity provider. */
export interface IdentityProviderCreateContract {
  properties?: IdentityProviderProperties;
  [key: string]: unknown;
}

/** Update payload for `PATCH` on a single identity provider. */
export interface IdentityProviderUpdateParameters {
  properties?: IdentityProviderProperties;
  [key: string]: unknown;
}

/** Client secret payload returned by `listSecrets`. */
export interface ClientSecretContract {
  clientSecret?: string;
  [key: string]: unknown;
}

/** Azure resource scope addressed by every operation. */
export interface ScopeParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Scope plus the identity provider identifier. */
export interface IdentityProviderParams extends ScopeParams {
  identityProviderName: string;
}

/** Parameters of `IdentityProvider_ListByService`. */
export interface ListIdentityProvidersParams extends ScopeParams {
  filter?: string;
  top?: number;
  skip?: number;
  apiVersion?: string;
}

/** Parameters of the read-only single-provider operations. */
export interface GetIdentityProviderParams extends IdentityProviderParams {
  apiVersion?: string;
}

/** Parameters of `IdentityProvider_CreateOrUpdate`. */
export interface CreateOrUpdateIdentityProviderParams extends IdentityProviderParams {
  ifMatch?: string;
  body: IdentityProviderCreateContract;
  apiVersion?: string;
}

/** Parameters of `IdentityProvider_Update` (`If-Match` is mandatory). */
export interface UpdateIdentityProviderParams extends IdentityProviderParams {
  ifMatch: string;
  body: IdentityProviderUpdateParameters;
  apiVersion?: string;
}

/** Parameters of `IdentityProvider_Delete` (`If-Match` is mandatory). */
export interface DeleteIdentityProviderParams extends IdentityProviderParams {
  ifMatch: string;
  apiVersion?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query value. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization`. */
  accessToken?: string;
  /** Lazily resolved bearer token, takes precedence over `accessToken`. */
  getAccessToken?: () => string | Promise<string>;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2020-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Reject CRLF injection attempts in header values. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode a path parameter while blocking traversal attempts. */
export function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

interface RawResult {
  readonly status: number;
  readonly etag: string | undefined;
  readonly body: unknown;
}

function scopePathParams(scope: ScopeParams): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };
}

function itemPathParams(scope: IdentityProviderParams): Record<string, string> {
  return { ...scopePathParams(scope), identityProviderName: scope.identityProviderName };
}

/**
 * Typed client for the Azure API Management Identity Provider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const { value } = await client.listIdentityProviders({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly getAccessToken: (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string | number>,
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET` collection of identity providers configured on the service. */
  async listIdentityProviders(
    params: ListIdentityProvidersParams,
    options: RequestOptions = {}
  ): Promise<IdentityProviderList> {
    const result = await this.send(
      "GET",
      SERVICE_ROOT,
      scopePathParams(params),
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        $filter: params.filter,
        $top: params.top,
        $skip: params.skip,
      },
      undefined,
      options
    );
    return (result.body ?? {}) as IdentityProviderList;
  }

  /** `HEAD` entity tag of a single identity provider. */
  async getIdentityProviderEntityTag(
    params: GetIdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<string | undefined> {
    const result = await this.send(
      "HEAD",
      ITEM_ROOT,
      itemPathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return result.etag;
  }

  /** `GET` configuration details of a single identity provider. */
  async getIdentityProvider(
    params: GetIdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<IdentityProviderContract> {
    const result = await this.send(
      "GET",
      ITEM_ROOT,
      itemPathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return (result.body ?? {}) as IdentityProviderContract;
  }

  /** `PUT` creates or replaces an identity provider configuration. */
  async createOrUpdateIdentityProvider(
    params: CreateOrUpdateIdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<IdentityProviderContract> {
    const extraHeaders: Record<string, string> = { ...(options.headers ?? {}) };
    if (params.ifMatch !== undefined) {
      extraHeaders["If-Match"] = params.ifMatch;
    }
    const result = await this.send(
      "PUT",
      ITEM_ROOT,
      itemPathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      { ...options, headers: extraHeaders }
    );
    return (result.body ?? {}) as IdentityProviderContract;
  }

  /** `PATCH` updates an existing identity provider configuration. */
  async updateIdentityProvider(
    params: UpdateIdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<IdentityProviderContract> {
    const result = await this.send(
      "PATCH",
      ITEM_ROOT,
      itemPathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      { ...options, headers: { ...(options.headers ?? {}), "If-Match": params.ifMatch } }
    );
    return (result.body ?? {}) as IdentityProviderContract;
  }

  /** `DELETE` removes an identity provider configuration. */
  async deleteIdentityProvider(
    params: DeleteIdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send(
      "DELETE",
      ITEM_ROOT,
      itemPathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      { ...options, headers: { ...(options.headers ?? {}), "If-Match": params.ifMatch } }
    );
  }

  /** `POST` returns the client secret of the identity provider. */
  async listIdentityProviderSecrets(
    params: GetIdentityProviderParams,
    options: RequestOptions = {}
  ): Promise<ClientSecretContract> {
    const result = await this.send(
      "POST",
      `${ITEM_ROOT}/listSecrets`,
      itemPathParams(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return (result.body ?? {}) as ClientSecretContract;
  }

  private async send(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<RawResult> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown;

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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = this.getAccessToken ? await this.getAccessToken() : this.accessToken;
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url.toString(), {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = method === "HEAD" ? "" : await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return {
            status: response.status,
            etag: response.headers.get("ETag") ?? undefined,
            body: parsed,
          };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
        );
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
