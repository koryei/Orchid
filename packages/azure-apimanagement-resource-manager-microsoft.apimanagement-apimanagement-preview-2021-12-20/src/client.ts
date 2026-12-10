/**
 * Zero-dependency TypeScript SDK for the Azure API Management Subscription API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-20`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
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
  { method: "DELETE", path: SUBSCRIPTION_PATH, operationId: "Subscription_Delete" },
  { method: "GET", path: SUBSCRIPTION_PATH, operationId: "Subscription_Get" },
  { method: "HEAD", path: SUBSCRIPTION_PATH, operationId: "Subscription_GetEntityTag" },
  { method: "PATCH", path: SUBSCRIPTION_PATH, operationId: "Subscription_Update" },
  { method: "PUT", path: SUBSCRIPTION_PATH, operationId: "Subscription_CreateOrUpdate" },
  { method: "POST", path: `${SUBSCRIPTION_PATH}/regeneratePrimaryKey`, operationId: "Subscription_RegeneratePrimaryKey" },
  {
    method: "POST",
    path: `${SUBSCRIPTION_PATH}/regenerateSecondaryKey`,
    operationId: "Subscription_RegenerateSecondaryKey",
  },
  { method: "POST", path: `${SUBSCRIPTION_PATH}/listSecrets`, operationId: "Subscription_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or path parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an OpenAPI path template. */
export type PathParams = Record<string, string | number | boolean>;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  /** Caller cancellation signal forwarded to the underlying request. */
  signal?: AbortSignal;
}

/** Constructor options for {@link SubscriptionClient}. */
export interface ClientOptions {
  /** Management-plane root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure subscription identifier used by every operation path. */
  subscriptionId: string;
  /** Resource group name used by every operation path. */
  resourceGroupName: string;
  /** API Management service name used by every operation path. */
  serviceName: string;
  /** Value of the mandatory `api-version` query parameter (default `2021-12-01-preview`). */
  apiVersion?: string;
  /** Static bearer token sent as `Authorization`. */
  accessToken?: string;
  /** Async token provider invoked before every attempt (OAuth refresh friendly). */
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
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

/** Subscription state. */
export type SubscriptionState =
  | "suspended"
  | "active"
  | "expired"
  | "submitted"
  | "rejected"
  | "cancelled";

/** Application type sending the request. */
export type AppType = "developerPortal";

/** Subscription details entity base parameters. */
export interface SubscriptionContractProperties {
  allowTracing?: boolean;
  createdDate?: string;
  displayName?: string;
  endDate?: string;
  expirationDate?: string;
  notificationDate?: string;
  ownerId?: string;
  primaryKey?: string;
  scope?: string;
  secondaryKey?: string;
  startDate?: string;
  state?: SubscriptionState;
  stateComment?: string;
}

/** Subscription details. */
export interface SubscriptionContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: SubscriptionContractProperties;
}

/** Paged subscriptions list representation. */
export interface SubscriptionCollection {
  nextLink?: string;
  value?: SubscriptionContract[];
}

/** Parameters supplied to the Create Subscription operation. */
export interface SubscriptionCreateParameters {
  properties: {
    allowTracing?: boolean;
    displayName?: string;
    ownerId?: string;
    primaryKey?: string;
    scope?: string;
    secondaryKey?: string;
    stateComment?: string;
  };
}

/** Parameters supplied to the Update Subscription operation. */
export interface SubscriptionUpdateParameters {
  properties?: {
    allowTracing?: boolean;
    displayName?: string;
    expirationDate?: string;
    ownerId?: string;
    primaryKey?: string;
    scope?: string;
    secondaryKey?: string;
    state?: SubscriptionState;
    stateComment?: string;
  };
}

/** Subscription keys. */
export interface SubscriptionKeysContract {
  key1?: string;
  key2?: string;
}

