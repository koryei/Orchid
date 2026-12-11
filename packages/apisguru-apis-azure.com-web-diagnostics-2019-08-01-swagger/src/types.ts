/** Public types of the Azure Web Apps Diagnostics SDK. */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

/** Constructor options for `OrchidClient`. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure AD bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Single-flight async token provider (OAuth refresh), used when `token` is absent. */
  tokenProvider?: () => Promise<string>;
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
  /** Largest response body accepted, in bytes (default 8 MiB). */
  maxResponseBytes?: number;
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

/** Error thrown for non-2xx responses, malformed payloads or refused input. */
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
