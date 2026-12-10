/**
 * Zero-dependency TypeScript SDK for the Azure API Management Subscription
 * resource manager API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-18`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Root of the Subscription resource collection. */
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}";
/** Collection of Subscription entities of one API Management service. */
const SUBSCRIPTIONS_PATH = `${SERVICE_PATH}/subscriptions`;
/** A single Subscription entity. */
const SUBSCRIPTION_PATH = `${SUBSCRIPTIONS_PATH}/{sid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTIONS_PATH, operationId: "Subscription_List" },
  { method: "HEAD", path: SUBSCRIPTION_PATH, operationId: "Subscription_GetEntityTag" },
  { method: "GET", path: SUBSCRIPTION_PATH, operationId: "Subscription_Get" },
  { method: "PUT", path: SUBSCRIPTION_PATH, operationId: "Subscription_CreateOrUpdate" },
  { method: "PATCH", path: SUBSCRIPTION_PATH, operationId: "Subscription_Update" },
  { method: "DELETE", path: SUBSCRIPTION_PATH, operationId: "Subscription_Delete" },
  {
    method: "POST",
    path: `${SUBSCRIPTION_PATH}/regeneratePrimaryKey`,
    operationId: "Subscription_RegeneratePrimaryKey",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION_PATH}/regenerateSecondaryKey`,
    operationId: "Subscription_RegenerateSecondaryKey",
  },
  { method: "POST", path: `${SUBSCRIPTION_PATH}/listSecrets`, operationId: "Subscription_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Azure resource coordinates shared by every operation. */
export interface ScopeParams {
  /** Subscription id of the Azure account. */
  subscriptionId: string;
  /** Resource group containing the API Management service. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
}

/** Scope parameters plus the Subscription entity id (`sid`). */
export interface SubscriptionParams extends ScopeParams {
  /** Subscription entity identifier. */
  sid: string;
}

/** Optional OData paging/filter parameters of `Subscription_List`. */
export interface ListSubscriptionsParams extends ScopeParams {
  /** OData `$filter` expression. */
  filter?: string;
  /** OData `$top` page size. */
  top?: number;
  /** OData `$skip` offset. */
  skip?: number;
}

/** State-change notification options shared by write operations. */
export interface StateChangeOptions {
  /** Send the state change notification e-mail (`notify`). */
  notify?: boolean;
  /** Portal application type (`appType`). */
  appType?: string;
}

/** Options of `Subscription_CreateOrUpdate`. */
export interface CreateOrUpdateOptions extends StateChangeOptions {
  /** `If-Match` ETag, optional for create. */
  ifMatch?: string;
}

/** Options of `Subscription_Update` and `Subscription_Delete`. */
export interface MutationOptions extends StateChangeOptions {
  /** `If-Match` ETag, required for update and delete. */
  ifMatch?: string;
}

/** Contract describing one Subscription entity. */
export interface SubscriptionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly ownerId?: string;
    readonly scope?: string;
    readonly displayName?: string;
    readonly state?: string;
    readonly stateComment?: string;
    readonly createdDate?: string;
    readonly startDate?: string;
    readonly expirationDate?: string;
    readonly endDate?: string;
    readonly notificationDate?: string;
    readonly primaryKey?: string;
    readonly secondaryKey?: string;
    readonly userId?: string;
    readonly productId?: string;
    readonly allowTracing?: boolean;
  };
}

/** Paged collection of Subscription entities. */
export interface SubscriptionCollection {
  readonly value?: readonly SubscriptionContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Body of `Subscription_CreateOrUpdate`. */
export interface SubscriptionCreateParameters {
  readonly properties?: {
    readonly ownerId: string;
    readonly scope: string;
    readonly displayName?: string;
    readonly primaryKey?: string;
    readonly secondaryKey?: string;
    readonly stateComment?: string;
    readonly allowTracing?: boolean;
  };
}

/** Body of `Subscription_Update`. */
export interface SubscriptionUpdateParameters {
  readonly properties?: {
    readonly ownerId?: string;
    readonly scope?: string;
    readonly displayName?: string;
    readonly primaryKey?: string;
    readonly secondaryKey?: string;
    readonly stateComment?: string;
    readonly allowTracing?: boolean;
    readonly expirationDate?: string;
  };
}

/** Subscription keys returned by `Subscription_ListSecrets`. */
export interface SubscriptionKeysContract {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Error payload of the API Management REST API. */
export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly details?: readonly { readonly code?: string; readonly message?: string }[];
  };
}

