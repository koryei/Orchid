/**
 * Zero-dependency TypeScript SDK for the Azure API Management Subscriptions API
 * (`apisguru-apis-azure.com-apimanagement-apimsubscriptions-2018-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** HTTP verbs used by the operations of this API. */
export type HttpMethod = "GET" | "HEAD" | "PUT" | "PATCH" | "DELETE" | "POST";

/** Path of the subscription collection. */
export const SUBSCRIPTIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";

/** Path of a single subscription entity. */
export const SUBSCRIPTION_PATH = `${SUBSCRIPTIONS_PATH}/{sid}`;

/** Path of the primary key regeneration operation. */
export const REGENERATE_PRIMARY_KEY_PATH = `${SUBSCRIPTION_PATH}/regeneratePrimaryKey`;

/** Path of the secondary key regeneration operation. */
export const REGENERATE_SECONDARY_KEY_PATH = `${SUBSCRIPTION_PATH}/regenerateSecondaryKey`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTIONS_PATH, operationId: "Subscription_List" },
  { method: "DELETE", path: SUBSCRIPTION_PATH, operationId: "Subscription_Delete" },
  { method: "GET", path: SUBSCRIPTION_PATH, operationId: "Subscription_Get" },
  { method: "HEAD", path: SUBSCRIPTION_PATH, operationId: "Subscription_GetEntityTag" },
  { method: "PATCH", path: SUBSCRIPTION_PATH, operationId: "Subscription_Update" },
  { method: "PUT", path: SUBSCRIPTION_PATH, operationId: "Subscription_CreateOrUpdate" },
  { method: "POST", path: REGENERATE_PRIMARY_KEY_PATH, operationId: "Subscription_RegeneratePrimaryKey" },
  { method: "POST", path: REGENERATE_SECONDARY_KEY_PATH, operationId: "Subscription_RegenerateSecondaryKey" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Subscription state values accepted by the service. */
export type SubscriptionState =
  | "suspended"
  | "active"
  | "expired"
  | "submitted"
  | "rejected"
  | "cancelled";

/** Properties of a Subscription contract. */
export interface SubscriptionProperties {
  /** Determines whether tracing is enabled. */
  readonly allowTracing?: boolean;
  /** Subscription creation date (read only). */
  readonly createdDate?: string;
  /** The name of the subscription, or null if it has no name. */
  readonly displayName?: string;
  /** Date when the subscription was cancelled or expired. */
  readonly endDate?: string;
  /** Subscription expiration date. */
  readonly expirationDate?: string;
  /** Upcoming subscription expiration notification date. */
  readonly notificationDate?: string;
  /** The user resource identifier of the subscription owner. */
  readonly ownerId?: string;
  /** Subscription primary key. */
  readonly primaryKey?: string;
  /** Scope like /products/{productId} or /apis or /apis/{apiId}. */
  readonly scope?: string;
  /** Subscription secondary key. */
  readonly secondaryKey?: string;
  /** Subscription activation date. */
  readonly startDate?: string;
  /** Subscription state. */
  readonly state?: SubscriptionState;
  /** Optional subscription comment added by an administrator. */
  readonly stateComment?: string;
}

/** Subscription details resource. */
export interface SubscriptionContract {
  /** Resource ID. */
  readonly id?: string;
  /** Resource name. */
  readonly name?: string;
  /** Resource type for API Management resource. */
  readonly type?: string;
  /** Subscription details. */
  readonly properties?: SubscriptionProperties;
}

/** Paged Subscriptions list representation. */
export interface SubscriptionList {
  /** Page values. */
  readonly value?: readonly SubscriptionContract[];
  /** Next page link if any. */
  readonly nextLink?: string;
}

/** Entity tag returned by the HEAD operation. */
export interface EntityTag {
  /** Current entity state version from the `ETag` response header. */
  readonly etag: string | undefined;
}

/** Details of an invalid field returned in a validation error. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly message?: string;
  readonly details?: readonly ErrorFieldContract[];
}

/** Error response describing why the operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Parameters shared by every operation. */
export interface RequestParams {
  /** Version of the API to be used with the client request. */
  readonly apiVersion?: string;
}

/** Parameters addressing the Subscription collection. */
export interface ServiceParams extends RequestParams {
  /** The name of the resource group. */
  readonly resourceGroupName: string;
  /** The name of the API Management service. */
  readonly serviceName: string;
}

/** Parameters of `Subscription_List`. */
export interface ListSubscriptionsParams extends ServiceParams {
  /** OData filter expression. */
  readonly filter?: string;
  /** Number of records to return (minimum 1). */
  readonly top?: number;
  /** Number of records to skip (minimum 0). */
  readonly skip?: number;
}

/** Parameters addressing one subscription entity. */
export interface SubscriptionIdParams extends ServiceParams {
  /** Subscription entity identifier. */
  readonly sid: string;
}

/** Parameters of `Subscription_Delete`. */
export interface DeleteSubscriptionParams extends SubscriptionIdParams {
  /** ETag of the entity, or `*` for an unconditional delete. */
  readonly ifMatch: string;
}

/** Parameters of `Subscription_Get` and `Subscription_GetEntityTag`. */
export type GetSubscriptionParams = SubscriptionIdParams;

/** Properties supplied when updating a subscription. */
export interface SubscriptionUpdateProperties {
  readonly allowTracing?: boolean;
  readonly displayName?: string;
  readonly expirationDate?: string;
  readonly ownerId?: string;
  readonly primaryKey?: string;
  readonly scope?: string;
  readonly secondaryKey?: string;
  readonly state?: SubscriptionState;
  readonly stateComment?: string;
}

/** Update parameters of a subscription. */
export interface SubscriptionUpdateContract {
  readonly properties?: SubscriptionUpdateProperties;
}

/** Properties supplied when creating a subscription. */
export interface SubscriptionCreateProperties {
  readonly allowTracing?: boolean;
  readonly displayName: string;
  readonly ownerId?: string;
  readonly primaryKey?: string;
  readonly scope: string;
  readonly secondaryKey?: string;
  readonly state?: SubscriptionState;
}

/** Create parameters of a subscription. */
export interface SubscriptionCreateContract {
  readonly properties?: SubscriptionCreateProperties;
}

/** Parameters of `Subscription_Update`. */
export interface UpdateSubscriptionParams extends SubscriptionIdParams {
  /** ETag of the entity, or `*` for an unconditional update. */
  readonly ifMatch: string;
  /** Whether to notify the subscription owner of the state change. */
  readonly notify?: boolean;
  /** Update parameters. */
  readonly body: SubscriptionUpdateContract;
}

/** Parameters of `Subscription_CreateOrUpdate`. */
export interface CreateOrUpdateSubscriptionParams extends SubscriptionIdParams {
  /** ETag of the entity, required only when updating an existing entity. */
  readonly ifMatch?: string;
  /** Whether to notify the subscription owner of the state change. */
  readonly notify?: boolean;
  /** Create parameters. */
  readonly body: SubscriptionCreateContract;
}

/** Parameters of the key regeneration operations. */
export type RegenerateKeyParams = SubscriptionIdParams;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  readonly baseUrl?: string;
  /** Azure subscription id used to fill `{subscriptionId}`. */
  readonly subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
  readonly accessToken?: string;
  /** Default `api-version` query value (default `2018-06-01-preview`). */
  readonly apiVersion?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  /** Caller abort signal forwarded to the request. */
  readonly signal?: AbortSignal;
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

/** Raw response data kept for header/status inspection. */
interface RawResult {
  readonly status: number;
  readonly etag: string | undefined;
  readonly data: unknown;
}

/** Extra request configuration of a single operation call. */
interface SendInit {
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";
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

function segment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Path parameter ${name} must not be empty`);
  }
  if (value.includes("..") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter ${name}: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure API Management Subscriptions API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const page = await client.subscriptionsList({ resourceGroupName: "rg1", serviceName: "apimService1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.accessToken = options.accessToken;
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

  /** Fill `{placeholder}` segments of an OpenAPI path template. */
  resolvePath(template: string, values: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match: string, key: string): string => {
      const value = values[key];
      return value === undefined ? match : segment(key, value);
    });
  }

  /** `GET .../subscriptions` (`Subscription_List`) - lists all subscriptions. */
  async subscriptionsList(
    params: ListSubscriptionsParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionList> {
    const path = this.resolvePath(SUBSCRIPTIONS_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    const result = await this.send(
      "GET",
      path,
      {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      options
    );
    return (result.data ?? {}) as SubscriptionList;
  }

  /** `DELETE .../subscriptions/{sid}` (`Subscription_Delete`) - deletes a subscription. */
  async subscriptionsDelete(
    params: DeleteSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send("DELETE", this.subscriptionPath(params), this.versionQuery(params), options, {
      headers: { "If-Match": params.ifMatch },
    });
  }

  /** `GET .../subscriptions/{sid}` (`Subscription_Get`) - gets one subscription entity. */
  async subscriptionsGet(
    params: GetSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionContract> {
    const result = await this.send(
      "GET",
      this.subscriptionPath(params),
      this.versionQuery(params),
      options
    );
    return (result.data ?? {}) as SubscriptionContract;
  }

  /** `HEAD .../subscriptions/{sid}` (`Subscription_GetEntityTag`) - reads the entity tag. */
  async subscriptionsGetEntityTag(
    params: GetSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<EntityTag> {
    const result = await this.send(
      "HEAD",
      this.subscriptionPath(params),
      this.versionQuery(params),
      options
    );
    return { etag: result.etag };
  }

  /** `PATCH .../subscriptions/{sid}` (`Subscription_Update`) - updates a subscription. */
  async subscriptionsUpdate(
    params: UpdateSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send(
      "PATCH",
      this.subscriptionPath(params),
      { notify: params.notify, "api-version": params.apiVersion ?? this.apiVersion },
      options,
      { body: params.body, headers: { "If-Match": params.ifMatch } }
    );
  }

  /** `PUT .../subscriptions/{sid}` (`Subscription_CreateOrUpdate`) - creates or updates a subscription. */
  async subscriptionsCreateOrUpdate(
    params: CreateOrUpdateSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionContract> {
    const headers: Record<string, string> = {};
    if (params.ifMatch !== undefined) {
      headers["If-Match"] = params.ifMatch;
    }
    const result = await this.send(
      "PUT",
      this.subscriptionPath(params),
      { notify: params.notify, "api-version": params.apiVersion ?? this.apiVersion },
      options,
      { body: params.body, headers }
    );
    return (result.data ?? {}) as SubscriptionContract;
  }

  /** `POST .../subscriptions/{sid}/regeneratePrimaryKey` (`Subscription_RegeneratePrimaryKey`). */
  async subscriptionsRegeneratePrimaryKey(
    params: RegenerateKeyParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.resolvePath(REGENERATE_PRIMARY_KEY_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      sid: params.sid,
    });
    await this.send("POST", path, this.versionQuery(params), options);
  }

  /** `POST .../subscriptions/{sid}/regenerateSecondaryKey` (`Subscription_RegenerateSecondaryKey`). */
  async subscriptionsRegenerateSecondaryKey(
    params: RegenerateKeyParams,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = this.resolvePath(REGENERATE_SECONDARY_KEY_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      sid: params.sid,
    });
    await this.send("POST", path, this.versionQuery(params), options);
  }

  private subscriptionPath(params: SubscriptionIdParams): string {
    return this.resolvePath(SUBSCRIPTION_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      sid: params.sid,
    });
  }

  private versionQuery(params: RequestParams): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion };
  }

  private async send(
    method: HttpMethod,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    init: SendInit = {}
  ): Promise<RawResult> {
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
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(init.body);
        }

        const requestInit: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          requestInit.body = payload;
        }
        const response = await this.fetchFn(url, requestInit);
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return {
            status: response.status,
            etag: response.headers.get("ETag") ?? undefined,
            data: parsed,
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
