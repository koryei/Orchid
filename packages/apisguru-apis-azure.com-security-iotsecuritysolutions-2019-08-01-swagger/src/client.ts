/**
 * Zero-dependency TypeScript SDK for the Azure Security Center IoT Security
 * Solutions API (`apisguru-apis-azure.com-security-iotsecuritysolutions-2019-08-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/iotSecuritySolutions",
    operationId: "IotSecuritySolution_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions",
    operationId: "IotSecuritySolution_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
    operationId: "IotSecuritySolution_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
    operationId: "IotSecuritySolution_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
    operationId: "IotSecuritySolution_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}",
    operationId: "IotSecuritySolution_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** Tags of a resource. */
export interface TagsResource {
  tags?: Record<string, string>;
}

/** Status of the IoT Security solution. */
export type SecuritySolutionStatus = "Enabled" | "Disabled";

/** Unmasked IP address logging status. */
export type UnmaskedIpLoggingStatus = "Disabled" | "Enabled";

/** Disabled data sources. */
export type DataSource = "TwinData";

/** Additional export options. */
export type ExportData = "RawEvents";

/** The type of IoT Security recommendation. */
export type RecommendationType =
  | "IoT_ACRAuthentication"
  | "IoT_AgentSendsUnutilizedMessages"
  | "IoT_Baseline"
  | "IoT_EdgeHubMemOptimize"
  | "IoT_EdgeLoggingOptions"
  | "IoT_InconsistentModuleSettings"
  | "IoT_InstallAgent"
  | "IoT_IPFilter_DenyAll"
  | "IoT_IPFilter_PermissiveRule"
  | "IoT_OpenPorts"
  | "IoT_PermissiveFirewallPolicy"
  | "IoT_PermissiveInputFirewallRules"
  | "IoT_PermissiveOutputFirewallRules"
  | "IoT_PrivilegedDockerOptions"
  | "IoT_SharedCredentials"
  | "IoT_VulnerableTLSCipherSuite";

/** Recommendation status. */
export type RecommendationConfigStatus = "Disabled" | "Enabled";

/** The configuration status of one recommendation type. */
export interface RecommendationConfigurationProperties {
  name?: string;
  recommendationType: RecommendationType;
  status: RecommendationConfigStatus;
}

/** List of the configuration status for each recommendation type. */
export type RecommendationConfigurationList = RecommendationConfigurationProperties[];

/** Properties of the IoT Security solution's user defined resources. */
export interface UserDefinedResourcesProperties {
  query: string | null;
  querySubscriptions: string[] | null;
}

/** Security Solution setting data. */
export interface IoTSecuritySolutionProperties {
  autoDiscoveredResources?: string[];
  disabledDataSources?: DataSource[];
  displayName: string;
  export?: ExportData[];
  iotHubs: string[];
  recommendationsConfiguration?: RecommendationConfigurationList;
  status?: SecuritySolutionStatus;
  unmaskedIpLoggingStatus?: UnmaskedIpLoggingStatus;
  userDefinedResources?: UserDefinedResourcesProperties;
  workspace: string;
}

/** IoT Security solution configuration and resource information. */
export interface IoTSecuritySolutionModel extends ArmResource, TagsResource {
  location?: string;
  properties?: IoTSecuritySolutionProperties;
}

/** List of IoT Security solutions. */
export interface IoTSecuritySolutionsList {
  nextLink?: string;
  value: IoTSecuritySolutionModel[];
}

/** Update Security Solution setting data. */
export interface UpdateIoTSecuritySolutionProperties {
  recommendationsConfiguration?: RecommendationConfigurationList;
  userDefinedResources?: UserDefinedResourcesProperties;
}

/** The IoT Security solution patch payload. */
export interface UpdateIotSecuritySolutionData extends TagsResource {
  properties?: UpdateIoTSecuritySolutionProperties;
}

/** Error details returned by the service. */
export interface ErrorDetails {
  code?: string;
  message?: string;
}

/** Error response structure. */
export interface ErrorResponse {
  error?: ErrorDetails;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2019-08-01`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
  /** Default resource group used by resource-group-scoped operations. */
  resourceGroupName?: string;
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

/** Options accepted by the list operations. */
export interface ListSolutionsParams {
  subscriptionId?: string;
  resourceGroupName?: string;
  filter?: string;
}

/** Options accepted by the solution-scoped operations. */
export interface SolutionParams {
  subscriptionId?: string;
  resourceGroupName?: string;
  solutionName: string;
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
const DEFAULT_API_VERSION = "2019-08-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PROVIDER_PATH = "/providers/Microsoft.Security/iotSecuritySolutions";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure Security Center IoT Security Solutions API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const solutions = await client.listBySubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  readonly resourceGroupName: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private resourceGroupOf(resourceGroupName: string | undefined): string {
    const resolved = resourceGroupName ?? this.resourceGroupName;
    if (!resolved) {
      throw new Error("Missing required path parameter: resourceGroupName");
    }
    return resolved;
  }

  private subscriptionPath(subscriptionId: string | undefined): string {
    return `/subscriptions/${encodeSegment(this.subscriptionOf(subscriptionId))}`;
  }

  private solutionPath(params: SolutionParams): string {
    const sub = this.subscriptionPath(params.subscriptionId);
    const rg = encodeSegment(this.resourceGroupOf(params.resourceGroupName));
    return `${sub}/resourceGroups/${rg}${PROVIDER_PATH}/${encodeSegment(params.solutionName)}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Security/iotSecuritySolutions`. */
  async listBySubscription(
    params: ListSolutionsParams = {},
    options: RequestOptions = {}
  ): Promise<IoTSecuritySolutionsList> {
    return this.request<IoTSecuritySolutionsList>(
      "GET",
      `${this.subscriptionPath(params.subscriptionId)}${PROVIDER_PATH}`,
      { $filter: params.filter },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions`. */
  async listByResourceGroup(
    params: ListSolutionsParams = {},
    options: RequestOptions = {}
  ): Promise<IoTSecuritySolutionsList> {
    const sub = this.subscriptionPath(params.subscriptionId);
    const rg = encodeSegment(this.resourceGroupOf(params.resourceGroupName));
    return this.request<IoTSecuritySolutionsList>(
      "GET",
      `${sub}/resourceGroups/${rg}${PROVIDER_PATH}`,
      { $filter: params.filter },
      undefined,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}`. */
  async delete(params: SolutionParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.solutionPath(params), {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}`. */
  async get(params: SolutionParams, options: RequestOptions = {}): Promise<IoTSecuritySolutionModel> {
    return this.request<IoTSecuritySolutionModel>("GET", this.solutionPath(params), {}, undefined, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}`. */
  async update(
    params: SolutionParams,
    body: UpdateIotSecuritySolutionData,
    options: RequestOptions = {}
  ): Promise<IoTSecuritySolutionModel> {
    return this.request<IoTSecuritySolutionModel>("PATCH", this.solutionPath(params), {}, body, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/iotSecuritySolutions/{solutionName}`. */
  async createOrUpdate(
    params: SolutionParams,
    body: IoTSecuritySolutionModel,
    options: RequestOptions = {}
  ): Promise<IoTSecuritySolutionModel> {
    return this.request<IoTSecuritySolutionModel>("PUT", this.solutionPath(params), {}, body, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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
