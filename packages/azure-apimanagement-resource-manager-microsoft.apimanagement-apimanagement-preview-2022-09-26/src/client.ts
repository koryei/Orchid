/**
 * Zero-dependency TypeScript SDK for the Azure API Management Subscription API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2022-09-26`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const SUBSCRIPTIONS_PATH = `${SERVICE_PATH}/subscriptions`;
const SUBSCRIPTION_PATH = `${SUBSCRIPTIONS_PATH}/{sid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SUBSCRIPTIONS_PATH, operationId: "Subscription_List" },
  { method: "HEAD", path: SUBSCRIPTION_PATH, operationId: "Subscription_GetEntityTag" },
  { method: "GET", path: SUBSCRIPTION_PATH, operationId: "Subscription_Get" },
  { method: "PUT", path: SUBSCRIPTION_PATH, operationId: "Subscription_CreateOrUpdate" },
  { method: "PATCH", path: SUBSCRIPTION_PATH, operationId: "Subscription_Update" },
  { method: "DELETE", path: SUBSCRIPTION_PATH, operationId: "Subscription_Delete" },
  { method: "POST", path: `${SUBSCRIPTION_PATH}/regeneratePrimaryKey`, operationId: "Subscription_RegeneratePrimaryKey" },
  { method: "POST", path: `${SUBSCRIPTION_PATH}/regenerateSecondaryKey`, operationId: "Subscription_RegenerateSecondaryKey" },
  { method: "POST", path: `${SUBSCRIPTION_PATH}/listSecrets`, operationId: "Subscription_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters addressing an API Management service instance. */
export interface ServiceScope {
  /** Azure subscription id owning the API Management service. */
  subscriptionId: string;
  /** Resource group containing the service. */
  resourceGroupName: string;
  /** API Management service name. */
  serviceName: string;
}

/** Path parameters addressing one subscription entity inside a service. */
export interface SubscriptionScope extends ServiceScope {
  /** Subscription entity identifier (`sid`). */
  sid: string;
}

/** Optional query parameters of `Subscription_List`. */
export interface SubscriptionListParams {
  /** OData filter, e.g. `name eq 'my-sub'`. */
  filter?: string;
  /** Maximum number of records to return. */
  top?: number;
  /** Number of records to skip. */
  skip?: number;
}

/** Optional query parameters shared by the write operations. */
export interface SubscriptionWriteParams {
  /** Send a state-change notification email. */
  notify?: boolean;
  /** Application type used to distinguish the subscription kind. */
  appType?: string;
  /** Entity tag used for optimistic concurrency. */
  ifMatch?: string;
}

/** Properties of a Subscription entity. */
export interface SubscriptionContractProperties {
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
  readonly allowTracing?: boolean;
}

/** Subscription entity returned by the service. */
export interface SubscriptionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: SubscriptionContractProperties;
}

