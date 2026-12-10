/**
 * Zero-dependency TypeScript SDK for the Azure Web Apps Diagnostics API
 * (`apisguru-apis-azure.com-web-diagnostics-2016-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WEB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web";
const SITE = `${WEB}/sites/{siteName}`;
const SLOT = `${SITE}/slots/{slot}`;
const ENVIRONMENT = `${WEB}/hostingEnvironments/{name}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${ENVIRONMENT}/detectors`,
    operationId: "Diagnostics_ListHostingEnvironmentDetectorResponses",
  },
  {
    method: "GET",
    path: `${ENVIRONMENT}/detectors/{detectorName}`,
    operationId: "Diagnostics_GetHostingEnvironmentDetectorResponse",
  },
  { method: "GET", path: `${SITE}/detectors`, operationId: "Diagnostics_ListSiteDetectorResponses" },
  { method: "GET", path: `${SITE}/detectors/{detectorName}`, operationId: "Diagnostics_GetSiteDetectorResponse" },
  { method: "GET", path: `${SITE}/diagnostics`, operationId: "Diagnostics_ListSiteDiagnosticCategories" },
  {
    method: "GET",
    path: `${SITE}/diagnostics/{diagnosticCategory}`,
    operationId: "Diagnostics_GetSiteDiagnosticCategory",
  },
  { method: "GET", path: `${SITE}/diagnostics/{diagnosticCategory}/analyses`, operationId: "Diagnostics_ListSiteAnalyses" },
  {
    method: "GET",
    path: `${SITE}/diagnostics/{diagnosticCategory}/analyses/{analysisName}`,
    operationId: "Diagnostics_GetSiteAnalysis",
  },
  {
    method: "POST",
    path: `${SITE}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`,
    operationId: "Diagnostics_ExecuteSiteAnalysis",
  },
  { method: "GET", path: `${SITE}/diagnostics/{diagnosticCategory}/detectors`, operationId: "Diagnostics_ListSiteDetectors" },
  {
    method: "GET",
    path: `${SITE}/diagnostics/{diagnosticCategory}/detectors/{detectorName}`,
    operationId: "Diagnostics_GetSiteDetector",
  },
  {
    method: "POST",
    path: `${SITE}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`,
    operationId: "Diagnostics_ExecuteSiteDetector",
  },
  { method: "GET", path: `${SLOT}/detectors`, operationId: "Diagnostics_ListSiteDetectorResponsesSlot" },
  {
    method: "GET",
    path: `${SLOT}/detectors/{detectorName}`,
    operationId: "Diagnostics_GetSiteDetectorResponseSlot",
  },
  { method: "GET", path: `${SLOT}/diagnostics`, operationId: "Diagnostics_ListSiteDiagnosticCategoriesSlot" },
  {
    method: "GET",
    path: `${SLOT}/diagnostics/{diagnosticCategory}`,
    operationId: "Diagnostics_GetSiteDiagnosticCategorySlot",
  },
  {
    method: "GET",
    path: `${SLOT}/diagnostics/{diagnosticCategory}/analyses`,
    operationId: "Diagnostics_ListSiteAnalysesSlot",
  },
  {
    method: "GET",
    path: `${SLOT}/diagnostics/{diagnosticCategory}/analyses/{analysisName}`,
    operationId: "Diagnostics_GetSiteAnalysisSlot",
  },
  {
    method: "POST",
    path: `${SLOT}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`,
    operationId: "Diagnostics_ExecuteSiteAnalysisSlot",
  },
  {
    method: "GET",
    path: `${SLOT}/diagnostics/{diagnosticCategory}/detectors`,
    operationId: "Diagnostics_ListSiteDetectorsSlot",
  },
  {
    method: "GET",
    path: `${SLOT}/diagnostics/{diagnosticCategory}/detectors/{detectorName}`,
    operationId: "Diagnostics_GetSiteDetectorSlot",
  },
  {
    method: "POST",
    path: `${SLOT}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`,
    operationId: "Diagnostics_ExecuteSiteDetectorSlot",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Name/value pair used across detector payloads. */
export interface NameValuePair {
  readonly name?: string;
  readonly value?: string;
}

/** Column definition of a diagnostic data table. */
export interface DataTableResponseColumn {
  readonly columnName?: string;
  readonly columnType?: string;
  readonly dataType?: string;
}

