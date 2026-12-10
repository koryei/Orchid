/**
 * Zero-dependency TypeScript SDK for the Azure API Management Subscription API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2018-06-15`, api-version 2018-06-01-preview).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";
const ITEM_PATH = `${BASE_PATH}/{sid}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BASE_PATH, operationId: "Subscription_List" },
  { method: "HEAD", path: ITEM_PATH, operationId: "Subscription_GetEntityTag" },
  { method: "GET", path: ITEM_PATH, operationId: "Subscription_Get" },
  { method: "PUT", path: ITEM_PATH, operationId: "Subscription_CreateOrUpdate" },
  { method: "PATCH", path: ITEM_PATH, operationId: "Subscription_Update" },
  { method: "DELETE", path: ITEM_PATH, operationId: "Subscription_Delete" },
  { method: "POST", path: `${ITEM_PATH}/regeneratePrimaryKey`, operationId: "Subscription_RegeneratePrimaryKey" },
  { method: "POST", path: `${ITEM_PATH}/regenerateSecondaryKey`, operationId: "Subscription_RegenerateSecondaryKey" },
];

/** The API version of the Azure API Management REST API targeted by this SDK. */
export const API_VERSION = "2018-06-01-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters shared by every operation. */
export interface SubscriptionScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Path parameters identifying a single subscription entity. */
export interface SubscriptionKeys extends SubscriptionScope {
  readonly sid: string;
}

/** Subscription contract returned by the service. */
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
    readonly notificationDate?: string;
    readonly primaryKey?: string;
    readonly secondaryKey?: string;
    readonly productId?: string;
    readonly userId?: string;
  };
}

/** Paged collection of subscription contracts. */
export interface SubscriptionCollection {
  readonly value: readonly SubscriptionContract[];
  readonly nextLink?: string;
}

/** Body of `PUT` (Subscription_CreateOrUpdate). */
export interface SubscriptionCreateParameters {
  readonly properties: {
    readonly ownerId: string;
    readonly scope: string;
    readonly displayName?: string;
    readonly primaryKey?: string;
    readonly secondaryKey?: string;
    readonly state?: string;
    readonly stateComment?: string;
    readonly allowTracing?: boolean;
  };
}

/** Body of `PATCH` (Subscription_Update). */
export interface SubscriptionUpdateParameters {
  readonly properties?: {
    readonly ownerId?: string;
    readonly scope?: string;
    readonly displayName?: string;
    readonly primaryKey?: string;
    readonly secondaryKey?: string;
    readonly state?: string;
    readonly stateComment?: string;
    readonly allowTracing?: boolean;
    readonly expirationDate?: string;
  };
}

/** Query parameters of `GET .../subscriptions` (Subscription_List). */
export interface SubscriptionListParams {
  readonly $filter?: string;
  readonly $top?: number;
  readonly $skip?: number;
}

/** Conditional-request headers accepted by the mutating operations. */
export interface ConditionalHeaders {
  readonly ifMatch?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** API version query value, defaults to {@link API_VERSION}. */
  apiVersion?: string;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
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

function expand<T extends object>(template: string, params: T): string {
  const bag = new Map<string, string>();
  for (const [key, value] of Object.entries(params)) {
    bag.set(key, String(value));
  }
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = bag.get(key);
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure API Management Subscription operations.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.subscriptionList({ subscriptionId: "s", resourceGroupName: "rg", serviceName: "api" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl<T extends object>(
    template: string,
    pathParams: T,
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${expand(template, pathParams)}`);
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

  /** `GET .../subscriptions` — Subscription_List. */
  async subscriptionList(
    scope: SubscriptionScope,
    params: SubscriptionListParams = {},
    options: RequestOptions = {}
  ): Promise<SubscriptionCollection> {
    return this.request<SubscriptionCollection>(
      "GET",
      BASE_PATH,
      scope,
      { "$filter": params.$filter, "$top": params.$top, "$skip": params.$skip },
      undefined,
      {},
      options
    );
  }

  /** `HEAD .../subscriptions/{sid}` — Subscription_GetEntityTag. */
  async subscriptionGetEntityTag(keys: SubscriptionKeys, options: RequestOptions = {}): Promise<string | null> {
    const response = await this.send("HEAD", ITEM_PATH, keys, {}, undefined, {}, options);
    return response.headers.get("ETag");
  }

  /** `GET .../subscriptions/{sid}` — Subscription_Get. */
  async subscriptionGet(keys: SubscriptionKeys, options: RequestOptions = {}): Promise<SubscriptionContract> {
    return this.request<SubscriptionContract>("GET", ITEM_PATH, keys, {}, undefined, {}, options);
  }

  /** `PUT .../subscriptions/{sid}` — Subscription_CreateOrUpdate. */
  async subscriptionCreateOrUpdate(
    keys: SubscriptionKeys,
    body: SubscriptionCreateParameters,
    params: ConditionalHeaders & { notify?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<SubscriptionContract> {
    return this.request<SubscriptionContract>(
      "PUT",
      ITEM_PATH,
      keys,
      { notify: params.notify },
      body,
      params.ifMatch ? { "If-Match": params.ifMatch } : {},
      options
    );
  }

  /** `PATCH .../subscriptions/{sid}` — Subscription_Update. */
  async subscriptionUpdate(
    keys: SubscriptionKeys,
    body: SubscriptionUpdateParameters,
    params: ConditionalHeaders & { notify?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.send(
      "PATCH",
      ITEM_PATH,
      keys,
      { notify: params.notify },
      body,
      { "If-Match": params.ifMatch ?? "*" },
      options
    );
  }

  /** `DELETE .../subscriptions/{sid}` — Subscription_Delete. */
  async subscriptionDelete(keys: SubscriptionKeys, options: RequestOptions = {}): Promise<void> {
    await this.send("DELETE", ITEM_PATH, keys, {}, undefined, { "If-Match": "*" }, options);
  }

  /** `POST .../subscriptions/{sid}/regeneratePrimaryKey` — Subscription_RegeneratePrimaryKey. */
  async subscriptionRegeneratePrimaryKey(keys: SubscriptionKeys, options: RequestOptions = {}): Promise<void> {
    await this.send("POST", `${ITEM_PATH}/regeneratePrimaryKey`, keys, {}, undefined, {}, options);
  }

  /** `POST .../subscriptions/{sid}/regenerateSecondaryKey` — Subscription_RegenerateSecondaryKey. */
  async subscriptionRegenerateSecondaryKey(keys: SubscriptionKeys, options: RequestOptions = {}): Promise<void> {
    await this.send("POST", `${ITEM_PATH}/regenerateSecondaryKey`, keys, {}, undefined, {}, options);
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: object,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, template, pathParams, query, body, extraHeaders, options);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async send(
    method: string,
    template: string,
    pathParams: object,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Record<string, string>,
    options: RequestOptions
  ): Promise<Response> {
    const url = this.buildUrl(template, pathParams, { "api-version": this.apiVersion, ...query });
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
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
          const retryAfterMs = this.retryDelay(response, attempt);
          await response.text();
          await sleep(retryAfterMs);
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${template}`,
          response.status,
          parseBody(text, false)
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
    throw new Error(`Request failed: ${method} ${template}`);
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
