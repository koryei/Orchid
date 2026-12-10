/**
 * Zero-dependency TypeScript SDK for the Azure API Management "Subscriptions" API
 * (`apisguru-apis-azure.com-apimanagement-apimsubscriptions-2018-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const SERVICE = `${BASE}/providers/Microsoft.ApiManagement/service/{serviceName}`;
const SUBSCRIPTIONS = `${SERVICE}/subscriptions`;
const SUBSCRIPTION = `${SUBSCRIPTIONS}/{sid}`;
const REGENERATE_PRIMARY = `${SUBSCRIPTION}/regeneratePrimaryKey`;
const REGENERATE_SECONDARY = `${SUBSCRIPTION}/regenerateSecondaryKey`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTIONS, operationId: "Subscription_List" },
  { method: "DELETE", path: SUBSCRIPTION, operationId: "Subscription_Delete" },
  { method: "GET", path: SUBSCRIPTION, operationId: "Subscription_Get" },
  { method: "HEAD", path: SUBSCRIPTION, operationId: "Subscription_GetEntityTag" },
  { method: "PATCH", path: SUBSCRIPTION, operationId: "Subscription_Update" },
  { method: "PUT", path: SUBSCRIPTION, operationId: "Subscription_CreateOrUpdate" },
  { method: "POST", path: REGENERATE_PRIMARY, operationId: "Subscription_RegeneratePrimaryKey" },
  { method: "POST", path: REGENERATE_SECONDARY, operationId: "Subscription_RegenerateSecondaryKey" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Subscription state. */
export type SubscriptionState =
  | "suspended"
  | "active"
  | "expired"
  | "submitted"
  | "rejected"
  | "cancelled";

/** The Resource definition shared by API Management entities. */
export interface ResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Subscription details. */
export interface SubscriptionContractProperties {
  readonly createdDate?: string;
  readonly displayName?: string;
  readonly endDate?: string;
  readonly expirationDate?: string;
  readonly notificationDate?: string;
  readonly primaryKey?: string;
  readonly productId?: string;
  readonly secondaryKey?: string;
  readonly startDate?: string;
  readonly state?: SubscriptionState;
  readonly stateComment?: string;
  readonly userId?: string;
}

/** Subscription details entity. */
export interface SubscriptionContract extends ResourceContract {
  readonly properties?: SubscriptionContractProperties;
}

/** Paged Subscriptions list representation. */
export interface SubscriptionCollection {
  readonly nextLink?: string;
  readonly value?: readonly SubscriptionContract[];
}

/** Parameters supplied to the Create subscription operation. */
export interface SubscriptionCreateParameterProperties {
  readonly displayName?: string;
  readonly primaryKey?: string;
  readonly productId?: string;
  readonly secondaryKey?: string;
  readonly state?: SubscriptionState;
  readonly userId?: string;
}

/** Subscription create details. */
export interface SubscriptionCreateParameters {
  readonly properties?: SubscriptionCreateParameterProperties;
}

/** Parameters supplied to the Update subscription operation. */
export interface SubscriptionUpdateParameterProperties {
  readonly displayName?: string;
  readonly expirationDate?: string;
  readonly primaryKey?: string;
  readonly productId?: string;
  readonly secondaryKey?: string;
  readonly state?: SubscriptionState;
  readonly stateComment?: string;
  readonly userId?: string;
}

/** Subscription update details. */
export interface SubscriptionUpdateParameters {
  readonly properties?: SubscriptionUpdateParameterProperties;
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response returned by the service. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query value (default `2018-01-01`). */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  readonly signal?: AbortSignal;
  /** Overrides the client `api-version` for this call. */
  readonly apiVersion?: string;
}

/** Parameters shared by every call of this service. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying a single subscription entity. */
export interface SubscriptionParams extends ServiceParams {
  /** Subscription entity identifier. */
  readonly sid: string;
}

/** OData paging options shared by the list operations. */
export interface PagingParams {
  /** OData filter expression. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

/** Parameters of the `Subscription_List` operation. */
export type ListSubscriptionsParams = ServiceParams & PagingParams;

/** Parameters of the `Subscription_Get` operation. */
export type GetSubscriptionParams = SubscriptionParams;

/** Parameters of the `Subscription_GetEntityTag` operation. */
export type GetSubscriptionEntityTagParams = SubscriptionParams;

/** Parameters of the `Subscription_Delete` operation. */
export interface DeleteSubscriptionParams extends SubscriptionParams {
  /** ETag of the entity (`*` for unconditional delete). */
  readonly ifMatch: string;
}

/** Parameters of the `Subscription_Update` operation. */
export interface UpdateSubscriptionParams extends SubscriptionParams {
  /** ETag of the entity (`*` for unconditional update). */
  readonly ifMatch: string;
  /** Notify a change of state of the subscription. */
  readonly notify?: boolean;
  /** Update parameters. */
  readonly body: SubscriptionUpdateParameters;
}

/** Parameters of the `Subscription_CreateOrUpdate` operation. */
export interface CreateOrUpdateSubscriptionParams extends SubscriptionParams {
  /** ETag of the entity; required only when updating. */
  readonly ifMatch?: string;
  /** Notify a change of state of the subscription. */
  readonly notify?: boolean;
  /** Create or update parameters. */
  readonly body: SubscriptionCreateParameters;
}

/** Parameters of the `Subscription_RegeneratePrimaryKey` operation. */
export type RegeneratePrimaryKeyParams = SubscriptionParams;

/** Parameters of the `Subscription_RegenerateSecondaryKey` operation. */
export type RegenerateSecondaryKeyParams = SubscriptionParams;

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
const DEFAULT_API_VERSION = "2018-01-01";
const SERVICE_NAME_PATTERN = /^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/;
const ENTITY_ID_PATTERN = /^(?:[\w]+|[\w][\w-]+[\w])$/;
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function segment(value: string, label: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\?#\s]/.test(value)) {
    throw new Error(`Invalid ${label}: ${value}`);
  }
  return encodeURIComponent(value);
}

