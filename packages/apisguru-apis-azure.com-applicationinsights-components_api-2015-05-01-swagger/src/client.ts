/**
 * Zero-dependency TypeScript SDK for the Azure Application Insights Components
 * resource provider (`apisguru-apis-azure.com-applicationinsights-components_api-2015-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const COMPONENTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Insights/components";
const RESOURCE_GROUP_COMPONENTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components";
const COMPONENT_PATH = `${RESOURCE_GROUP_COMPONENTS_PATH}/{resourceName}`;
const PURGE_STATUS_PATH = `${COMPONENT_PATH}/operations/{purgeId}`;
const PURGE_PATH = `${COMPONENT_PATH}/purge`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: COMPONENTS_PATH, operationId: "Components_List" },
  {
    method: "GET",
    path: RESOURCE_GROUP_COMPONENTS_PATH,
    operationId: "Components_ListByResourceGroup",
  },
  { method: "DELETE", path: COMPONENT_PATH, operationId: "Components_Delete" },
  { method: "GET", path: COMPONENT_PATH, operationId: "Components_Get" },
  { method: "PATCH", path: COMPONENT_PATH, operationId: "Components_UpdateTags" },
  { method: "PUT", path: COMPONENT_PATH, operationId: "Components_CreateOrUpdate" },
  { method: "GET", path: PURGE_STATUS_PATH, operationId: "Components_GetPurgeStatus" },
  { method: "POST", path: PURGE_PATH, operationId: "Components_Purge" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Type of application being monitored. */
export type ApplicationType = "web" | "other";

/** Flow type used by the Application Insights system. */
export type FlowType = "Bluefield";

/** Request source describing the tool that created the component. */
export type RequestSource = "rest";

/** Azure resource tags. */
export type ResourceTags = Record<string, string>;

/** An azure resource object. */
export interface ComponentsResource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: ResourceTags;
  readonly type?: string;
}

/** Properties that define an Application Insights component resource. */
export interface ApplicationInsightsComponentProperties {
  readonly AppId?: string;
  readonly ApplicationId?: string;
  readonly Application_Type: ApplicationType;
  readonly ConnectionString?: string;
  readonly CreationDate?: string;
  readonly DisableIpMasking?: boolean;
  readonly Flow_Type?: FlowType;
  readonly HockeyAppId?: string;
  readonly HockeyAppToken?: string;
  readonly ImmediatePurgeDataOn30Days?: boolean;
  readonly InstrumentationKey?: string;
  readonly Request_Source?: RequestSource;
  readonly RetentionInDays?: number;
  readonly SamplingPercentage?: number;
  readonly TenantId?: string;
  readonly provisioningState?: string;
}

/** An Application Insights component definition. */
export interface ApplicationInsightsComponent extends ComponentsResource {
  readonly kind: string;
  readonly properties?: ApplicationInsightsComponentProperties;
}

/** Describes the list of Application Insights Resources. */
export interface ApplicationInsightsComponentListResult {
  readonly nextLink?: string;
  readonly value: readonly ApplicationInsightsComponent[];
}

/** A container holding only the Tags for a resource. */
export interface TagsResource {
  readonly tags?: ResourceTags;
}

/** User-defined filter to return data which will be purged from the table. */
export interface ComponentPurgeBodyFilters {
  readonly column?: string;
  readonly key?: string;
  readonly operator?: string;
  readonly value?: unknown;
}

/** Describes the body of a purge request for an App Insights component. */
export interface ComponentPurgeBody {
  readonly filters: readonly ComponentPurgeBodyFilters[];
  readonly table: string;
}

/** Response containing operationId for a specific purge action. */
export interface ComponentPurgeResponse {
  readonly operationId: string;
}

/** Status of a purge operation. */
export type PurgeState = "pending" | "completed";

/** Response containing status for a specific purge operation. */
export interface ComponentPurgeStatusResponse {
  readonly status: PurgeState;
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

/** Options accepted by `Components_List`. */
export interface ComponentsListParams {
  subscriptionId: string;
  apiVersion?: string;
}

/** Options accepted by `Components_ListByResourceGroup`. */
export interface ComponentsListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  apiVersion?: string;
}

/** Options accepted by the per-component operations. */
export interface ComponentParams {
  subscriptionId: string;
  resourceGroupName: string;
  resourceName: string;
  apiVersion?: string;
}

/** Options accepted by `Components_GetPurgeStatus`. */
export interface ComponentPurgeStatusParams extends ComponentParams {
  purgeId: string;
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
const DEFAULT_API_VERSION = "2015-05-01";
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
 * Typed client for the Azure Application Insights Components resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const components = await client.componentsList({ subscriptionId: "sub" });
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Insights/components` — list all components in a subscription. */
  async componentsList(
    params: ComponentsListParams,
    options: RequestOptions = {}
  ): Promise<ApplicationInsightsComponentListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Insights/components`;
    return this.request<ApplicationInsightsComponentListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components` — list components in a resource group. */
  async componentsListByResourceGroup(
    params: ComponentsListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<ApplicationInsightsComponentListResult> {
    return this.request<ApplicationInsightsComponentListResult>(
      "GET",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../components/{resourceName}` — returns an Application Insights component. */
  async componentsGet(
    params: ComponentParams,
    options: RequestOptions = {}
  ): Promise<ApplicationInsightsComponent> {
    return this.request<ApplicationInsightsComponent>(
      "GET",
      this.componentPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../components/{resourceName}` — creates (or updates) an Application Insights component. */
  async componentsCreateOrUpdate(
    params: ComponentParams,
    body: ApplicationInsightsComponent,
    options: RequestOptions = {}
  ): Promise<ApplicationInsightsComponent> {
    return this.request<ApplicationInsightsComponent>(
      "PUT",
      this.componentPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `PATCH .../components/{resourceName}` — updates an existing component's tags. */
  async componentsUpdateTags(
    params: ComponentParams,
    body: TagsResource,
    options: RequestOptions = {}
  ): Promise<ApplicationInsightsComponent> {
    return this.request<ApplicationInsightsComponent>(
      "PATCH",
      this.componentPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  /** `DELETE .../components/{resourceName}` — deletes an Application Insights component. */
  async componentsDelete(params: ComponentParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.componentPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../components/{resourceName}/operations/{purgeId}` — get status for an ongoing purge operation. */
  async componentsGetPurgeStatus(
    params: ComponentPurgeStatusParams,
    options: RequestOptions = {}
  ): Promise<ComponentPurgeStatusResponse> {
    const path = `${this.componentPath(params)}/operations/${encodeSegment(params.purgeId, "purgeId")}`;
    return this.request<ComponentPurgeStatusResponse>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../components/{resourceName}/purge` — purges data in a component by a set of user-defined filters. */
  async componentsPurge(
    params: ComponentParams,
    body: ComponentPurgeBody,
    options: RequestOptions = {}
  ): Promise<ComponentPurgeResponse> {
    return this.request<ComponentPurgeResponse>(
      "POST",
      `${this.componentPath(params)}/purge`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      body,
      options
    );
  }

  private groupPath(params: ComponentsListByResourceGroupParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Insights/components"
    );
  }

  private componentPath(params: ComponentParams): string {
    return `${this.groupPath(params)}/${encodeSegment(params.resourceName, "resourceName")}`;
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
