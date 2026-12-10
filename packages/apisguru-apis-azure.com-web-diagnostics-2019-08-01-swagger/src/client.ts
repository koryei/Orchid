/**
 * Zero-dependency TypeScript SDK for the Azure Web Apps Diagnostics API
 * (`apisguru-apis-azure.com-web-diagnostics-2019-08-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (22 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/detectors",
    operationId: "Diagnostics_ListHostingEnvironmentDetectorResponses",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}/detectors/{detectorName}",
    operationId: "Diagnostics_GetHostingEnvironmentDetectorResponse",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/detectors",
    operationId: "Diagnostics_ListSiteDetectorResponses",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/detectors/{detectorName}",
    operationId: "Diagnostics_GetSiteDetectorResponse",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics",
    operationId: "Diagnostics_ListSiteDiagnosticCategories",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}",
    operationId: "Diagnostics_GetSiteDiagnosticCategory",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/analyses",
    operationId: "Diagnostics_ListSiteAnalyses",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/analyses/{analysisName}",
    operationId: "Diagnostics_GetSiteAnalysis",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute",
    operationId: "Diagnostics_ExecuteSiteAnalysis",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/detectors",
    operationId: "Diagnostics_ListSiteDetectors",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/detectors/{detectorName}",
    operationId: "Diagnostics_GetSiteDetector",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute",
    operationId: "Diagnostics_ExecuteSiteDetector",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/detectors",
    operationId: "Diagnostics_ListSiteDetectorResponsesSlot",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/detectors/{detectorName}",
    operationId: "Diagnostics_GetSiteDetectorResponseSlot",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics",
    operationId: "Diagnostics_ListSiteDiagnosticCategoriesSlot",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}",
    operationId: "Diagnostics_GetSiteDiagnosticCategorySlot",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/analyses",
    operationId: "Diagnostics_ListSiteAnalysesSlot",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/analyses/{analysisName}",
    operationId: "Diagnostics_GetSiteAnalysisSlot",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute",
    operationId: "Diagnostics_ExecuteSiteAnalysisSlot",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/detectors",
    operationId: "Diagnostics_ListSiteDetectorsSlot",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/detectors/{detectorName}",
    operationId: "Diagnostics_GetSiteDetectorSlot",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute",
    operationId: "Diagnostics_ExecuteSiteDetectorSlot",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Name/value pair used across the detector payloads. */
export interface KeyValuePair {
  name?: string;
  value?: string;
}

/** Table column definition. */
export interface DataTableResponseColumn {
  columnName?: string;
  columnType?: string;
  dataType?: string;
}

/** Raw table payload returned by detectors. */
export interface DataTableResponseObject {
  tableName?: string;
  columns?: DataTableResponseColumn[];
  rows?: string[][];
}

/** Rendering instructions for detector data. */
export interface Rendering {
  type?: "NoGraph" | "Table" | "TimeSeries" | "TimeSeriesPerInstance";
  title?: string;
  description?: string;
}

/** Set of data with rendering instructions. */
export interface DiagnosticData {
  table?: DataTableResponseObject;
  renderingProperties?: Rendering;
}

/** Detector support metadata. */
export interface DetectorInfo {
  category?: string;
  subCategory?: string;
  description?: string;
  supportTopicId?: string;
}

/** Diagnostic metric sample. */
export interface DiagnosticMetricSample {
  timestamp?: string;
  roleInstance?: string;
  total?: number;
  maximum?: number;
  minimum?: number;
  isAggregated?: boolean;
}

/** Diagnostic metric set. */
export interface DiagnosticMetricSet {
  name?: string;
  unit?: string;
  startTime?: string;
  endTime?: string;
  timeGrain?: string;
  values?: DiagnosticMetricSample[];
}

/** Detector response resource. */
export interface DetectorResponse {
  id?: string;
  name?: string;
  kind?: string;
  type?: string;
  properties?: { dataset?: DiagnosticData[]; metadata?: DetectorInfo };
}

/** Collection of detector responses. */
export interface DetectorResponseCollection {
  value: DetectorResponse[];
  nextLink?: string;
}

/** Detector definition resource. */
export interface DetectorDefinition {
  id?: string;
  name?: string;
  kind?: string;
  type?: string;
  properties?: { displayName?: string; description?: string; rank?: number; isEnabled?: boolean };
}

/** Diagnostic category resource. */
export interface DiagnosticCategory {
  id?: string;
  name?: string;
  kind?: string;
  type?: string;
  properties?: { description?: string };
}