/** OData paging parameters shared by the collection operations. */
export interface PagedParams {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Parameters of the subscription deletion operation. */
export interface DeleteSubscriptionParams {
  /** ETag of the entity, `*` for an unconditional update. */
  ifMatch: string;
}

/** Error body contract returned by the service. */
export interface ErrorFieldContract {
  code?: string;
  message?: string;
  target?: string;
}

/** Error body contract. */
export interface ErrorBodyContract {
  code?: string;
  details?: ErrorFieldContract[];
  message?: string;
}

/** Error response describing why the operation failed. */
export interface ErrorResponse {
  error?: ErrorBodyContract;
}

/** Entity state returned by the HEAD operation. */
export interface EntityTagResult {
  etag: string | null;
}

/** Error raised for non-2xx responses or malformed payloads. */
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
const DEFAULT_API_VERSION = "2021-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const PATH_PARAM_NAMES = ["subscriptionId", "resourceGroupName", "serviceName", "sid"] as const;

type PathParamName = (typeof PATH_PARAM_NAMES)[number];

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathValue(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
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

interface RequestSpec {
  pathParams?: Partial<Record<PathParamName, string | number | boolean>>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

interface AttemptResult {
  status: number;
  ok: boolean;
  headers: Headers;
  text: string;
}

/**
 * Typed client for the Azure API Management Subscription API.
 *
 * @example
 * const client = new SubscriptionClient({ subscriptionId, resourceGroupName, serviceName, accessToken });
 * const subscriptions = await client.listSubscriptions({ top: 10 });
 */
export class SubscriptionClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly getAccessToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions) {
    if (!options.subscriptionId || !options.resourceGroupName || !options.serviceName) {
      throw new Error("subscriptionId, resourceGroupName and serviceName are required");
    }
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serviceName = options.serviceName;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(pathTemplate: string, pathParams?: RequestSpec["pathParams"], query?: Record<string, QueryValue>): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved: Record<PathParamName, string | number | boolean> = {
      subscriptionId: this.subscriptionId,
      resourceGroupName: this.resourceGroupName,
      serviceName: this.serviceName,
      sid: "",
    };
    for (const name of PATH_PARAM_NAMES) {
      const override = pathParams?.[name];
      if (override !== undefined) {
        resolved[name] = override;
      }
    }
    const rendered = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = resolved[key as PathParamName];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathValue(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = rendered.startsWith("/") ? rendered : `/${rendered}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const allQuery: Record<string, QueryValue> = { ...query, "api-version": this.apiVersion };
    for (const [key, value] of Object.entries(allQuery)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions` — lists all subscriptions of the API Management service instance. */
  async listSubscriptions(params: PagedParams = {}, options: RequestOptions = {}): Promise<SubscriptionCollection> {
    return this.request<SubscriptionCollection>("GET", SUBSCRIPTIONS_PATH, {
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
      signal: options.signal,
    });
  }

  /** `DELETE /subscriptions/{sid}` — deletes the specified subscription. */
  async deleteSubscription(sid: string, params: DeleteSubscriptionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", SUBSCRIPTION_PATH, {
      pathParams: { sid },
      headers: { "If-Match": params.ifMatch },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{sid}` — gets the specified Subscription entity. */
  async getSubscription(sid: string, options: RequestOptions = {}): Promise<SubscriptionContract> {
    return this.request<SubscriptionContract>("GET", SUBSCRIPTION_PATH, { pathParams: { sid }, signal: options.signal });
  }

  /** `HEAD /subscriptions/{sid}` — gets the entity state (Etag) version of the subscription. */
  async getSubscriptionEntityTag(sid: string, options: RequestOptions = {}): Promise<EntityTagResult> {
    const result = await this.send("HEAD", SUBSCRIPTION_PATH, { pathParams: { sid }, signal: options.signal });
    return { etag: result.headers.get("ETag") };
  }

  /** `PATCH /subscriptions/{sid}` — updates the details of a subscription specified by its identifier. */
  async updateSubscription(
    sid: string,
    body: SubscriptionUpdateParameters,
    ifMatch: string,
    options: RequestOptions & { notify?: boolean; appType?: AppType } = {}
  ): Promise<SubscriptionContract> {
    return this.request<SubscriptionContract>("PATCH", SUBSCRIPTION_PATH, {
      pathParams: { sid },
      body,
      query: { notify: options.notify, appType: options.appType },
      headers: { "If-Match": ifMatch },
      signal: options.signal,
    });
  }

  /** `PUT /subscriptions/{sid}` — creates or updates the subscription of a user to a product. */
  async createOrUpdateSubscription(
    sid: string,
    body: SubscriptionCreateParameters,
    options: RequestOptions & { ifMatch?: string; notify?: boolean; appType?: AppType } = {}
  ): Promise<SubscriptionContract> {
    const headers: Record<string, string> = {};
    if (options.ifMatch !== undefined) {
      headers["If-Match"] = options.ifMatch;
    }
    return this.request<SubscriptionContract>("PUT", SUBSCRIPTION_PATH, {
      pathParams: { sid },
      body,
      query: { notify: options.notify, appType: options.appType },
      headers,
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{sid}/regeneratePrimaryKey` — regenerates the primary key. */
  async regeneratePrimaryKey(sid: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${SUBSCRIPTION_PATH}/regeneratePrimaryKey`, {
      pathParams: { sid },
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{sid}/regenerateSecondaryKey` — regenerates the secondary key. */
  async regenerateSecondaryKey(sid: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("POST", `${SUBSCRIPTION_PATH}/regenerateSecondaryKey`, {
      pathParams: { sid },
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{sid}/listSecrets` — gets the specified Subscription keys. */
  async listSubscriptionSecrets(sid: string, options: RequestOptions = {}): Promise<SubscriptionKeysContract> {
    return this.request<SubscriptionKeysContract>("POST", `${SUBSCRIPTION_PATH}/listSecrets`, {
      pathParams: { sid },
      signal: options.signal,
    });
  }

  private async request<T>(method: string, pathTemplate: string, spec: RequestSpec): Promise<T> {
    const result = await this.send(method, pathTemplate, spec);
    const parsed = parseBody(result.text, result.ok, result.status);
    if (!result.ok) {
      throw new ApiError(`HTTP ${result.status} for ${method} ${pathTemplate}`, result.status, parsed);
    }
    return parsed as T;
  }

  private async send(method: string, pathTemplate: string, spec: RequestSpec): Promise<AttemptResult> {
    const url = this.buildUrl(pathTemplate, spec.pathParams, spec.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      spec.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        headers.set("Accept", "application/json");
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = this.getAccessToken ? await this.getAccessToken() : this.accessToken;
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(token.startsWith("Bearer ") ? token : `Bearer ${token}`));
        }
        let payload: string | undefined;
        if (spec.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(spec.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = method === "HEAD" ? "" : await response.text();
        if (response.ok) {
          return { status: response.status, ok: true, headers: response.headers, text };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        return { status: response.status, ok: false, headers: response.headers, text };
      } catch (error) {
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        spec.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new SubscriptionClient(options)`. */
export function createClient(options: ClientOptions): SubscriptionClient {
  return new SubscriptionClient(options);
}
