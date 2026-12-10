/**
 * Zero-dependency TypeScript SDK for the Azure API Management Subscription API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-13`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUBSCRIPTIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";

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

/** JSON object accepted as a request body. */
export type JsonObject = Record<string, unknown>;

/** Properties of an API Management subscription. */
export interface SubscriptionContractProperties {
  readonly ownerId?: string;
  readonly scope?: string;
  readonly displayName?: string;
  readonly state?: string;
  readonly createdDate?: string;
  readonly startDate?: string;
  readonly expirationDate?: string;
  readonly endDate?: string;
  readonly notificationDate?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly stateComment?: string;
  readonly allowTracing?: boolean;
}

/** A subscription entity. */
export interface SubscriptionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: SubscriptionContractProperties;
}

/** Paged collection of subscriptions. */
export interface SubscriptionCollection {
  readonly value?: readonly SubscriptionContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Primary/secondary subscription keys. */
export interface SubscriptionKeysContract {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Create payload for `PUT` on a subscription. */
export interface SubscriptionCreateParameters {
  readonly properties?: SubscriptionContractProperties;
}

/** Update payload for `PATCH` on a subscription. */
export interface SubscriptionUpdateParameters {
  readonly properties?: SubscriptionContractProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** API version query value (defaults to `2019-12-01-preview`). */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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

/** Result envelope returned by every SDK method. */
export interface ApiResponse<T> {
  readonly data: T;
  readonly status: number;
  readonly headers: Headers;
  readonly etag: string | null;
}

/** Path parameters shared by every subscription operation. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Path parameters identifying a single subscription. */
export interface SubscriptionParams extends ServiceParams {
  readonly sid: string;
}

/** Parameters accepted by {@link OrchidClient.listSubscriptions}. */
export interface ListSubscriptionsParams extends ServiceParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Parameters accepted by {@link OrchidClient.getSubscriptionEntityTag}. */
export type GetEntityTagParams = SubscriptionParams;

/** Parameters accepted by {@link OrchidClient.getSubscription}. */
export type GetSubscriptionParams = SubscriptionParams;

/** Parameters accepted by {@link OrchidClient.createOrUpdateSubscription}. */
export interface CreateOrUpdateSubscriptionParams extends SubscriptionParams {
  readonly body: JsonObject;
  readonly notify?: boolean;
  readonly ifMatch?: string;
}

/** Parameters accepted by {@link OrchidClient.updateSubscription}. */
export interface UpdateSubscriptionParams extends SubscriptionParams {
  readonly body: JsonObject;
  readonly ifMatch: string;
  readonly notify?: boolean;
}

/** Parameters accepted by {@link OrchidClient.deleteSubscription}. */
export interface DeleteSubscriptionParams extends SubscriptionParams {
  readonly ifMatch: string;
}

/** Parameters accepted by the key regeneration and secret operations. */
export type SubscriptionKeyParams = SubscriptionParams;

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
const DEFAULT_API_VERSION = "2019-12-01-preview";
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

interface PathParams {
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly serviceName?: string;
  readonly sid?: string;
}

function fillPath(template: string, params: PathParams): string {
  const values: Readonly<Record<string, string | undefined>> = {
    subscriptionId: params.subscriptionId,
    resourceGroupName: params.resourceGroupName,
    serviceName: params.serviceName,
    sid: params.sid,
  };
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

interface RequestInit2 {
  readonly pathParams: PathParams;
  readonly query?: Record<string, QueryValue>;
  readonly body?: JsonObject;
  readonly headers?: Record<string, string | undefined>;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the Azure API Management Subscription API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.listSubscriptions({
 *   subscriptionId: "0000",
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

  /** `GET /subscriptions` — list every subscription of the service instance. */
  async listSubscriptions(
    params: ListSubscriptionsParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<SubscriptionCollection>> {
    return this.request<SubscriptionCollection>("GET", SUBSCRIPTIONS_PATH, {
      pathParams: params,
      query: { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      signal: options.signal,
    });
  }

  /** `HEAD /subscriptions/{sid}` — entity state (ETag) of a subscription. */
  async getSubscriptionEntityTag(
    params: GetEntityTagParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<undefined>> {
    return this.request<undefined>("HEAD", SUBSCRIPTION_PATH, {
      pathParams: params,
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{sid}` — read a subscription entity. */
  async getSubscription(
    params: GetSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<SubscriptionContract>> {
    return this.request<SubscriptionContract>("GET", SUBSCRIPTION_PATH, {
      pathParams: params,
      signal: options.signal,
    });
  }

  /** `PUT /subscriptions/{sid}` — create or update a subscription. */
  async createOrUpdateSubscription(
    params: CreateOrUpdateSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<SubscriptionContract>> {
    return this.request<SubscriptionContract>("PUT", SUBSCRIPTION_PATH, {
      pathParams: params,
      query: { notify: params.notify },
      body: params.body,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `PATCH /subscriptions/{sid}` — update subscription details. */
  async updateSubscription(
    params: UpdateSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<undefined>> {
    return this.request<undefined>("PATCH", SUBSCRIPTION_PATH, {
      pathParams: params,
      query: { notify: params.notify },
      body: params.body,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `DELETE /subscriptions/{sid}` — delete a subscription. */
  async deleteSubscription(
    params: DeleteSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<undefined>> {
    return this.request<undefined>("DELETE", SUBSCRIPTION_PATH, {
      pathParams: params,
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{sid}/regeneratePrimaryKey` — regenerate the primary key. */
  async regeneratePrimaryKey(
    params: SubscriptionKeyParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<undefined>> {
    return this.request<undefined>("POST", `${SUBSCRIPTION_PATH}/regeneratePrimaryKey`, {
      pathParams: params,
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{sid}/regenerateSecondaryKey` — regenerate the secondary key. */
  async regenerateSecondaryKey(
    params: SubscriptionKeyParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<undefined>> {
    return this.request<undefined>("POST", `${SUBSCRIPTION_PATH}/regenerateSecondaryKey`, {
      pathParams: params,
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{sid}/listSecrets` — fetch subscription keys. */
  async listSecrets(
    params: SubscriptionKeyParams,
    options: RequestOptions = {}
  ): Promise<ApiResponse<SubscriptionKeysContract>> {
    return this.request<SubscriptionKeysContract>("POST", `${SUBSCRIPTION_PATH}/listSecrets`, {
      pathParams: params,
      signal: options.signal,
    });
  }

  private async request<T>(method: string, pathTemplate: string, init: RequestInit2): Promise<ApiResponse<T>> {
    const path = fillPath(pathTemplate, init.pathParams);
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...(init.query ?? {}) });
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
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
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
          return {
            data: parsed as T,
            status: response.status,
            headers: response.headers,
            etag: response.headers.get("ETag"),
          };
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
