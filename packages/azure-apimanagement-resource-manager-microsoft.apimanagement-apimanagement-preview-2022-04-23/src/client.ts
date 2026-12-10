/**
 * Zero-dependency TypeScript SDK for the Azure API Management Subscription
 * Resource Provider (`azure-apimanagement-resource-manager-...-preview-2022-04-23`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions",
    operationId: "Subscription_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}",
    operationId: "Subscription_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}",
    operationId: "Subscription_Get",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}",
    operationId: "Subscription_GetEntityTag",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}",
    operationId: "Subscription_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}",
    operationId: "Subscription_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}/listSecrets",
    operationId: "Subscription_ListSecrets",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}/regeneratePrimaryKey",
    operationId: "Subscription_RegeneratePrimaryKey",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions/{sid}/regenerateSecondaryKey",
    operationId: "Subscription_RegenerateSecondaryKey",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated Subscription routes. */
export type PathValue = string | number | boolean;

/** Subscription lifecycle state. */
export type SubscriptionState =
  | "suspended"
  | "active"
  | "expired"
  | "submitted"
  | "rejected"
  | "cancelled";

/** Application type query parameter. */
export type AppType = "developerPortal" | "portal";

/** The Resource definition shared by every API Management resource. */
export interface ResourceDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Subscription details returned by the service. */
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

/** Subscription details entity. */
export interface SubscriptionContract extends ResourceDefinition {
  readonly properties?: SubscriptionProperties;
}

/** Paged Subscriptions list representation. */
export interface SubscriptionCollection {
  readonly nextLink?: string;
  readonly value?: readonly SubscriptionContract[];
}

/** Subscription keys. */
export interface SubscriptionKeysContract {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Parameters supplied to the Update subscription operation. */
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

/** Subscription update details. */
export interface SubscriptionUpdateContract {
  readonly properties?: SubscriptionUpdateParameters;
}

/** Parameters supplied to the Create subscription operation. */
export interface SubscriptionCreateParameters {
  readonly allowTracing?: boolean;
  readonly displayName: string;
  readonly ownerId?: string;
  readonly primaryKey?: string;
  readonly scope: string;
  readonly secondaryKey?: string;
  readonly state?: SubscriptionState;
}

/** Subscription create details. */
export interface SubscriptionCreateContract {
  readonly properties?: SubscriptionCreateParameters;
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Body contract. */
export interface ErrorBodyContract {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error Response. */
export interface ErrorResponse {
  readonly error?: ErrorBodyContract;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  apiVersion?: string;
  /** ETag sent as `If-Match` for conditional update/delete requests. */
  ifMatch?: string;
  /** `notify` query parameter controlling state change email notifications. */
  notify?: boolean;
  /** `appType` query parameter selecting the portal flavour. */
  appType?: AppType;
}

/** Parameters identifying the API Management service instance. */
export interface ServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters identifying one Subscription entity. */
export interface SubscriptionParams extends ServiceParams {
  sid: string;
}

/** OData query options accepted by the Subscription list operation. */
export interface ListOptions extends RequestOptions {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Response of a conditional request carrying the current entity ETag. */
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
const DEFAULT_API_VERSION = "2022-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";
const SUBSCRIPTION_PATH = `${SERVICE_PATH}/{sid}`;
const LIST_SECRETS_PATH = `${SUBSCRIPTION_PATH}/listSecrets`;
const REGENERATE_PRIMARY_PATH = `${SUBSCRIPTION_PATH}/regeneratePrimaryKey`;
const REGENERATE_SECONDARY_PATH = `${SUBSCRIPTION_PATH}/regenerateSecondaryKey`;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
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

/**
 * Typed client for the Azure API Management Subscription Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const subs = await client.subscriptionList({ subscriptionId, resourceGroupName, serviceName });
 */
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

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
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

  /** `GET .../subscriptions` — lists all subscriptions of the API Management service instance. */
  async subscriptionList(
    params: ServiceParams,
    options: ListOptions = {}
  ): Promise<SubscriptionCollection> {
    return this.request<SubscriptionCollection>(
      "GET",
      SERVICE_PATH,
      this.serviceParams(params),
      { $filter: options.filter, $top: options.top, $skip: options.skip },
      options
    );
  }

  /** `HEAD .../subscriptions/{sid}` — gets the entity state (ETag) version. */
  async subscriptionGetEntityTag(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<EntityTagResult> {
    const response = await this.send(
      "HEAD",
      SUBSCRIPTION_PATH,
      this.subscriptionParams(params),
      {},
      options
    );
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
      this.subscriptionParams(params),
      {},
      options
    );
  }

  /** `PUT .../subscriptions/{sid}` — creates or updates a subscription. */
  async subscriptionCreateOrUpdate(
    params: SubscriptionParams & { body: SubscriptionCreateContract; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<SubscriptionContract> {
    return this.request<SubscriptionContract>(
      "PUT",
      SUBSCRIPTION_PATH,
      this.subscriptionParams(params),
      { notify: options.notify, appType: options.appType },
      { ...options, ifMatch: params.ifMatch ?? options.ifMatch },
      params.body
    );
  }

  /** `PATCH .../subscriptions/{sid}` — updates the details of a subscription. */
  async subscriptionUpdate(
    params: SubscriptionParams & { body: SubscriptionUpdateContract; ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "PATCH",
      SUBSCRIPTION_PATH,
      this.subscriptionParams(params),
      { notify: options.notify, appType: options.appType },
      { ...options, ifMatch: params.ifMatch },
      params.body
    );
    return undefined;
  }

  /** `DELETE .../subscriptions/{sid}` — deletes the specified subscription. */
  async subscriptionDelete(
    params: SubscriptionParams & { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>("DELETE", SUBSCRIPTION_PATH, this.subscriptionParams(params), {}, {
      ...options,
      ifMatch: params.ifMatch,
    });
    return undefined;
  }

  /** `POST .../subscriptions/{sid}/regeneratePrimaryKey` — regenerates the primary key. */
  async subscriptionRegeneratePrimaryKey(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      REGENERATE_PRIMARY_PATH,
      this.subscriptionParams(params),
      {},
      options
    );
    return undefined;
  }

  /** `POST .../subscriptions/{sid}/regenerateSecondaryKey` — regenerates the secondary key. */
  async subscriptionRegenerateSecondaryKey(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      REGENERATE_SECONDARY_PATH,
      this.subscriptionParams(params),
      {},
      options
    );
    return undefined;
  }

  /** `POST .../subscriptions/{sid}/listSecrets` — gets the subscription keys. */
  async subscriptionListSecrets(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<SubscriptionKeysContract> {
    return this.request<SubscriptionKeysContract>(
      "POST",
      LIST_SECRETS_PATH,
      this.subscriptionParams(params),
      {},
      options
    );
  }

  private serviceParams(params: ServiceParams): Record<string, PathValue> {
    return {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    };
  }

  private subscriptionParams(params: SubscriptionParams): Record<string, PathValue> {
    return { ...this.serviceParams(params), sid: params.sid };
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
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const response = await this.send(method, pathTemplate, pathParams, query, options, body);
    const text = await response.text();
    return parseBody(text, response.ok, response.status) as T;
  }

  private async send(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<Response> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      ...query,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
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
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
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
