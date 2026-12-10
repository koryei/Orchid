/**
 * Zero-dependency TypeScript SDK for the Azure Activity Log Alerts API
 * (`apisguru-apis-azure.com-monitor-activitylogalerts_api-2017-04-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/microsoft.insights/activityLogAlerts",
    operationId: "ActivityLogAlerts_ListBySubscriptionId",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts",
    operationId: "ActivityLogAlerts_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts/{activityLogAlertName}",
    operationId: "ActivityLogAlerts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts/{activityLogAlertName}",
    operationId: "ActivityLogAlerts_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts/{activityLogAlertName}",
    operationId: "ActivityLogAlerts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts/{activityLogAlertName}",
    operationId: "ActivityLogAlerts_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** An azure resource object. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** A pointer to an Azure Action Group. */
export interface ActivityLogAlertActionGroup {
  readonly actionGroupId: string;
  readonly webhookProperties?: Record<string, string>;
}

/** A list of activity log alert actions. */
export interface ActivityLogAlertActionList {
  readonly actionGroups?: readonly ActivityLogAlertActionGroup[];
}

/** A condition met by comparing an activity log field and value. */
export interface ActivityLogAlertLeafCondition {
  readonly equals: string;
  readonly field: string;
}

/** A condition met when all its member conditions are met. */
export interface ActivityLogAlertAllOfCondition {
  readonly allOf: readonly ActivityLogAlertLeafCondition[];
}

/** An Azure activity log alert. */
export interface ActivityLogAlert {
  readonly actions: ActivityLogAlertActionList;
  readonly condition: ActivityLogAlertAllOfCondition;
  readonly description?: string;
  readonly enabled?: boolean;
  readonly scopes: readonly string[];
}

/** An Azure activity log alert for patch operations. */
export interface ActivityLogAlertPatch {
  readonly enabled?: boolean;
}

/** An activity log alert object for the body of patch operations. */
export interface ActivityLogAlertPatchBody {
  readonly properties?: ActivityLogAlertPatch;
  readonly tags?: Record<string, string>;
}

/** An activity log alert resource. */
export interface ActivityLogAlertResource extends Resource {
  readonly properties?: ActivityLogAlert;
}

/** A list of activity log alerts. */
export interface ActivityLogAlertList {
  readonly nextLink?: string;
  readonly value?: readonly ActivityLogAlertResource[];
}

/** Describes the format of an error response. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Options accepted by the subscription-wide list operation. */
export interface ListBySubscriptionParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by the resource-group list operation. */
export interface ListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the single-alert operations without a body. */
export interface AlertNameParams {
  subscriptionId: string;
  resourceGroupName: string;
  activityLogAlertName: string;
  apiVersion?: string;
}

/** Options accepted by the PATCH operation. */
export interface UpdateParams extends AlertNameParams {
  body: ActivityLogAlertPatchBody;
}

/** Options accepted by the PUT operation. */
export interface CreateOrUpdateParams extends AlertNameParams {
  body: ActivityLogAlertResource;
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
const DEFAULT_API_VERSION = "2017-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Activity Log Alerts API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const alerts = await client.listBySubscriptionId({ subscriptionId: "sub" });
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

  /** `GET /subscriptions/{subscriptionId}/providers/microsoft.insights/activityLogAlerts`. */
  async listBySubscriptionId(
    params: ListBySubscriptionParams,
    options: RequestOptions = {}
  ): Promise<ActivityLogAlertList> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/microsoft.insights/activityLogAlerts";
    return this.request<ActivityLogAlertList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.insights/activityLogAlerts`. */
  async listByResourceGroup(
    params: ListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ActivityLogAlertList> {
    const path = this.collectionPath(params.subscriptionId, params.resourceGroupName);
    return this.request<ActivityLogAlertList>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `DELETE .../activityLogAlerts/{activityLogAlertName}`. */
  async delete(params: AlertNameParams, options: RequestOptions = {}): Promise<undefined> {
    return this.request<undefined>(
      "DELETE",
      this.alertPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../activityLogAlerts/{activityLogAlertName}`. */
  async get(params: AlertNameParams, options: RequestOptions = {}): Promise<ActivityLogAlertResource> {
    return this.request<ActivityLogAlertResource>(
      "GET",
      this.alertPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../activityLogAlerts/{activityLogAlertName}` — updates tags only. */
  async update(params: UpdateParams, options: RequestOptions = {}): Promise<ActivityLogAlertResource> {
    return this.request<ActivityLogAlertResource>(
      "PATCH",
      this.alertPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../activityLogAlerts/{activityLogAlertName}` — creates or replaces the alert. */
  async createOrUpdate(
    params: CreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ActivityLogAlertResource> {
    return this.request<ActivityLogAlertResource>(
      "PUT",
      this.alertPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  private collectionPath(subscriptionId: string, resourceGroupName: string): string {
    return (
      `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(resourceGroupName, "resourceGroupName")}` +
      "/providers/microsoft.insights/activityLogAlerts"
    );
  }

  private alertPath(params: AlertNameParams): string {
    return (
      `${this.collectionPath(params.subscriptionId, params.resourceGroupName)}` +
      `/${encodeSegment(params.activityLogAlertName, "activityLogAlertName")}`
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