/** Data table which defines columns and raw row values. */
export interface DataTableResponseObject {
  readonly columns?: readonly DataTableResponseColumn[];
  readonly rows?: readonly (readonly string[])[];
  readonly tableName?: string;
}

/** Instructions for rendering detector data. */
export interface Rendering {
  readonly description?: string;
  readonly renderingType?: "NoGraph" | "Table" | "TimeSeries" | "TimeSeriesPerInstance";
  readonly title?: string;
}

/** Set of data with rendering instructions. */
export interface DiagnosticData {
  readonly renderingProperties?: Rendering;
  readonly table?: DataTableResponseObject;
}

/** Definition of a detector. */
export interface DetectorInfo {
  readonly category?: string;
  readonly description?: string;
  readonly subCategory?: string;
  readonly supportTopicId?: string;
}

/** Class representing a response from a detector. */
export interface DetectorResponse {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly dataset?: readonly DiagnosticData[];
    readonly metadata?: DetectorInfo;
  };
}

/** Collection of detector responses. */
export interface DetectorResponseCollection {
  readonly nextLink?: string;
  readonly value: readonly DetectorResponse[];
}

/** Class representing a diagnostic category. */
export interface DiagnosticCategory {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: { readonly description?: string };
}

/** Collection of diagnostic categories. */
export interface DiagnosticCategoryCollection {
  readonly nextLink?: string;
  readonly value: readonly DiagnosticCategory[];
}

/** Definition of an analysis. */
export interface AnalysisDefinition {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: { readonly description?: string };
}

/** Collection of analyses. */
export interface DiagnosticAnalysisCollection {
  readonly nextLink?: string;
  readonly value: readonly AnalysisDefinition[];
}

/** Class representing a diagnostic analysis done on an application. */
export interface DiagnosticAnalysis {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly startTime?: string;
    readonly endTime?: string;
    readonly abnormalTimePeriods?: readonly AbnormalTimePeriod[];
    readonly payload?: readonly AnalysisData[];
  };
}

/** Class representing an abnormal time period identified in a diagnosis. */
export interface AbnormalTimePeriod {
  readonly startTime?: string;
  readonly endTime?: string;
  readonly events?: readonly DetectorAbnormalTimePeriod[];
  readonly solutions?: readonly Solution[];
}

/** Class representing an abnormal time period detected by a detector. */
export interface DetectorAbnormalTimePeriod {
  readonly startTime?: string;
  readonly endTime?: string;
  readonly message?: string;
  readonly source?: string;
  readonly priority?: number;
  readonly metaData?: readonly (readonly NameValuePair[])[];
  readonly solutions?: readonly Solution[];
}

/** Class representing a solution for a detected problem. */
export interface Solution {
  readonly id?: number;
  readonly displayName?: string;
  readonly order?: number;
  readonly description?: string;
  readonly type?: "QuickSolution" | "DeepInvestigation" | "BestPractices";
  readonly data?: readonly (readonly NameValuePair[])[];
  readonly metadata?: readonly (readonly NameValuePair[])[];
}

/** Detector evidence used during analysis. */
export interface AnalysisData {
  readonly source?: string;
  readonly detectorDefinition?: DetectorDefinition;
  readonly metrics?: readonly DiagnosticMetricSet[];
  readonly data?: readonly (readonly NameValuePair[])[];
}

/** Class representing a detector definition resource. */
export interface DetectorDefinition {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly description?: string;
    readonly displayName?: string;
    readonly isEnabled?: boolean;
    readonly rank?: number;
  };
}

/** Class representing diagnostic metric information. */
export interface DiagnosticMetricSet {
  readonly name?: string;
  readonly unit?: string;
  readonly startTime?: string;
  readonly endTime?: string;
  readonly timeGrain?: string;
  readonly values?: readonly DiagnosticMetricSample[];
}

/** Class representing a diagnostic metric sample. */
export interface DiagnosticMetricSample {
  readonly timestamp?: string;
  readonly roleInstance?: string;
  readonly total?: number;
  readonly maximum?: number;
  readonly minimum?: number;
  readonly isAggregated?: boolean;
}

/** Collection of detector definitions. */
export interface DiagnosticDetectorCollection {
  readonly nextLink?: string;
  readonly value: readonly DetectorDefinition[];
}

