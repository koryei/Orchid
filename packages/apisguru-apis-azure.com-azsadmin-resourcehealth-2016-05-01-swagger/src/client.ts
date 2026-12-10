/**
 * Zero-dependency TypeScript SDK for the Azure Stack Admin Resource Health API
 * (`apisguru-apis-azure.com-azsadmin-resourcehealth-2016-05-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/{location}/serviceHealths/{serviceRegistrationId}/resourceHealths";

const ITEM_PATH = `${COLLECTION_PATH}/{resourceRegistrationId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: COLLECTION_PATH,
    operationId: "ResourceHealths_List",
  },
  {
    method: "GET",
    path: ITEM_PATH,
    operationId: "ResourceHealths_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Summary of the alerts raised for a health resource. */
export interface AlertSummary {
  /** The number of critical alerts for the service. */
  readonly criticalAlertCount?: number;
  /** The number of warning alerts for the service. */
  readonly warningAlertCount?: number;
}

/** One usage metric of a health resource. */
export interface UsageMetricValue {
  /** Name of the counter. */
  readonly maCounterName?: string;
  /** Name of the usage metric. */
  readonly name?: string;
  /** Time counter was observed. */
  readonly observedTimestamp?: string;
  /** The origin of the metric. */
  readonly sourceName?: string;
  /** Type of the source. */
  readonly sourceType?: string;
  /** The unit of the metric. */
  readonly unit?: string;
  /** Value of the usage metric. */
  readonly value?: number;
}

/** Metrics of resource usage. */
export interface UsageMetric {
  /** List of usage metrics. */
  readonly metricsValue?: readonly UsageMetricValue[];
  /** Name of the usage metric. */
  readonly name?: string;
}

/** Health information related to a resource. */
export interface ResourceHealthModel {
  /** Summary of the alerts. */
  readonly alertSummary?: AlertSummary;
  /** Health state. */
  readonly healthState?: string;
  /** Namespace of the health resource. */
  readonly namespace?: string;
  /** Registration ID. */
  readonly registrationId?: string;
  /** Route prefix. */
  readonly routePrefix?: string;
  /** Resource display name. */
  readonly resourceDisplayName?: string;
  /** Resource location. */
  readonly resourceLocation?: string;
  /** Resource name. */
  readonly resourceName?: string;
  /** Resource type. */
  readonly resourceType?: string;
  /** Gets or sets the resource URI. */
  readonly resourceURI?: string;
  /** Gets or sets the resource provider registration ID. */
  readonly rpRegistrationId?: string;
  /** Usage metrics. */
  readonly usageMetrics?: readonly UsageMetric[];
}

/** The resource model definition for an ARM tracked top level resource. */
export interface Resource {
  /** Fully qualified resource Id for the resource. */
  readonly id?: string;
  /** The Azure Region where the resource lives. */
  readonly location?: string;
  /** The name of the resource. */
  readonly name?: string;
  /** Resource tags. */
  readonly tags?: Record<string, string>;
  /** The type of the resource. */
  readonly type?: string;
}

/** Health information related to a resource. */
export interface ResourceHealth extends Resource {
  /** Health information related to a resource. */
  readonly properties?: ResourceHealthModel;
}

/** Pageable list of resource health objects. */
export interface ResourceHealthList {
  /** URI to next page. */
  readonly nextLink?: string;
  /** List of resource health objects. */
  readonly value?: readonly ResourceHealth[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Client API version, defaults to `2016-05-01`. */
  apiVersion?: string;
  /** Subscription id used by templated Azure resource paths. */
  subscriptionId?: string;
  /** Resource group name used by templated Azure resource paths. */
  resourceGroupName?: string;
  /** Region name used by templated Azure resource paths. */
  location?: string;
  /** Service registration id used by templated Azure resource paths. */
  serviceRegistrationId?: string;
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

/** Parameters accepted by {@link OrchidClient.resourceHealthsList}. */
export interface ResourceHealthsListParams {
  /** Subscription credentials that uniquely identify the Azure subscription. */
  subscriptionId?: string;
  /** The name of the resource group. */
  resourceGroupName?: string;
  /** Name of the region. */
  location?: string;
  /** Service registration ID. */
  serviceRegistrationId?: string;
  /** Client API version. */
  apiVersion?: string;
  /** OData filter parameter. */
  filter?: string;
}

/** Parameters accepted by {@link OrchidClient.resourceHealthsGet}. */
export interface ResourceHealthsGetParams extends ResourceHealthsListParams {
  /** Resource registration ID. */
  resourceRegistrationId: string;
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

const DEFAULT_BASE_URL = "https://adminmanagement.local.azurestack.external";
const DEFAULT_API_VERSION = "2016-05-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function segment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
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
 * Typed client for the Azure Stack Admin Resource Health API.
 *
 * @example
 * const client = new OrchidClient({
 *   accessToken,
 *   subscriptionId,
 *   resourceGroupName: "System.local",
 *   location: "local",
 *   serviceRegistrationId,
 * });
 * const healths = await client.resourceHealthsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly resourceGroupName: string | undefined;
  private readonly location: string | undefined;
  private readonly serviceRegistrationId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.location = options.location;
    this.serviceRegistrationId = options.serviceRegistrationId;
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

  /** Render the collection path shared by both operations. */
  private collectionPath(params: ResourceHealthsListParams): string {
    const subscriptionId = params.subscriptionId ?? this.subscriptionId;
    const resourceGroupName = params.resourceGroupName ?? this.resourceGroupName;
    const location = params.location ?? this.location;
    const serviceRegistrationId = params.serviceRegistrationId ?? this.serviceRegistrationId;
    return [
      "/subscriptions",
      segment(subscriptionId ?? "", "subscriptionId"),
      "resourceGroups",
      segment(resourceGroupName ?? "", "resourceGroupName"),
      "providers/Microsoft.InfrastructureInsights.Admin/regionHealths",
      segment(location ?? "", "location"),
      "serviceHealths",
      segment(serviceRegistrationId ?? "", "serviceRegistrationId"),
      "resourceHealths",
    ].join("/");
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/{location}/serviceHealths/{serviceRegistrationId}/resourceHealths`
   * — returns a list of each resource's health under a service.
   */
  async resourceHealthsList(
    params: ResourceHealthsListParams = {},
    options: RequestOptions = {}
  ): Promise<ResourceHealthList> {
    return this.request<ResourceHealthList>(
      "GET",
      this.collectionPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      options
    );
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.InfrastructureInsights.Admin/regionHealths/{location}/serviceHealths/{serviceRegistrationId}/resourceHealths/{resourceRegistrationId}`
   * — returns the requested health information about a resource.
   */
  async resourceHealthsGet(
    params: ResourceHealthsGetParams,
    options: RequestOptions = {}
  ): Promise<ResourceHealth> {
    const path = `${this.collectionPath(params)}/${segment(
      params.resourceRegistrationId,
      "resourceRegistrationId"
    )}`;
    return this.request<ResourceHealth>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