/** Collection of diagnostic categories. */
export interface DiagnosticCategoryCollection {
  value: DiagnosticCategory[];
  nextLink?: string;
}

/** Analysis definition resource. */
export interface AnalysisDefinition {
  id?: string;
  name?: string;
  kind?: string;
  type?: string;
  properties?: { description?: string };
}

/** Collection of analysis definitions. */
export interface DiagnosticAnalysisCollection {
  value: AnalysisDefinition[];
  nextLink?: string;
}

/** Collection of detector definitions. */
export interface DiagnosticDetectorCollection {
  value: DetectorDefinition[];
  nextLink?: string;
}

/** Solution proposed for a detected problem. */
export interface Solution {
  id?: number;
  displayName?: string;
  description?: string;
  order?: number;
  type?: "QuickSolution" | "DeepInvestigation" | "BestPractices";
  data?: KeyValuePair[][];
  metadata?: KeyValuePair[][];
}

/** Abnormal time period identified during a diagnosis. */
export interface AbnormalTimePeriod {
  startTime?: string;
  endTime?: string;
  events?: DetectorAbnormalTimePeriod[];
  solutions?: Solution[];
}

/** Detector evidence used for an analysis. */
export interface AnalysisData {
  source?: string;
  detectorDefinition?: DetectorDefinition;
  detectorMetaData?: { dataSource?: { instructions?: string[]; dataSourceUri?: KeyValuePair[] } };
  metrics?: DiagnosticMetricSet[];
  data?: KeyValuePair[][];
}

/** Result of executing an analysis. */
export interface DiagnosticAnalysis {
  id?: string;
  name?: string;
  kind?: string;
  type?: string;
  properties?: {
    startTime?: string;
    endTime?: string;
    abnormalTimePeriods?: AbnormalTimePeriod[];
    payload?: AnalysisData[];
    nonCorrelatedDetectors?: DetectorDefinition[];
  };
}

/** Correlated event found by a detector. */
export interface DetectorAbnormalTimePeriod {
  startTime?: string;
  endTime?: string;
  message?: string;
  source?: string;
  priority?: number;
  type?:
    | "ServiceIncident"
    | "AppDeployment"
    | "AppCrash"
    | "RuntimeIssueDetected"
    | "AseDeployment"
    | "UserIssue"
    | "PlatformIssue"
    | "Other";
  solutions?: Solution[];
  metaData?: KeyValuePair[][];
}

