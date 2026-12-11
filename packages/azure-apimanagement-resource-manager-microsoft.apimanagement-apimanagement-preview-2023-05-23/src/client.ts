/**
 * Zero-dependency TypeScript SDK for the Azure API Management Subscription
 * resource provider (API version `2023-05-01-preview`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";
const SUBSCRIPTION_PATH = `${SERVICE_PATH}/{sid}`;
const PRIMARY_KEY_PATH = `${SUBSCRIPTION_PATH}/regeneratePrimaryKey`;
const SECONDARY_KEY_PATH = `${SUBSCRIPTION_PATH}/regenerateSecondaryKey`;
const LIST_SECRETS_PATH = `${SUBSCRIPTION_PATH}/listSecrets`;

/** 100% of the operations declared in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SERVICE_PATH, operationId: "Subscription_List" },
  { method: "HEAD", path: SUBSCRIPTION_PATH, operationId: "Subscription_GetEntityTag" },
  { method: "GET", path: SUBSCRIPTION_PATH, operationId: "Subscription_Get" },
  { method: "PUT", path: SUBSCRIPTION_PATH, operationId: "Subscription_CreateOrUpdate" },
  { method: "PATCH", path: SUBSCRIPTION_PATH, operationId: "Subscription_Update" },
  { method: "DELETE", path: SUBSCRIPTION_PATH, operationId: "Subscription_Delete" },
  { method: "POST", path: PRIMARY_KEY_PATH, operationId: "Subscription_RegeneratePrimaryKey" },
  { method: "POST", path: SECONDARY_KEY_PATH, operationId: "Subscription_RegenerateSecondaryKey" },
  { method: "POST", path: LIST_SECRETS_PATH, operationId: "Subscription_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Subscription lifecycle state. */
export type SubscriptionState =
  | "suspended"
  | "active"
  | "expired"
  | "submitted"
  | "rejected"
  | "cancelled";

/** Properties of a Subscription entity. */
export interface SubscriptionProperties {
  readonly allowTracing?: boolean;
  readonly createdDate?: string;
  readonly displayName?: string;
  readonly endDate?: string;
  readonly expirationDate?: string;
  readonly notificationDate?: string;
  readonly ownerId?: string;
  readonly primaryKey?: string;
  readonly scope: string;
  readonly secondaryKey?: string;
  readonly startDate?: string;
  readonly state: SubscriptionState;
  readonly stateComment?: string;
}

/** Subscription entity returned by the service. */
export interface SubscriptionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: SubscriptionProperties;
}

/** Paged Subscription collection. */
export interface SubscriptionCollection {
  readonly nextLink?: string;
  readonly value?: readonly SubscriptionContract[];
}

/** Subscription keys. */
export interface SubscriptionKeysContract {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Parameters of the update operation. */
export interface SubscriptionUpdateParameters {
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

/** Update request payload. */
export interface SubscriptionUpdateContract {
  readonly properties?: SubscriptionUpdateParameters;
}

/** Parameters of the create operation. */
export interface SubscriptionCreateParameters {
  readonly allowTracing?: boolean;
  readonly displayName: string;
  readonly ownerId?: string;
  readonly primaryKey?: string;
  readonly scope: string;
  readonly secondaryKey?: string;
  readonly state?: SubscriptionState;
}

/** Create request payload. */
export interface SubscriptionCreateContract {
  readonly properties?: SubscriptionCreateParameters;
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

/** Error response contract. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Constructor options of {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query value. */
  apiVersion?: string;
  /** Bearer token, or a (possibly async) resolver for one. */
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
  /** ETag forwarded as `If-Match`. */
  readonly ifMatch?: string;
}

/** Parameters identifying the API Management service instance. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Parameters identifying one Subscription entity. */
export interface SubscriptionParams extends ServiceParams {
  readonly sid: string;
}

/** OData options of the list operation. */
export interface ListOptions extends RequestOptions {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Result of a conditional ETag request. */
export interface EntityTagResult {
  readonly etag: string | null;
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
const DEFAULT_API_VERSION = "2023-05-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function header(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathSegment(value: PathValue): string {
  const raw = String(value);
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

/** Typed client for the API Management Subscription resource provider. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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

  /** Build a same-origin URL for an endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_m, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return pathSegment(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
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

  /** `GET .../subscriptions` — lists every subscription of the service. */
  async subscriptionList(
    params: ServiceParams,
    options: ListOptions = {}
  ): Promise<SubscriptionCollection> {
    return this.request<SubscriptionCollection>("GET", SERVICE_PATH, this.servicePath(params), {
      ...options,
      filter: options.filter,
      top: options.top,
      skip: options.skip,
    });
  }