/** Response from an executed detector. */
export interface DiagnosticDetectorResponse {
  readonly id?: string;
  readonly kind?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly startTime?: string;
    readonly endTime?: string;
    readonly issueDetected?: boolean;
    readonly detectorDefinition?: DetectorDefinition;
    readonly metrics?: readonly DiagnosticMetricSet[];
    readonly abnormalTimePeriods?: readonly DetectorAbnormalTimePeriod[];
    readonly data?: readonly (readonly NameValuePair[])[];
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Optional time window accepted by analysis and detector execution. */
export interface TimeRangeParams {
  readonly startTime?: string;
  readonly endTime?: string;
  readonly timeGrain?: string;
}

/** Parameters identifying one app or hosting environment. */
export interface SiteParams {
  readonly siteName: string;
}

/** Parameters identifying one deployment slot of an app. */
export interface SlotParams extends SiteParams {
  readonly slot: string;
}

/** Parameters identifying one diagnostic category of an app. */
export interface DiagnosticParams extends SiteParams {
  readonly diagnosticCategory: string;
}

/** Parameters identifying one analysis of a diagnostic category. */
export interface AnalysisParams extends DiagnosticParams {
  readonly analysisName: string;
}

/** Parameters identifying one detector of a diagnostic category. */
export interface DetectorParams extends DiagnosticParams {
  readonly detectorName: string;
}

/** Parameters identifying one detector of an app. */
export interface SiteDetectorParams extends SiteParams {
  readonly detectorName: string;
}

/** Parameters identifying one detector of a hosting environment. */
export interface EnvironmentDetectorParams {
  readonly name: string;
  readonly detectorName: string;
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
const DEFAULT_API_VERSION = "2016-03-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

function timeQuery(range: TimeRangeParams | undefined): Record<string, QueryValue> {
  return {
    startTime: range?.startTime,
    endTime: range?.endTime,
    timeGrain: range?.timeGrain,
  };
}

/**
 * Typed client for the Azure Web Apps Diagnostics API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const categories = await client.listSiteDiagnosticCategories({ siteName: "my-app" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(
    options: ClientOptions & { subscriptionId?: string; resourceGroupName?: string } = {}
  ) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.resourceGroupName = options.resourceGroupName ?? "";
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
    const fallback: Record<string, string> = {
      subscriptionId: this.subscriptionId,
      resourceGroupName: this.resourceGroupName,
    };
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key] ?? fallback[key];
      if (value === undefined || value === "") {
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

  /** `GET .../hostingEnvironments/{name}/detectors` — list environment detector responses. */
  async listHostingEnvironmentDetectorResponses(
    name: string,
    options: RequestOptions = {}
  ): Promise<DetectorResponseCollection> {
    return this.request<DetectorResponseCollection>("GET", `${ENVIRONMENT}/detectors`, { name }, {}, options);
  }

  /** `GET .../hostingEnvironments/{name}/detectors/{detectorName}` — environment detector response. */
  async getHostingEnvironmentDetectorResponse(
    params: EnvironmentDetectorParams,
    range: TimeRangeParams = {},
    options: RequestOptions = {}
  ): Promise<DetectorResponse> {
    return this.request<DetectorResponse>(
      "GET",
      `${ENVIRONMENT}/detectors/{detectorName}`,
      { name: params.name, detectorName: params.detectorName },
      timeQuery(range),
      options
    );
  }

  /** `GET .../sites/{siteName}/detectors` — list site detector responses. */
  async listSiteDetectorResponses(
    params: SiteParams,
    options: RequestOptions = {}
  ): Promise<DetectorResponseCollection> {
    return this.request<DetectorResponseCollection>("GET", `${SITE}/detectors`, { ...params }, {}, options);
  }

  /** `GET .../sites/{siteName}/detectors/{detectorName}` — get a site detector response. */
  async getSiteDetectorResponse(
    params: SiteDetectorParams,
    range: TimeRangeParams = {},
    options: RequestOptions = {}
  ): Promise<DetectorResponse> {
    return this.request<DetectorResponse>(
      "GET",
      `${SITE}/detectors/{detectorName}`,
      { ...params },
      timeQuery(range),
      options
    );
  }