function serviceSegment(value: string): string {
  if (value.length < 1 || value.length > 50 || !SERVICE_NAME_PATTERN.test(value)) {
    throw new Error(`Invalid serviceName: ${value}`);
  }
  return segment(value, "serviceName");
}

function entityIdSegment(value: string): string {
  if (value.length < 1 || value.length > 80 || !ENTITY_ID_PATTERN.test(value)) {
    throw new Error(`Invalid sid: ${value}`);
  }
  return segment(value, "sid");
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

/**
 * Typed client for the Azure API Management "Subscriptions" API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.list({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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

  private servicePath(params: ServiceParams): string {
    return `${BASE.replace("{subscriptionId}", segment(params.subscriptionId, "subscriptionId")).replace(
      "{resourceGroupName}",
      segment(params.resourceGroupName, "resourceGroupName")
    )}/providers/Microsoft.ApiManagement/service/${serviceSegment(params.serviceName)}`;
  }

  /** Concrete collection path for the given API Management service. */
  subscriptionsPath(params: ServiceParams): string {
    return `${this.servicePath(params)}/subscriptions`;
  }

  /** Concrete entity path for the given subscription. */
  subscriptionPath(params: SubscriptionParams): string {
    return `${this.subscriptionsPath(params)}/${entityIdSegment(params.sid)}`;
  }

  /** Concrete path of the regenerate primary key operation. */
  regeneratePrimaryKeyPath(params: SubscriptionParams): string {
    return `${this.subscriptionPath(params)}/regeneratePrimaryKey`;
  }

  /** Concrete path of the regenerate secondary key operation. */
  regenerateSecondaryKeyPath(params: SubscriptionParams): string {
    return `${this.subscriptionPath(params)}/regenerateSecondaryKey`;
  }

  /** `GET .../subscriptions` */
  async list(
    params: ListSubscriptionsParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
    return this.request<SubscriptionCollection>(
      "GET",
      this.subscriptionsPath(params),
      { $filter: params.filter, $top: params.top, $skip: params.skip },
      options
    );
  }

  /** `GET .../subscriptions/{sid}` */
  async get(params: GetSubscriptionParams, options: RequestOptions = {}): Promise<SubscriptionContract> {
    return this.request<SubscriptionContract>("GET", this.subscriptionPath(params), {}, options);
  }

  /** `HEAD .../subscriptions/{sid}` */
  async getEntityTag(
    params: GetSubscriptionEntityTagParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("HEAD", this.subscriptionPath(params), {}, options);
  }

  /** `DELETE .../subscriptions/{sid}` */
  async delete(params: DeleteSubscriptionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.subscriptionPath(params), {}, options, undefined, {
      "If-Match": params.ifMatch,
    });
  }

  /** `PATCH .../subscriptions/{sid}` */
  async update(params: UpdateSubscriptionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "PATCH",
      this.subscriptionPath(params),
      { notify: params.notify },
      options,
      params.body,
      { "If-Match": params.ifMatch }
    );
  }

  /** `PUT .../subscriptions/{sid}` */
  async createOrUpdate(
    params: CreateOrUpdateSubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionContract> {
    return this.request<SubscriptionContract>(
      "PUT",
      this.subscriptionPath(params),
      { notify: params.notify },
      options,
      params.body,
      params.ifMatch === undefined ? {} : { "If-Match": params.ifMatch }
    );
  }

  /** `POST .../subscriptions/{sid}/regeneratePrimaryKey` */
  async regeneratePrimaryKey(
    params: RegeneratePrimaryKeyParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("POST", this.regeneratePrimaryKeyPath(params), {}, options);
  }

  /** `POST .../subscriptions/{sid}/regenerateSecondaryKey` */
  async regenerateSecondaryKey(
    params: RegenerateSecondaryKeyParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("POST", this.regenerateSecondaryKeyPath(params), {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    headerParams: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": options.apiVersion ?? this.apiVersion, ...query });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        for (const [key, value] of Object.entries(headerParams)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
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