  /** `HEAD .../subscriptions/{sid}` — returns the current entity ETag. */
  async subscriptionGetEntityTag(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const response = await this.send("HEAD", SUBSCRIPTION_PATH, this.entityPath(params), options);
    return { etag: response.headers.get("ETag") };
  }

  /** `GET .../subscriptions/{sid}` — gets the specified Subscription entity. */
  async subscriptionGet(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionContract> {
    return this.request<SubscriptionContract>(
      "GET",
      SUBSCRIPTION_PATH,
      this.entityPath(params),
      options
    );
  }

  /** `PUT .../subscriptions/{sid}` — creates or updates a subscription. */
  async subscriptionCreateOrUpdate(
    params: SubscriptionParams & { body: SubscriptionCreateContract },
    options: RequestOptions & { notify?: boolean; appType?: string } = {}
  ): Promise<SubscriptionContract> {
    return this.request<SubscriptionContract>(
      "PUT",
      SUBSCRIPTION_PATH,
      this.entityPath(params),
      { ...options, notify: options.notify, appType: options.appType },
      params.body
    );
  }

  /** `PATCH .../subscriptions/{sid}` — updates a subscription. */
  async subscriptionUpdate(
    params: SubscriptionParams & { ifMatch: string; body: SubscriptionUpdateContract },
    options: RequestOptions & { notify?: boolean; appType?: string } = {}
  ): Promise<SubscriptionContract> {
    return this.request<SubscriptionContract>(
      "PATCH",
      SUBSCRIPTION_PATH,
      this.entityPath(params),
      { ...options, ifMatch: params.ifMatch, notify: options.notify, appType: options.appType },
      params.body
    );
  }

  /** `DELETE .../subscriptions/{sid}` — deletes a subscription. */
  async subscriptionDelete(
    params: SubscriptionParams & { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", SUBSCRIPTION_PATH, this.entityPath(params), {
      ...options,
      ifMatch: params.ifMatch,
    });
    return undefined;
  }

  /** `POST .../{sid}/regeneratePrimaryKey` — regenerates the primary key. */
  async subscriptionRegeneratePrimaryKey(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("POST", PRIMARY_KEY_PATH, this.entityPath(params), options);
    return undefined;
  }

  /** `POST .../{sid}/regenerateSecondaryKey` — regenerates the secondary key. */
  async subscriptionRegenerateSecondaryKey(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("POST", SECONDARY_KEY_PATH, this.entityPath(params), options);
    return undefined;
  }

  /** `POST .../{sid}/listSecrets` — returns the subscription keys. */
  async subscriptionListSecrets(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionKeysContract> {
    return this.request<SubscriptionKeysContract>(
      "POST",
      LIST_SECRETS_PATH,
      this.entityPath(params),
      options
    );
  }

  private servicePath(params: ServiceParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private entityPath(params: SubscriptionParams): Record<string, PathValue> {
    return { ...this.servicePath(params), sid: params.sid };
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions & {
      filter?: string;
      top?: number;
      skip?: number;
      notify?: boolean;
      appType?: string;
    },
    body?: unknown
  ): Promise<T> {
    const response = await this.send(method, pathTemplate, pathParams, options, body);
    const text = await response.text();
    return parseBody(text, response.ok, response.status) as T;
  }

  private async send(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions & {
      filter?: string;
      top?: number;
      skip?: number;
      notify?: boolean;
      appType?: string;
    },
    body?: unknown
  ): Promise<Response> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      $filter: options.filter,
      $top: options.top,
      $skip: options.skip,
      notify: options.notify,
      appType: options.appType,
      "api-version": options.apiVersion ?? this.apiVersion,
    });

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, header(value));
        }
        headers.set("Accept", "application/json");
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", header(options.ifMatch));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", header(`Bearer ${token}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parseBody(text, false, response.status)
        );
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