  /** `GET .../sites/{siteName}/diagnostics` — list diagnostic categories. */
  async listSiteDiagnosticCategories(
    params: SiteParams,
    options: RequestOptions = {}
  ): Promise<DiagnosticCategoryCollection> {
    return this.request<DiagnosticCategoryCollection>("GET", `${SITE}/diagnostics`, { ...params }, {}, options);
  }

  /** `GET .../sites/{siteName}/diagnostics/{diagnosticCategory}` — get one diagnostic category. */
  async getSiteDiagnosticCategory(
    params: DiagnosticParams,
    options: RequestOptions = {}
  ): Promise<DiagnosticCategory> {
    return this.request<DiagnosticCategory>(
      "GET",
      `${SITE}/diagnostics/{diagnosticCategory}`,
      { ...params },
      {},
      options
    );
  }

  /** `GET .../diagnostics/{diagnosticCategory}/analyses` — list analyses. */
  async listSiteAnalyses(params: DiagnosticParams, options: RequestOptions = {}): Promise<DiagnosticAnalysisCollection> {
    return this.request<DiagnosticAnalysisCollection>(
      "GET",
      `${SITE}/diagnostics/{diagnosticCategory}/analyses`,
      { ...params },
      {},
      options
    );
  }

  /** `GET .../diagnostics/{diagnosticCategory}/analyses/{analysisName}` — get one analysis. */
  async getSiteAnalysis(params: AnalysisParams, options: RequestOptions = {}): Promise<DiagnosticAnalysis> {
    return this.request<DiagnosticAnalysis>(
      "GET",
      `${SITE}/diagnostics/{diagnosticCategory}/analyses/{analysisName}`,
      { ...params },
      {},
      options
    );
  }

  /** `POST .../analyses/{analysisName}/execute` — execute one analysis. */
  async executeSiteAnalysis(
    params: AnalysisParams,
    range: TimeRangeParams = {},
    options: RequestOptions = {}
  ): Promise<DiagnosticAnalysis> {
    return this.request<DiagnosticAnalysis>(
      "POST",
      `${SITE}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`,
      { ...params },
      timeQuery(range),
      options
    );
  }

  /** `GET .../diagnostics/{diagnosticCategory}/detectors` — list detectors. */
  async listSiteDetectors(
    params: DiagnosticParams,
    options: RequestOptions = {}
  ): Promise<DiagnosticDetectorCollection> {
    return this.request<DiagnosticDetectorCollection>(
      "GET",
      `${SITE}/diagnostics/{diagnosticCategory}/detectors`,
      { ...params },
      {},
      options
    );
  }

  /** `GET .../diagnostics/{diagnosticCategory}/detectors/{detectorName}` — get one detector. */
  async getSiteDetector(params: DetectorParams, options: RequestOptions = {}): Promise<DiagnosticDetectorCollection> {
    return this.request<DiagnosticDetectorCollection>(
      "GET",
      `${SITE}/diagnostics/{diagnosticCategory}/detectors/{detectorName}`,
      { ...params },
      {},
      options
    );
  }

  /** `POST .../detectors/{detectorName}/execute` — execute one detector. */
  async executeSiteDetector(
    params: DetectorParams,
    range: TimeRangeParams = {},
    options: RequestOptions = {}
  ): Promise<DiagnosticDetectorResponse> {
    return this.request<DiagnosticDetectorResponse>(
      "POST",
      `${SITE}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`,
      { ...params },
      timeQuery(range),
      options
    );
  }

  /** `GET .../slots/{slot}/detectors` — list slot detector responses. */
  async listSiteDetectorResponsesSlot(
    params: SlotParams,
    options: RequestOptions = {}
  ): Promise<DetectorResponseCollection> {
    return this.request<DetectorResponseCollection>("GET", `${SLOT}/detectors`, { ...params }, {}, options);
  }

  /** `GET .../slots/{slot}/detectors/{detectorName}` — get a slot detector response. */
  async getSiteDetectorResponseSlot(
    params: SlotParams & { detectorName: string },
    range: TimeRangeParams = {},
    options: RequestOptions = {}
  ): Promise<DetectorResponse> {
    return this.request<DetectorResponse>(
      "GET",
      `${SLOT}/detectors/{detectorName}`,
      { ...params },
      timeQuery(range),
      options
    );
  }