/** Paged collection of Subscription entities. */
export interface SubscriptionCollection {
  readonly value?: readonly SubscriptionContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

/** Primary/secondary keys of a Subscription entity. */
export interface SubscriptionKeysContract {
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** Body of `Subscription_CreateOrUpdate`. */
export interface SubscriptionCreateParameters {
  readonly properties: {
    readonly ownerId: string;
    readonly scope: string;
    readonly displayName: string;
    readonly primaryKey?: string;
    readonly secondaryKey?: string;
    readonly stateComment?: string;
    readonly allowTracing?: boolean;
  };
}

/** Body of `Subscription_Update`. */
export interface SubscriptionUpdateParameters {
  readonly properties: {
    readonly displayName?: string;
    readonly primaryKey?: string;
    readonly secondaryKey?: string;
    readonly stateComment?: string;
    readonly allowTracing?: boolean;
  };
}

/** Constructor options for {@link ApiManagementClient}. */
export interface ClientOptions {
  /** Service root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value (default `2022-09-01-preview`). */
  apiVersion?: string;
  /** Bearer token, or a function returning one (e.g. a refreshable token). */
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
  headers?: Record<string, string>;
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

interface HttpResult<T> {
  readonly data: T;
  readonly headers: Headers;
  readonly status: number;
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2022-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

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

/** Expands `{name}` placeholders, rejecting empty or traversal values. */
function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
      throw new Error(`Invalid path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

function scopeParams(scope: ServiceScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };
}

function subscriptionParams(scope: SubscriptionScope): Record<string, string> {
  return { ...scopeParams(scope), sid: scope.sid };
}

/**
 * Typed client for the Azure API Management Subscription API.
 *
 * @example
 * const client = new ApiManagementClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.listSubscriptions({ subscriptionId, resourceGroupName, serviceName });
 */
export class ApiManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /** `GET .../subscriptions` — lists all subscriptions of the service. */
  async listSubscriptions(
    scope: ServiceScope,
    params: SubscriptionListParams = {},
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
    const result = await this.send<SubscriptionCollection>(
      "GET",
      expandPath(SUBSCRIPTIONS_PATH, scopeParams(scope)),
      options,
      {
        "$filter": params.filter,
        "$top": params.top,
        "$skip": params.skip,
        "api-version": this.apiVersion,
      }
    );
    return result.data;
  }

  /** `HEAD .../subscriptions/{sid}` — returns the current entity tag. */
  async getSubscriptionEntityTag(scope: SubscriptionScope, options: RequestOptions = {}): Promise<string | undefined> {
    const result = await this.send<undefined>(
      "HEAD",
      expandPath(SUBSCRIPTION_PATH, subscriptionParams(scope)),
      options,
      { "api-version": this.apiVersion }
    );
    return result.headers.get("ETag") ?? undefined;
  }

  /** `GET .../subscriptions/{sid}` — gets one subscription entity. */
  async getSubscription(scope: SubscriptionScope, options: RequestOptions = {}): Promise<SubscriptionContract> {
    const result = await this.send<SubscriptionContract>(
      "GET",
      expandPath(SUBSCRIPTION_PATH, subscriptionParams(scope)),
      options,
      { "api-version": this.apiVersion }
    );
    return result.data;
  }

  /** `PUT .../subscriptions/{sid}` — creates or updates a subscription. */
  async createOrUpdateSubscription(
    scope: SubscriptionScope,
    body: SubscriptionCreateParameters,
    params: SubscriptionWriteParams = {},
    options: RequestOptions = {}
  ): Promise<SubscriptionContract> {
    const result = await this.send<SubscriptionContract>(
      "PUT",
      expandPath(SUBSCRIPTION_PATH, subscriptionParams(scope)),
      options,
      {
        "api-version": this.apiVersion,
        notifySubscriptionStateChange: params.notify,
        appType: params.appType,
      },
      body,
      params.ifMatch === undefined ? undefined : { "If-Match": params.ifMatch }
    );
    return result.data;
  }

  /** `PATCH .../subscriptions/{sid}` — updates subscription details. */
  async updateSubscription(
    scope: SubscriptionScope,
    body: SubscriptionUpdateParameters,
    params: SubscriptionWriteParams & { ifMatch: string },
    options: RequestOptions = {}
  ): Promise<SubscriptionContract> {
    const result = await this.send<SubscriptionContract>(
      "PATCH",
      expandPath(SUBSCRIPTION_PATH, subscriptionParams(scope)),
      options,
      {
        "api-version": this.apiVersion,
        notifySubscriptionStateChange: params.notify,
        appType: params.appType,
      },
      body,
      { "If-Match": params.ifMatch }
    );
    return result.data;
  }

  /** `DELETE .../subscriptions/{sid}` — deletes a subscription. */
  async deleteSubscription(
    scope: SubscriptionScope,
    ifMatch: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send<undefined>(
      "DELETE",
      expandPath(SUBSCRIPTION_PATH, subscriptionParams(scope)),
      options,
      { "api-version": this.apiVersion },
      undefined,
      { "If-Match": ifMatch }
    );
  }

  /** `POST .../subscriptions/{sid}/regeneratePrimaryKey`. */
  async regeneratePrimaryKey(scope: SubscriptionScope, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>(
      "POST",
      expandPath(`${SUBSCRIPTION_PATH}/regeneratePrimaryKey`, subscriptionParams(scope)),
      options,
      { "api-version": this.apiVersion }
    );
  }

  /** `POST .../subscriptions/{sid}/regenerateSecondaryKey`. */
  async regenerateSecondaryKey(scope: SubscriptionScope, options: RequestOptions = {}): Promise<void> {
    await this.send<undefined>(
      "POST",
      expandPath(`${SUBSCRIPTION_PATH}/regenerateSecondaryKey`, subscriptionParams(scope)),
      options,
      { "api-version": this.apiVersion }
    );
  }

  /** `POST .../subscriptions/{sid}/listSecrets` — gets subscription keys. */
  async listSubscriptionSecrets(
    scope: SubscriptionScope,
    options: RequestOptions = {}
  ): Promise<SubscriptionKeysContract> {
    const result = await this.send<SubscriptionKeysContract>(
      "POST",
      expandPath(`${SUBSCRIPTION_PATH}/listSecrets`, subscriptionParams(scope)),
      options,
      { "api-version": this.apiVersion }
    );
    return result.data;
  }

  private async send<T>(
    method: string,
    path: string,
    options: RequestOptions,
    query: Record<string, QueryValue>,
    body?: unknown,
    extraHeaders?: Record<string, string>
  ): Promise<HttpResult<T>> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers({ Accept: "application/json" });
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = typeof this.accessToken === "function" ? await this.accessToken() : this.accessToken;
        if (token !== undefined && token.length > 0) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        for (const [key, value] of Object.entries(extraHeaders ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { data: parsed as T, headers: response.headers, status: response.status };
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

/** Convenience factory mirroring `new ApiManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
