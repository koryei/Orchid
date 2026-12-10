/**
 * Zero-dependency TypeScript SDK for the Azure App Service Diagnostics REST API (2018-02-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  kind?: string;
  name?: string;
  type?: string;
}

export interface DetectorInfo {
  category?: string;
  description?: string;
  subCategory?: string;
  supportTopicId?: string;
}

export interface DataSource {
  dataSourceUri?: { name?: string; value?: string }[];
  instructions?: string[];
}

export interface ResponseMetaData {
  dataSource?: DataSource;
}

export interface DataTableResponseColumn {
  columnName?: string;
  columnType?: string;
  dataType?: string;
}

export interface DataTableResponseObject {
  columns?: DataTableResponseColumn[];
  rows?: string[][];
  tableName?: string;
}

export type RenderingType = "NoGraph" | "Table" | "TimeSeries" | "TimeSeriesPerInstance";

export interface Rendering {
  description?: string;
  title?: string;
  type?: RenderingType;
}

export interface DiagnosticData {
  renderingProperties?: Rendering;
  table?: DataTableResponseObject;
}

export interface DetectorResponseProperties {
  dataset?: DiagnosticData[];
  metadata?: DetectorInfo;
}

export interface DetectorResponse extends Resource {
  properties?: DetectorResponseProperties;
}

export interface DetectorResponseCollection {
  nextLink?: string;
  value: DetectorResponse[];
}

export interface DiagnosticCategoryProperties {
  description?: string;
}

export interface DiagnosticCategory extends Resource {
  properties?: DiagnosticCategoryProperties;
}

export interface DiagnosticCategoryCollection {
  nextLink?: string;
  value: DiagnosticCategory[];
}

export interface AnalysisDefinitionProperties {
  description?: string;
}

export interface AnalysisDefinition extends Resource {
  properties?: AnalysisDefinitionProperties;
}

export interface DiagnosticAnalysisCollection {
  nextLink?: string;
  value: AnalysisDefinition[];
}

export interface DetectorDefinitionProperties {
  description?: string;
  displayName?: string;
  isEnabled?: boolean;
  rank?: number;
}

export interface DetectorDefinition extends Resource {
  properties?: DetectorDefinitionProperties;
}

export interface DiagnosticDetectorCollection {
  nextLink?: string;
  value: DetectorDefinition[];
}

export type IssueType =
  | "ServiceIncident"
  | "AppDeployment"
  | "AppCrash"
  | "RuntimeIssueDetected"
  | "AseDeployment"
  | "UserIssue"
  | "PlatformIssue"
  | "Other";

export interface DetectorAbnormalTimePeriod {
  endTime?: string;
  message?: string;
  metaData?: { name?: string; value?: string }[][];
  priority?: number;
  source?: string;
  startTime?: string;
  type?: IssueType;
}

export interface DiagnosticMetricSample {
  isAggregated?: boolean;
  maximum?: number;
  minimum?: number;
  roleInstance?: string;
  timestamp?: string;
  total?: number;
}

export interface DiagnosticMetricSet {
  endTime?: string;
  name?: string;
  startTime?: string;
  timeGrain?: string;
  unit?: string;
  values?: DiagnosticMetricSample[];
}

export interface DiagnosticDetectorResponseProperties {
  abnormalTimePeriods?: DetectorAbnormalTimePeriod[];
  data?: { name?: string; value?: string }[][];
  detectorDefinition?: DetectorDefinition;
  endTime?: string;
  issueDetected?: boolean;
  metrics?: DiagnosticMetricSet[];
  responseMetaData?: ResponseMetaData;
  startTime?: string;
}

export interface DiagnosticDetectorResponse extends Resource {
  properties?: DiagnosticDetectorResponseProperties;
}

export interface AnalysisData {
  data?: { name?: string; value?: string }[][];
  detectorDefinition?: DetectorDefinition;
  detectorMetaData?: ResponseMetaData;
  metrics?: DiagnosticMetricSet[];
  source?: string;
}

export interface Solution {
  data?: { name?: string; value?: string }[][];
  description?: string;
  displayName?: string;
  id?: number;
  metadata?: { name?: string; value?: string }[][];
  order?: number;
  type?: "QuickSolution" | "DeepInvestigation" | "BestPractices";
}

export interface AbnormalTimePeriod {
  endTime?: string;
  events?: DetectorAbnormalTimePeriod[];
  solutions?: Solution[];
  startTime?: string;
}

export interface DiagnosticAnalysisProperties {
  abnormalTimePeriods?: AbnormalTimePeriod[];
  endTime?: string;
  nonCorrelatedDetectors?: DetectorDefinition[];
  payload?: AnalysisData[];
  startTime?: string;
}

export interface DiagnosticAnalysis extends Resource {
  properties?: DiagnosticAnalysisProperties;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
  resourceGroupName: string;
}

export interface HostingEnvironmentScope extends SubscriptionScope {
  name: string;
}

export interface SiteScope extends SubscriptionScope {
  siteName: string;
}

export interface SlotScope extends SiteScope {
  slot: string;
}

export interface TimeRangeParams {
  startTime?: string;
  endTime?: string;
  timeGrain?: string;
}

export type HostingEnvironmentDetectorParams = HostingEnvironmentScope & { detectorName: string } & TimeRangeParams;

export type SiteDetectorParams = SiteScope & { detectorName: string } & TimeRangeParams;

export type SlotDetectorParams = SlotScope & { detectorName: string } & TimeRangeParams;

export type SiteCategoryParams = SiteScope & { diagnosticCategory: string };

export type SlotCategoryParams = SlotScope & { diagnosticCategory: string };

export type SiteAnalysisParams = SiteCategoryParams & { analysisName: string };

export type SlotAnalysisParams = SlotCategoryParams & { analysisName: string };

export type SiteDetectorByNameParams = SiteCategoryParams & { detectorName: string };

export type SlotDetectorByNameParams = SlotCategoryParams & { detectorName: string };

export type ExecuteAnalysisParams = SiteAnalysisParams & TimeRangeParams;

export type ExecuteAnalysisSlotParams = SlotAnalysisParams & TimeRangeParams;

export type ExecuteDetectorParams = SiteDetectorByNameParams & TimeRangeParams;

export type ExecuteDetectorSlotParams = SlotDetectorByNameParams & TimeRangeParams;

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

const WEB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web";
const SITE = `${WEB}/sites/{siteName}`;
const SLOT = `${SITE}/slots/{slot}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: `${WEB}/hostingEnvironments/{name}/detectors`,
    operationId: "Diagnostics_ListHostingEnvironmentDetectorResponses",
  },
  {
    method: "GET",
    path: `${WEB}/hostingEnvironments/{name}/detectors/{detectorName}`,
    operationId: "Diagnostics_GetHostingEnvironmentDetectorResponse",
  },
  {
    method: "GET",
    path: `${SITE}/detectors`,
    operationId: "Diagnostics_ListSiteDetectorResponses",
  },
  {
    method: "GET",
    path: `${SITE}/detectors/{detectorName}`,
    operationId: "Diagnostics_GetSiteDetectorResponse",
  },
  {
    method: "GET",
    path: `${SITE}/diagnostics`,
    operationId: "Diagnostics_ListSiteDiagnosticCategories",
  },
  {
    method: "GET",
    path: `${SITE}/diagnostics/{diagnosticCategory}`,
    operationId: "Diagnostics_GetSiteDiagnosticCategory",
  },
  {
    method: "GET",
    path: `${SITE}/diagnostics/{diagnosticCategory}/analyses`,
    operationId: "Diagnostics_ListSiteAnalyses",
  },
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
  {
    method: "GET",
    path: `${SITE}/diagnostics/{diagnosticCategory}/detectors`,
    operationId: "Diagnostics_ListSiteDetectors",
  },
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
  {
    method: "GET",
    path: `${SLOT}/detectors`,
    operationId: "Diagnostics_ListSiteDetectorResponsesSlot",
  },
  {
    method: "GET",
    path: `${SLOT}/detectors/{detectorName}`,
    operationId: "Diagnostics_GetSiteDetectorResponseSlot",
  },
  {
    method: "GET",
    path: `${SLOT}/diagnostics`,
    operationId: "Diagnostics_ListSiteDiagnosticCategoriesSlot",
  },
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-02-01";
const TIME_GRAIN_PATTERN = /^PT[1-9][0-9]+[SMH]$/;

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function timeQuery(params: TimeRangeParams): Record<string, string | undefined> {
  if (params.timeGrain !== undefined && !TIME_GRAIN_PATTERN.test(params.timeGrain)) {
    throw new Error(`Invalid timeGrain: ${params.timeGrain}`);
  }
  return { startTime: params.startTime, endTime: params.endTime, timeGrain: params.timeGrain };
}

function scopeParams(scope: SubscriptionScope): Record<string, string> {
  return {
    subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
  };
}

function siteParams(scope: SiteScope): Record<string, string> {
  return { ...scopeParams(scope), siteName: requireValue("siteName", scope.siteName) };
}

function slotParams(scope: SlotScope): Record<string, string> {
  return { ...siteParams(scope), slot: requireValue("slot", scope.slot) };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class WebDiagnosticsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503 || response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** List Hosting Environment Detector Responses. */
  async listHostingEnvironmentDetectorResponses(
    params: HostingEnvironmentScope
  ): Promise<DetectorResponseCollection | undefined> {
    const name = requireValue("name", params.name);
    return this.request<DetectorResponseCollection | undefined>(
      "GET",
      buildPath(`${WEB}/hostingEnvironments/{name}/detectors`, { ...scopeParams(params), name }),
      {}
    );
  }

  /** Get Hosting Environment Detector Response. */
  async getHostingEnvironmentDetectorResponse(
    params: HostingEnvironmentDetectorParams
  ): Promise<DetectorResponse | undefined> {
    const name = requireValue("name", params.name);
    const detectorName = requireValue("detectorName", params.detectorName);
    return this.request<DetectorResponse | undefined>(
      "GET",
      buildPath(`${WEB}/hostingEnvironments/{name}/detectors/{detectorName}`, {
        ...scopeParams(params),
        name,
        detectorName,
      }),
      timeQuery(params)
    );
  }

  /** List Site Detector Responses. */
  async listSiteDetectorResponses(params: SiteScope): Promise<DetectorResponseCollection | undefined> {
    return this.request<DetectorResponseCollection | undefined>("GET", buildPath(`${SITE}/detectors`, siteParams(params)), {});
  }

  /** Get site detector response. */
  async getSiteDetectorResponse(params: SiteDetectorParams): Promise<DetectorResponse | undefined> {
    const detectorName = requireValue("detectorName", params.detectorName);
    return this.request<DetectorResponse | undefined>(
      "GET",
      buildPath(`${SITE}/detectors/{detectorName}`, { ...siteParams(params), detectorName }),
      timeQuery(params)
    );
  }

  /** Get Diagnostics Categories. */
  async listSiteDiagnosticCategories(params: SiteScope): Promise<DiagnosticCategoryCollection | undefined> {
    return this.request<DiagnosticCategoryCollection | undefined>(
      "GET",
      buildPath(`${SITE}/diagnostics`, siteParams(params)),
      {}
    );
  }

  /** Get Diagnostics Category. */
  async getSiteDiagnosticCategory(params: SiteCategoryParams): Promise<DiagnosticCategory | undefined> {
    const diagnosticCategory = requireValue("diagnosticCategory", params.diagnosticCategory);
    return this.request<DiagnosticCategory | undefined>(
      "GET",
      buildPath(`${SITE}/diagnostics/{diagnosticCategory}`, { ...siteParams(params), diagnosticCategory }),
      {}
    );
  }

  /** Get Site Analyses. */
  async listSiteAnalyses(params: SiteCategoryParams): Promise<DiagnosticAnalysisCollection | undefined> {
    const diagnosticCategory = requireValue("diagnosticCategory", params.diagnosticCategory);
    return this.request<DiagnosticAnalysisCollection | undefined>(
      "GET",
      buildPath(`${SITE}/diagnostics/{diagnosticCategory}/analyses`, {
        ...siteParams(params),
        diagnosticCategory,
      }),
      {}
    );
  }

  /** Get Site Analysis. */
  async getSiteAnalysis(params: SiteAnalysisParams): Promise<DiagnosticAnalysis | undefined> {
    const diagnosticCategory = requireValue("diagnosticCategory", params.diagnosticCategory);
    const analysisName = requireValue("analysisName", params.analysisName);
    return this.request<DiagnosticAnalysis | undefined>(
      "GET",
      buildPath(`${SITE}/diagnostics/{diagnosticCategory}/analyses/{analysisName}`, {
        ...siteParams(params),
        diagnosticCategory,
        analysisName,
      }),
      {}
    );
  }

  /** Execute Analysis. */
  async executeSiteAnalysis(params: ExecuteAnalysisParams): Promise<DiagnosticAnalysis | undefined> {
    const diagnosticCategory = requireValue("diagnosticCategory", params.diagnosticCategory);
    const analysisName = requireValue("analysisName", params.analysisName);
    return this.request<DiagnosticAnalysis | undefined>(
      "POST",
      buildPath(`${SITE}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`, {
        ...siteParams(params),
        diagnosticCategory,
        analysisName,
      }),
      timeQuery(params)
    );
  }

  /** Get Detectors. */
  async listSiteDetectors(params: SiteCategoryParams): Promise<DiagnosticDetectorCollection | undefined> {
    const diagnosticCategory = requireValue("diagnosticCategory", params.diagnosticCategory);
    return this.request<DiagnosticDetectorCollection | undefined>(
      "GET",
      buildPath(`${SITE}/diagnostics/{diagnosticCategory}/detectors`, {
        ...siteParams(params),
        diagnosticCategory,
      }),
      {}
    );
  }

  /** Get Detector. */
  async getSiteDetector(params: SiteDetectorByNameParams): Promise<DiagnosticDetectorCollection | undefined> {
    const diagnosticCategory = requireValue("diagnosticCategory", params.diagnosticCategory);
    const detectorName = requireValue("detectorName", params.detectorName);
    return this.request<DiagnosticDetectorCollection | undefined>(
      "GET",
      buildPath(`${SITE}/diagnostics/{diagnosticCategory}/detectors/{detectorName}`, {
        ...siteParams(params),
        diagnosticCategory,
        detectorName,
      }),
      {}
    );
  }

  /** Execute Detector. */
  async executeSiteDetector(params: ExecuteDetectorParams): Promise<DiagnosticDetectorResponse | undefined> {
    const diagnosticCategory = requireValue("diagnosticCategory", params.diagnosticCategory);
    const detectorName = requireValue("detectorName", params.detectorName);
    return this.request<DiagnosticDetectorResponse | undefined>(
      "POST",
      buildPath(`${SITE}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`, {
        ...siteParams(params),
        diagnosticCategory,
        detectorName,
      }),
      timeQuery(params)
    );
  }

  /** List Site Detector Responses (slot). */
  async listSiteDetectorResponsesSlot(params: SlotScope): Promise<DetectorResponseCollection | undefined> {
    return this.request<DetectorResponseCollection | undefined>(
      "GET",
      buildPath(`${SLOT}/detectors`, slotParams(params)),
      {}
    );
  }

  /** Get site detector response (slot). */
  async getSiteDetectorResponseSlot(params: SlotDetectorParams): Promise<DetectorResponse | undefined> {
    const detectorName = requireValue("detectorName", params.detectorName);
    return this.request<DetectorResponse | undefined>(
      "GET",
      buildPath(`${SLOT}/detectors/{detectorName}`, { ...slotParams(params), detectorName }),
      timeQuery(params)
    );
  }

  /** Get Diagnostics Categories (slot). */
  async listSiteDiagnosticCategoriesSlot(params: SlotScope): Promise<DiagnosticCategoryCollection | undefined> {
    return this.request<DiagnosticCategoryCollection | undefined>(
      "GET",
      buildPath(`${SLOT}/diagnostics`, slotParams(params)),
      {}
    );
  }

  /** Get Diagnostics Category (slot). */
  async getSiteDiagnosticCategorySlot(params: SlotCategoryParams): Promise<DiagnosticCategory | undefined> {
    const diagnosticCategory = requireValue("diagnosticCategory", params.diagnosticCategory);
    return this.request<DiagnosticCategory | undefined>(
      "GET",
      buildPath(`${SLOT}/diagnostics/{diagnosticCategory}`, { ...slotParams(params), diagnosticCategory }),
      {}
    );
  }

  /** Get Site Analyses (slot). */
  async listSiteAnalysesSlot(params: SlotCategoryParams): Promise<DiagnosticAnalysisCollection | undefined> {
    const diagnosticCategory = requireValue("diagnosticCategory", params.diagnosticCategory);
    return this.request<DiagnosticAnalysisCollection | undefined>(
      "GET",
      buildPath(`${SLOT}/diagnostics/{diagnosticCategory}/analyses`, {
        ...slotParams(params),
        diagnosticCategory,
      }),
      {}
    );
  }

  /** Get Site Analysis (slot). */
  async getSiteAnalysisSlot(params: SlotAnalysisParams): Promise<DiagnosticAnalysis | undefined> {
    const diagnosticCategory = requireValue("diagnosticCategory", params.diagnosticCategory);
    const analysisName = requireValue("analysisName", params.analysisName);
    return this.request<DiagnosticAnalysis | undefined>(
      "GET",
      buildPath(`${SLOT}/diagnostics/{diagnosticCategory}/analyses/{analysisName}`, {
        ...slotParams(params),
        diagnosticCategory,
        analysisName,
      }),
      {}
    );
  }

  /** Execute Analysis (slot). */
  async executeSiteAnalysisSlot(params: ExecuteAnalysisSlotParams): Promise<DiagnosticAnalysis | undefined> {
    const diagnosticCategory = requireValue("diagnosticCategory", params.diagnosticCategory);
    const analysisName = requireValue("analysisName", params.analysisName);
    return this.request<DiagnosticAnalysis | undefined>(
      "POST",
      buildPath(`${SLOT}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`, {
        ...slotParams(params),
        diagnosticCategory,
        analysisName,
      }),
      timeQuery(params)
    );
  }

  /** Get Detectors (slot). */
  async listSiteDetectorsSlot(params: SlotCategoryParams): Promise<DiagnosticDetectorCollection | undefined> {
    const diagnosticCategory = requireValue("diagnosticCategory", params.diagnosticCategory);
    return this.request<DiagnosticDetectorCollection | undefined>(
      "GET",
      buildPath(`${SLOT}/diagnostics/{diagnosticCategory}/detectors`, {
        ...slotParams(params),
        diagnosticCategory,
      }),
      {}
    );
  }

  /** Get Detector (slot). */
  async getSiteDetectorSlot(params: SlotDetectorByNameParams): Promise<DiagnosticDetectorCollection | undefined> {
    const diagnosticCategory = requireValue("diagnosticCategory", params.diagnosticCategory);
    const detectorName = requireValue("detectorName", params.detectorName);
    return this.request<DiagnosticDetectorCollection | undefined>(
      "GET",
      buildPath(`${SLOT}/diagnostics/{diagnosticCategory}/detectors/{detectorName}`, {
        ...slotParams(params),
        diagnosticCategory,
        detectorName,
      }),
      {}
    );
  }

  /** Execute Detector (slot). */
  async executeSiteDetectorSlot(
    params: ExecuteDetectorSlotParams
  ): Promise<DiagnosticDetectorResponse | undefined> {
    const diagnosticCategory = requireValue("diagnosticCategory", params.diagnosticCategory);
    const detectorName = requireValue("detectorName", params.detectorName);
    return this.request<DiagnosticDetectorResponse | undefined>(
      "POST",
      buildPath(`${SLOT}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`, {
        ...slotParams(params),
        diagnosticCategory,
        detectorName,
      }),
      timeQuery(params)
    );
  }
}

export function createClient(options: ClientOptions = {}): WebDiagnosticsClient {
  return new WebDiagnosticsClient(options);
}