  /** `GET .../slots/{slot}/diagnostics` — list slot diagnostic categories. */
  async listSiteDiagnosticCategoriesSlot(
    params: SlotParams,
    options: RequestOptions = {}
  ): Promise<DiagnosticCategoryCollection> {
    return this.request<DiagnosticCategoryCollection>("GET", `${SLOT}/diagnostics`, { ...params }, {}, options);
  }

  /** `GET .../slots/{slot}/diagnostics/{diagnosticCategory}` — get one slot category. */
  async getSiteDiagnosticCategorySlot(
    params: SlotParams & { diagnosticCategory: string },
    options: RequestOptions = {}
  ): Promise<DiagnosticCategory> {
    return this.request<DiagnosticCategory>(
      "GET",
      `${SLOT}/diagnostics/{diagnosticCategory}`,
      { ...params },
      {},
      options
    );
  }

  /** `GET .../slots/{slot}/diagnostics/{diagnosticCategory}/analyses` — list slot analyses. */
  async listSiteAnalysesSlot(
    params: SlotParams & { diagnosticCategory: string },
    options: RequestOptions = {}
  ): Promise<DiagnosticAnalysisCollection> {
    return this.request<DiagnosticAnalysisCollection>(
      "GET",
      `${SLOT}/diagnostics/{diagnosticCategory}/analyses`,
      { ...params },
      {},
      options
    );
  }

  /** `GET .../slots/{slot}/diagnostics/{diagnosticCategory}/analyses/{analysisName}` — get slot analysis. */
  async getSiteAnalysisSlot(
    params: SlotParams & { diagnosticCategory: string; analysisName: string },
    options: RequestOptions = {}
  ): Promise<DiagnosticAnalysis> {
    return this.request<DiagnosticAnalysis>(
      "GET",
      `${SLOT}/diagnostics/{diagnosticCategory}/analyses/{analysisName}`,
      { ...params },
      {},
      options
    );
  }

  /** `POST .../slots/{slot}/analyses/{analysisName}/execute` — execute slot analysis. */
  async executeSiteAnalysisSlot(
    params: SlotParams & { diagnosticCategory: string; analysisName: string },
    range: TimeRangeParams = {},
    options: RequestOptions = {}
  ): Promise<DiagnosticAnalysis> {
    return this.request<DiagnosticAnalysis>(
      "POST",
      `${SLOT}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`,
      { ...params },
      timeQuery(range),
      options
    );
  }

  /** `GET .../slots/{slot}/diagnostics/{diagnosticCategory}/detectors` — list slot detectors. */
  async listSiteDetectorsSlot(
    params: SlotParams & { diagnosticCategory: string },
    options: RequestOptions = {}
  ): Promise<DiagnosticDetectorCollection> {
    return this.request<DiagnosticDetectorCollection>(
      "GET",
      `${SLOT}/diagnostics/{diagnosticCategory}/detectors`,
      { ...params },
      {},
      options
    );
  }

  /** `GET .../slots/{slot}/diagnostics/{diagnosticCategory}/detectors/{detectorName}` — get slot detector. */
  async getSiteDetectorSlot(
    params: SlotParams & { diagnosticCategory: string; detectorName: string },
    options: RequestOptions = {}
  ): Promise<DiagnosticDetectorCollection> {
    return this.request<DiagnosticDetectorCollection>(
      "GET",
      `${SLOT}/diagnostics/{diagnosticCategory}/detectors/{detectorName}`,
      { ...params },
      {},
      options
    );
  }

  /** `POST .../slots/{slot}/detectors/{detectorName}/execute` — execute slot detector. */
  async executeSiteDetectorSlot(
    params: SlotParams & { diagnosticCategory: string; detectorName: string },
    range: TimeRangeParams = {},
    options: RequestOptions = {}
  ): Promise<DiagnosticDetectorResponse> {
    return this.request<DiagnosticDetectorResponse>(
      "POST",
      `${SLOT}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`,
      { ...params },
      timeQuery(range),
      options
    );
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
    options: RequestOptions
  ): Promise<T> {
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
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
export function createClient(
  options: ClientOptions & { subscriptionId?: string; resourceGroupName?: string } = {}
): OrchidClient {
  return new OrchidClient(options);
}