/** Result of executing a detector. */
export interface DiagnosticDetectorResponse {
  id?: string;
  name?: string;
  kind?: string;
  type?: string;
  properties?: {
    startTime?: string;
    endTime?: string;
    issueDetected?: boolean;
    detectorDefinition?: DetectorDefinition;
    metrics?: DiagnosticMetricSet[];
    abnormalTimePeriods?: DetectorAbnormalTimePeriod[];
    data?: KeyValuePair[][];
    responseMetaData?: { dataSource?: { instructions?: string[]; dataSourceUri?: KeyValuePair[] } };
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** `api-version` query value (default `2019-08-01`). */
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

/** Subscription + resource group scope shared by every operation. */
export interface ResourceScope {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Scope for hosting-environment operations. */
export interface HostingEnvironmentScope extends ResourceScope {
  name: string;
}

/** Scope for site operations. */
export interface SiteScope extends ResourceScope {
  siteName: string;
}

/** Scope for deployment-slot operations. */
export interface SiteSlotScope extends SiteScope {
  slot: string;
}

/** Optional diagnostic time window accepted by detector/analysis calls. */
export interface TimeRange {
  startTime?: string;
  endTime?: string;
  timeGrain?: string;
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

function fillTemplate(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Azure Web Apps Diagnostics API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const categories = await client.listSiteDiagnosticCategories({
 *   subscriptionId, resourceGroupName, siteName,
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET .../hostingEnvironments/{name}/detectors`. */
  listHostingEnvironmentDetectorResponses(
    params: HostingEnvironmentScope,
    options: RequestOptions = {}
  ): Promise<DetectorResponseCollection> {
    return this.request("GET", this.envPath(params, "/detectors"), {}, options);
  }

  /** `GET .../hostingEnvironments/{name}/detectors/{detectorName}`. */
  getHostingEnvironmentDetectorResponse(
    params: HostingEnvironmentScope & { detectorName: string } & TimeRange,
    options: RequestOptions = {}
  ): Promise<DetectorResponse> {
    return this.request(
      "GET",
      this.envPath(params, `/detectors/${encodeURIComponent(params.detectorName)}`),
      rangeQuery(params),
      options
    );
  }

  /** `GET .../sites/{siteName}/detectors`. */
  listSiteDetectorResponses(params: SiteScope, options: RequestOptions = {}): Promise<DetectorResponseCollection> {
    return this.request("GET", this.sitePath(params, "/detectors"), {}, options);
  }

  /** `GET .../sites/{siteName}/detectors/{detectorName}`. */
  getSiteDetectorResponse(
    params: SiteScope & { detectorName: string } & TimeRange,
    options: RequestOptions = {}
  ): Promise<DetectorResponse> {
    return this.request(
      "GET",
      this.sitePath(params, `/detectors/${encodeURIComponent(params.detectorName)}`),
      rangeQuery(params),
      options
    );
  }

  /** `GET .../sites/{siteName}/diagnostics`. */
  listSiteDiagnosticCategories(
    params: SiteScope,
    options: RequestOptions = {}
  ): Promise<DiagnosticCategoryCollection> {
    return this.request("GET", this.sitePath(params, "/diagnostics"), {}, options);
  }

  /** `GET .../sites/{siteName}/diagnostics/{diagnosticCategory}`. */
  getSiteDiagnosticCategory(
    params: SiteScope & { diagnosticCategory: string },
    options: RequestOptions = {}
  ): Promise<DiagnosticCategory> {
    return this.request("GET", this.categoryPath(params, ""), {}, options);
  }

  /** `GET .../diagnostics/{diagnosticCategory}/analyses`. */
  listSiteAnalyses(
    params: SiteScope & { diagnosticCategory: string },
    options: RequestOptions = {}
  ): Promise<DiagnosticAnalysisCollection> {
    return this.request("GET", this.categoryPath(params, "/analyses"), {}, options);
  }

  /** `GET .../diagnostics/{diagnosticCategory}/analyses/{analysisName}`. */
  getSiteAnalysis(
    params: SiteScope & { diagnosticCategory: string; analysisName: string },
    options: RequestOptions = {}
  ): Promise<AnalysisDefinition> {
    return this.request(
      "GET",
      this.categoryPath(params, `/analyses/${encodeURIComponent(params.analysisName)}`),
      {},
      options
    );
  }

  /** `POST .../diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`. */
  executeSiteAnalysis(
    params: SiteScope & { diagnosticCategory: string; analysisName: string } & TimeRange,
    options: RequestOptions = {}
  ): Promise<DiagnosticAnalysis> {
    return this.request(
      "POST",
      this.categoryPath(params, `/analyses/${encodeURIComponent(params.analysisName)}/execute`),
      rangeQuery(params),
      options
    );
  }

  /** `GET .../diagnostics/{diagnosticCategory}/detectors`. */
  listSiteDetectors(
    params: SiteScope & { diagnosticCategory: string },
    options: RequestOptions = {}
  ): Promise<DiagnosticDetectorCollection> {
    return this.request("GET", this.categoryPath(params, "/detectors"), {}, options);
  }

  /** `GET .../diagnostics/{diagnosticCategory}/detectors/{detectorName}`. */
  getSiteDetector(
    params: SiteScope & { diagnosticCategory: string; detectorName: string },
    options: RequestOptions = {}
  ): Promise<DetectorDefinition> {
    return this.request(
      "GET",
      this.categoryPath(params, `/detectors/${encodeURIComponent(params.detectorName)}`),
      {},
      options
    );
  }

  /** `POST .../diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`. */
  executeSiteDetector(
    params: SiteScope & { diagnosticCategory: string; detectorName: string } & TimeRange,
    options: RequestOptions = {}
  ): Promise<DiagnosticDetectorResponse> {
    return this.request(
      "POST",
      this.categoryPath(params, `/detectors/${encodeURIComponent(params.detectorName)}/execute`),
      rangeQuery(params),
      options
    );
  }

  /** `GET .../slots/{slot}/detectors`. */
  listSiteDetectorResponsesSlot(
    params: SiteSlotScope,
    options: RequestOptions = {}
  ): Promise<DetectorResponseCollection> {
    return this.request("GET", this.slotPath(params, "/detectors"), {}, options);
  }

  /** `GET .../slots/{slot}/detectors/{detectorName}`. */
  getSiteDetectorResponseSlot(
    params: SiteSlotScope & { detectorName: string } & TimeRange,
    options: RequestOptions = {}
  ): Promise<DetectorResponse> {
    return this.request(
      "GET",
      this.slotPath(params, `/detectors/${encodeURIComponent(params.detectorName)}`),
      rangeQuery(params),
      options
    );
  }

  /** `GET .../slots/{slot}/diagnostics`. */
  listSiteDiagnosticCategoriesSlot(
    params: SiteSlotScope,
    options: RequestOptions = {}
  ): Promise<DiagnosticCategoryCollection> {
    return this.request("GET", this.slotPath(params, "/diagnostics"), {}, options);
  }

  /** `GET .../slots/{slot}/diagnostics/{diagnosticCategory}`. */
  getSiteDiagnosticCategorySlot(
    params: SiteSlotScope & { diagnosticCategory: string },
    options: RequestOptions = {}
  ): Promise<DiagnosticCategory> {
    return this.request("GET", this.slotCategoryPath(params, ""), {}, options);
  }

  /** `GET .../slots/{slot}/diagnostics/{diagnosticCategory}/analyses`. */
  listSiteAnalysesSlot(
    params: SiteSlotScope & { diagnosticCategory: string },
    options: RequestOptions = {}
  ): Promise<DiagnosticAnalysisCollection> {
    return this.request("GET", this.slotCategoryPath(params, "/analyses"), {}, options);
  }

  /** `GET .../slots/{slot}/diagnostics/{diagnosticCategory}/analyses/{analysisName}`. */
  getSiteAnalysisSlot(
    params: SiteSlotScope & { diagnosticCategory: string; analysisName: string },
    options: RequestOptions = {}
  ): Promise<AnalysisDefinition> {
    return this.request(
      "GET",
      this.slotCategoryPath(params, `/analyses/${encodeURIComponent(params.analysisName)}`),
      {},
      options
    );
  }

  /** `POST .../slots/{slot}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`. */
  executeSiteAnalysisSlot(
    params: SiteSlotScope & { diagnosticCategory: string; analysisName: string } & TimeRange,
    options: RequestOptions = {}
  ): Promise<DiagnosticAnalysis> {
    return this.request(
      "POST",
      this.slotCategoryPath(params, `/analyses/${encodeURIComponent(params.analysisName)}/execute`),
      rangeQuery(params),
      options
    );
  }

  /** `GET .../slots/{slot}/diagnostics/{diagnosticCategory}/detectors`. */
  listSiteDetectorsSlot(
    params: SiteSlotScope & { diagnosticCategory: string },
    options: RequestOptions = {}
  ): Promise<DiagnosticDetectorCollection> {
    return this.request("GET", this.slotCategoryPath(params, "/detectors"), {}, options);
  }

  /** `GET .../slots/{slot}/diagnostics/{diagnosticCategory}/detectors/{detectorName}`. */
  getSiteDetectorSlot(
    params: SiteSlotScope & { diagnosticCategory: string; detectorName: string },
    options: RequestOptions = {}
  ): Promise<DetectorDefinition> {
    return this.request(
      "GET",
      this.slotCategoryPath(params, `/detectors/${encodeURIComponent(params.detectorName)}`),
      {},
      options
    );
  }

  /** `POST .../slots/{slot}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`. */
  executeSiteDetectorSlot(
    params: SiteSlotScope & { diagnosticCategory: string; detectorName: string } & TimeRange,
    options: RequestOptions = {}
  ): Promise<DiagnosticDetectorResponse> {
    return this.request(
      "POST",
      this.slotCategoryPath(params, `/detectors/${encodeURIComponent(params.detectorName)}/execute`),
      rangeQuery(params),
      options
    );
  }

  private envPath(params: HostingEnvironmentScope, suffix: string): string {
    return fillTemplate(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}" +
        suffix,
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName, name: params.name }
    );
  }

  private sitePath(params: SiteScope, suffix: string): string {
    return fillTemplate(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}" +
        suffix,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        siteName: params.siteName,
      }
    );
  }

  private slotPath(params: SiteSlotScope, suffix: string): string {
    return this.sitePath(params, `/slots/${encodeURIComponent(params.slot)}${suffix}`);
  }

  private categoryPath(params: SiteScope & { diagnosticCategory: string }, suffix: string): string {
    return this.sitePath(params, `/diagnostics/${encodeURIComponent(params.diagnosticCategory)}${suffix}`);
  }

  private slotCategoryPath(
    params: SiteSlotScope & { diagnosticCategory: string },
    suffix: string
  ): string {
    return this.slotPath(params, `/diagnostics/${encodeURIComponent(params.diagnosticCategory)}${suffix}`);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        if (this.token !== undefined && this.token.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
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

function rangeQuery(params: TimeRange): Record<string, QueryValue> {
  return { startTime: params.startTime, endTime: params.endTime, timeGrain: params.timeGrain };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