/** Outcome of an operation, including the response ETag header when present. */
export interface ApiResult<T> {
  readonly data: T;
  readonly etag: string | undefined;
  readonly status: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version, defaults to `2021-01-01-preview`. */
  apiVersion?: string;
  /** OAuth2 access token sent as `Authorization: Bearer <token>`. */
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
const DEFAULT_API_VERSION = "2021-01-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RawResponse {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

interface SendOptions {
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

/** Fill `{placeholder}` segments of an OpenAPI path template, percent-encoding values. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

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

function scopeOf(params: ScopeParams, sid?: string): Record<string, string> {
  const values: Record<string, string> = {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
  };
  if (sid !== undefined) {
    values["sid"] = sid;
  }
  return values;
}

function ifMatchHeader(ifMatch: string | undefined): Record<string, string> {
  return ifMatch === undefined ? {} : { "If-Match": ifMatch };
}

function toResult<T>(response: RawResponse): ApiResult<T> {
  return {
    data: response.data as T,
    etag: response.headers.get("ETag") ?? undefined,
    status: response.status,
  };
}

/**
 * Typed client for the Azure API Management Subscription API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listSubscriptions({ subscriptionId, resourceGroupName, serviceName });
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

  /** `GET /subscriptions` — list every Subscription of the service instance. */
  async listSubscriptions(
    params: ListSubscriptionsParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
    const path = fillPath(SUBSCRIPTIONS_PATH, scopeOf(params));
    const query = { $filter: params.filter, $top: params.top, $skip: params.skip };
    const response = await this.send("GET", path, query, {}, options);
    return (response.data ?? {}) as SubscriptionCollection;
  }

  /** `HEAD /subscriptions/{sid}` — read the current ETag of a Subscription. */
  async getSubscriptionEntityTag(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<string | undefined> {
    const path = fillPath(SUBSCRIPTION_PATH, scopeOf(params, params.sid));
    const response = await this.send("HEAD", path, {}, {}, options);
    return response.headers.get("ETag") ?? undefined;
  }

  /** `GET /subscriptions/{sid}` — read one Subscription entity. */
  async getSubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApiResult<SubscriptionContract>> {
    const path = fillPath(SUBSCRIPTION_PATH, scopeOf(params, params.sid));
    const response = await this.send("GET", path, {}, {}, options);
    return toResult<SubscriptionContract>(response);
  }

  /** `PUT /subscriptions/{sid}` — create or update a Subscription. */
  async createOrUpdateSubscription(
    params: SubscriptionParams,
    body: SubscriptionCreateParameters,
    callOptions: CreateOrUpdateOptions = {},
    options: RequestOptions = {}
  ): Promise<ApiResult<SubscriptionContract>> {
    const path = fillPath(SUBSCRIPTION_PATH, scopeOf(params, params.sid));
    const response = await this.send(
      "PUT",
      path,
      { notify: callOptions.notify, appType: callOptions.appType },
      { body, headers: ifMatchHeader(callOptions.ifMatch) },
      options
    );
    return toResult<SubscriptionContract>(response);
  }

  /** `PATCH /subscriptions/{sid}` — update the details of a Subscription. */
  async updateSubscription(
    params: SubscriptionParams,
    body: SubscriptionUpdateParameters,
    callOptions: MutationOptions = {},
    options: RequestOptions = {}
  ): Promise<ApiResult<SubscriptionContract>> {
    const path = fillPath(SUBSCRIPTION_PATH, scopeOf(params, params.sid));
    const response = await this.send(
      "PATCH",
      path,
      { notify: callOptions.notify, appType: callOptions.appType },
      { body, headers: ifMatchHeader(callOptions.ifMatch) },
      options
    );
    return toResult<SubscriptionContract>(response);
  }

  /** `DELETE /subscriptions/{sid}` — delete a Subscription. */
  async deleteSubscription(
    params: SubscriptionParams,
    callOptions: MutationOptions = {},
    options: RequestOptions = {}
  ): Promise<ApiResult<undefined>> {
    const path = fillPath(SUBSCRIPTION_PATH, scopeOf(params, params.sid));
    const response = await this.send(
      "DELETE",
      path,
      {},
      { headers: ifMatchHeader(callOptions.ifMatch) },
      options
    );
    return toResult<undefined>(response);
  }

  /** `POST /subscriptions/{sid}/regeneratePrimaryKey` — regenerate the primary key. */
  async regeneratePrimaryKey(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApiResult<undefined>> {
    const path = fillPath(`${SUBSCRIPTION_PATH}/regeneratePrimaryKey`, scopeOf(params, params.sid));
    const response = await this.send("POST", path, {}, {}, options);
    return toResult<undefined>(response);
  }

  /** `POST /subscriptions/{sid}/regenerateSecondaryKey` — regenerate the secondary key. */
  async regenerateSecondaryKey(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApiResult<undefined>> {
    const path = fillPath(`${SUBSCRIPTION_PATH}/regenerateSecondaryKey`, scopeOf(params, params.sid));
    const response = await this.send("POST", path, {}, {}, options);
    return toResult<undefined>(response);
  }

  /** `POST /subscriptions/{sid}/listSecrets` — read the Subscription keys. */
  async listSubscriptionSecrets(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApiResult<SubscriptionKeysContract>> {
    const path = fillPath(`${SUBSCRIPTION_PATH}/listSecrets`, scopeOf(params, params.sid));
    const response = await this.send("POST", path, {}, {}, options);
    return toResult<SubscriptionKeysContract>(response);
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    sendOptions: SendOptions,
    options: RequestOptions
  ): Promise<RawResponse> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        for (const [key, value] of Object.entries(sendOptions.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (sendOptions.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(sendOptions.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = method === "HEAD" ? "" : await response.text();
        const parsed = parseBody(text, response.ok);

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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
