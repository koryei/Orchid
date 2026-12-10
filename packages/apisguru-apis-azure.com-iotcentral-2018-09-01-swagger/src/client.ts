/**
 * Zero-dependency TypeScript SDK for the Azure IoT Central management API
 * (`apisguru-apis-azure.com-iotcentral-2018-09-01-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.IoTCentral/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/IoTApps",
    operationId: "Apps_ListBySubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/appTemplates",
    operationId: "Apps_ListTemplates",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/checkNameAvailability",
    operationId: "Apps_CheckNameAvailability",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/checkSubdomainAvailability",
    operationId: "Apps_CheckSubdomainAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps",
    operationId: "Apps_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
    operationId: "Apps_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
    operationId: "Apps_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
    operationId: "Apps_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}",
    operationId: "Apps_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The ARM identification of an IoT Central operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
}

/** A page of IoT Central operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** The SKU of an IoT Central application. */
export interface AppSkuInfo {
  readonly name: "F1" | "S1" | "ST0" | "ST1" | "ST2" | (string & {});
}

/** The mutable/observable properties of an IoT Central application. */
export interface AppProperties {
  readonly applicationId?: string;
  readonly displayName?: string;
  readonly subdomain?: string;
  readonly template?: string;
}

/** The IoT Central application resource. */
export interface App {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly properties?: AppProperties;
  readonly sku: AppSkuInfo;
}

/** Partial application update payload sent to `PATCH`. */
export interface AppPatch {
  readonly properties?: AppProperties;
  readonly tags?: Record<string, string>;
}

/** A list of IoT Central applications with a next link. */
export interface AppListResult {
  readonly value?: readonly App[];
  readonly nextLink?: string;
}

/** An application template description. */
export interface AppTemplate {
  readonly appTemplateName?: string;
  readonly description?: string;
  readonly manifestId?: string;
  readonly manifestVersion?: string;
  readonly order?: number;
  readonly title?: string;
}

/** A list of application templates with a next link. */
export interface AppTemplatesResult {
  readonly value?: readonly AppTemplate[];
  readonly nextLink?: string;
}

/** Input values for the availability checks. */
export interface OperationInputs {
  readonly name: string;
  readonly type?: string;
}

/** Availability information for an application name or subdomain. */
export interface AppAvailabilityInfo {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** Details of an error response body. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
  readonly details?: readonly ErrorResponseBody[];
}

/** Envelope of an ARM error response. */
export interface ErrorDetails {
  readonly error?: ErrorResponseBody;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure AD bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Value of the mandatory `api-version` query parameter (default `2018-09-01`). */
  apiVersion?: string;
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

/** Parameters shared by every subscription-scoped operation. */
export interface SubscriptionParams {
  subscriptionId: string;
}

/** Parameters for operations scoped to a resource group. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters for operations scoped to one IoT Central application. */
export interface AppParams extends ResourceGroupParams {
  resourceName: string;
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
const DEFAULT_API_VERSION = "2018-09-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const IOT_APPS = "/providers/Microsoft.IoTCentral/IoTApps";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error(`Invalid path parameter: ${name}`);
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
 * Typed client for the Azure IoT Central management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const apps = await client.listAppsBySubscription({ subscriptionId });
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

  /** `GET /providers/Microsoft.IoTCentral/operations` — list available REST operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.IoTCentral/operations", {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/IoTApps`. */
  async listAppsBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<AppListResult> {
    const subscriptionId = encodeSegment(params.subscriptionId, "subscriptionId");
    return this.request<AppListResult>(
      "GET",
      `/subscriptions/${subscriptionId}${IOT_APPS}`,
      {},
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/appTemplates`. */
  async listTemplates(params: SubscriptionParams, options: RequestOptions = {}): Promise<AppTemplatesResult> {
    const subscriptionId = encodeSegment(params.subscriptionId, "subscriptionId");
    return this.request<AppTemplatesResult>(
      "POST",
      `/subscriptions/${subscriptionId}/providers/Microsoft.IoTCentral/appTemplates`,
      {},
      undefined,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/checkNameAvailability`. */
  async checkNameAvailability(
    params: SubscriptionParams & { body: OperationInputs },
    options: RequestOptions = {}
  ): Promise<AppAvailabilityInfo> {
    const subscriptionId = encodeSegment(params.subscriptionId, "subscriptionId");
    return this.request<AppAvailabilityInfo>(
      "POST",
      `/subscriptions/${subscriptionId}/providers/Microsoft.IoTCentral/checkNameAvailability`,
      {},
      params.body,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.IoTCentral/checkSubdomainAvailability`. */
  async checkSubdomainAvailability(
    params: SubscriptionParams & { body: OperationInputs },
    options: RequestOptions = {}
  ): Promise<AppAvailabilityInfo> {
    const subscriptionId = encodeSegment(params.subscriptionId, "subscriptionId");
    return this.request<AppAvailabilityInfo>(
      "POST",
      `/subscriptions/${subscriptionId}/providers/Microsoft.IoTCentral/checkSubdomainAvailability`,
      {},
      params.body,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps`. */
  async listAppsByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<AppListResult> {
    const subscriptionId = encodeSegment(params.subscriptionId, "subscriptionId");
    const resourceGroupName = encodeSegment(params.resourceGroupName, "resourceGroupName");
    return this.request<AppListResult>(
      "GET",
      `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}${IOT_APPS}`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}`. */
  async deleteApp(params: AppParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.appPath(params), {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}`. */
  async getApp(params: AppParams, options: RequestOptions = {}): Promise<App> {
    return this.request<App>("GET", this.appPath(params), {}, undefined, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}`. */
  async updateApp(
    params: AppParams & { body: AppPatch },
    options: RequestOptions = {}
  ): Promise<App> {
    return this.request<App>("PATCH", this.appPath(params), {}, params.body, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.IoTCentral/IoTApps/{resourceName}`. */
  async createOrUpdateApp(
    params: AppParams & { body: App },
    options: RequestOptions = {}
  ): Promise<App> {
    return this.request<App>("PUT", this.appPath(params), {}, params.body, options);
  }

  private appPath(params: AppParams): string {
    const subscriptionId = encodeSegment(params.subscriptionId, "subscriptionId");
    const resourceGroupName = encodeSegment(params.resourceGroupName, "resourceGroupName");
    const resourceName = encodeSegment(params.resourceName, "resourceName");
    return `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}${IOT_APPS}/${resourceName}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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
