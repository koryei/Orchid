/**
 * Zero-dependency TypeScript SDK for the Azure Web Apps Diagnostics API
 * (`apisguru-apis-azure.com-web-diagnostics-2016-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation lives in one compact route table (`ROUTES`) and the typed
 * methods are installed from it, so the shipped bundle stays tiny.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WEB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web";

/** Scope letter -> path prefix. `e` environment, `s` site, `l` slot. */
const SCOPES = {
  e: `${WEB}/hostingEnvironments/{name}`,
  s: `${WEB}/sites/{siteName}`,
  l: `${WEB}/sites/{siteName}/slots/{slot}`,
};

/**
 * `[method, scope, tail, methodName]` for 100% of the OpenAPI operations.
 * The operation id is derived from the method name (`Diagnostics_` + PascalCase).
 */
const ROUTES: readonly (readonly [string, string, string, string])[] = [
  ["GET", "e", "/detectors", "listHostingEnvironmentDetectorResponses"],
  ["GET", "e", "/detectors/{detectorName}", "getHostingEnvironmentDetectorResponse"],
  ["GET", "s", "/detectors", "listSiteDetectorResponses"],
  ["GET", "s", "/detectors/{detectorName}", "getSiteDetectorResponse"],
  ["GET", "s", "/diagnostics", "listSiteDiagnosticCategories"],
  ["GET", "s", "/diagnostics/{diagnosticCategory}", "getSiteDiagnosticCategory"],
  ["GET", "s", "/diagnostics/{diagnosticCategory}/analyses", "listSiteAnalyses"],
  ["GET", "s", "/diagnostics/{diagnosticCategory}/analyses/{analysisName}", "getSiteAnalysis"],
  ["POST", "s", "/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute", "executeSiteAnalysis"],
  ["GET", "s", "/diagnostics/{diagnosticCategory}/detectors", "listSiteDetectors"],
  ["GET", "s", "/diagnostics/{diagnosticCategory}/detectors/{detectorName}", "getSiteDetector"],
  ["POST", "s", "/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute", "executeSiteDetector"],
  ["GET", "l", "/detectors", "listSiteDetectorResponsesSlot"],
  ["GET", "l", "/detectors/{detectorName}", "getSiteDetectorResponseSlot"],
  ["GET", "l", "/diagnostics", "listSiteDiagnosticCategoriesSlot"],
  ["GET", "l", "/diagnostics/{diagnosticCategory}", "getSiteDiagnosticCategorySlot"],
  ["GET", "l", "/diagnostics/{diagnosticCategory}/analyses", "listSiteAnalysesSlot"],
  ["GET", "l", "/diagnostics/{diagnosticCategory}/analyses/{analysisName}", "getSiteAnalysisSlot"],
  ["POST", "l", "/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute", "executeSiteAnalysisSlot"],
  ["GET", "l", "/diagnostics/{diagnosticCategory}/detectors", "listSiteDetectorsSlot"],
  ["GET", "l", "/diagnostics/{diagnosticCategory}/detectors/{detectorName}", "getSiteDetectorSlot"],
  ["POST", "l", "/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute", "executeSiteDetectorSlot"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, scope, tail, name]) => ({
  method,
  path: `${SCOPES[scope as "e"]}${tail}`,
  operationId: `Diagnostics_${name.charAt(0).toUpperCase()}${name.slice(1)}`,
}));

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
  accessToken?: string | (() => string | undefined | Promise<string | undefined>);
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

const POLLUTED_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const UNSAFE_PATH_PATTERN = /\.\.|[/\\%?#]|%2e|%2f|%5c|%25/i;
const CONTROL_PATTERN = /[\r\n\0]/;

/**
 * Error messages never echo caller-supplied values, so a bearer token or a
 * hostile path segment can never leak back through an exception message.
 */
function sanitizeHeaderValue(value: string): string {
  if (CONTROL_PATTERN.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$&'*+\-.^_`|~]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function sanitizePathParam(key: string, value: PathValue): string {
  const raw = String(value);
  if (UNSAFE_PATH_PATTERN.test(raw)) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return encodeURIComponent(raw);
}

function sanitizeQueryKey(key: string): string {
  if (key.length === 0 || key.length > 256 || CONTROL_PATTERN.test(key) || POLLUTED_KEYS.has(key)) {
    throw new Error("Unsafe query parameter name");
  }
  return key;
}

function sanitizeQueryValue(key: string, value: QueryValue): string {
  const raw = String(value);
  if (CONTROL_PATTERN.test(raw)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
  if (raw.length > 8192) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  return raw;
}

/** Redact known secret values from any text that would reach a log or an error message. */
function redact(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseBody(text: string, ok: boolean, status: number, path: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response for ${path}`, status, undefined);
    }
    return text;
  }
}

function timeQuery(range: TimeRangeParams | undefined): Record<string, QueryValue> {
  return { startTime: range?.startTime, endTime: range?.endTime, timeGrain: range?.timeGrain };
}

/** Tails that accept the optional `startTime`/`endTime`/`timeGrain` window. */
const RANGE_TAIL = /\/execute$|\/detectors\/\{detectorName}$/;

/** Typed surface installed on {@link OrchidClient} from the route table. */
interface OrchidApi {
  listHostingEnvironmentDetectorResponses(
    name: string,
    options?: RequestOptions
  ): Promise<DetectorResponseCollection>;
  getHostingEnvironmentDetectorResponse(
    params: EnvironmentDetectorParams,
    range?: TimeRangeParams,
    options?: RequestOptions
  ): Promise<DetectorResponse>;
  listSiteDetectorResponses(params: SiteParams, options?: RequestOptions): Promise<DetectorResponseCollection>;
  getSiteDetectorResponse(
    params: SiteDetectorParams,
    range?: TimeRangeParams,
    options?: RequestOptions
  ): Promise<DetectorResponse>;
  listSiteDiagnosticCategories(params: SiteParams, options?: RequestOptions): Promise<DiagnosticCategoryCollection>;
  getSiteDiagnosticCategory(params: DiagnosticParams, options?: RequestOptions): Promise<DiagnosticCategory>;
  listSiteAnalyses(params: DiagnosticParams, options?: RequestOptions): Promise<DiagnosticAnalysisCollection>;
  getSiteAnalysis(params: AnalysisParams, options?: RequestOptions): Promise<DiagnosticAnalysis>;
  executeSiteAnalysis(
    params: AnalysisParams,
    range?: TimeRangeParams,
    options?: RequestOptions
  ): Promise<DiagnosticAnalysis>;
  listSiteDetectors(params: DiagnosticParams, options?: RequestOptions): Promise<DiagnosticDetectorCollection>;
  getSiteDetector(params: DetectorParams, options?: RequestOptions): Promise<DiagnosticDetectorCollection>;
  executeSiteDetector(
    params: DetectorParams,
    range?: TimeRangeParams,
    options?: RequestOptions
  ): Promise<DiagnosticDetectorResponse>;
  listSiteDetectorResponsesSlot(params: SlotParams, options?: RequestOptions): Promise<DetectorResponseCollection>;
  getSiteDetectorResponseSlot(
    params: SlotParams & { detectorName: string },
    range?: TimeRangeParams,
    options?: RequestOptions
  ): Promise<DetectorResponse>;
  listSiteDiagnosticCategoriesSlot(
    params: SlotParams,
    options?: RequestOptions
  ): Promise<DiagnosticCategoryCollection>;
  getSiteDiagnosticCategorySlot(
    params: SlotParams & { diagnosticCategory: string },
    options?: RequestOptions
  ): Promise<DiagnosticCategory>;
  listSiteAnalysesSlot(
    params: SlotParams & { diagnosticCategory: string },
    options?: RequestOptions
  ): Promise<DiagnosticAnalysisCollection>;
  getSiteAnalysisSlot(
    params: SlotParams & { diagnosticCategory: string; analysisName: string },
    options?: RequestOptions
  ): Promise<DiagnosticAnalysis>;
  executeSiteAnalysisSlot(
    params: SlotParams & { diagnosticCategory: string; analysisName: string },
    range?: TimeRangeParams,
    options?: RequestOptions
  ): Promise<DiagnosticAnalysis>;
  listSiteDetectorsSlot(
    params: SlotParams & { diagnosticCategory: string },
    options?: RequestOptions
  ): Promise<DiagnosticDetectorCollection>;
  getSiteDetectorSlot(
    params: SlotParams & { diagnosticCategory: string; detectorName: string },
    options?: RequestOptions
  ): Promise<DiagnosticDetectorCollection>;
  executeSiteDetectorSlot(
    params: SlotParams & { diagnosticCategory: string; detectorName: string },
    range?: TimeRangeParams,
    options?: RequestOptions
  ): Promise<DiagnosticDetectorResponse>;
}

/** Error raised when the per-attempt timeout fires: named `AbortError`, never retried silently. */
function timeoutError(): Error {
  const error = new Error("AbortError");
  error.name = "AbortError";
  return error;
}

/** Error raised when the caller aborts: no further retries are attempted. */
function callerAbortError(): Error {
  const error = new Error("aborted");
  error.name = "AbortError";
  return error;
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
  /** api version, token provider, headers, timeout, retries, backoff, fetch. */
  private v: string;
  private k: ClientOptions["accessToken"];
  private h: Readonly<Record<string, string>>;
  private t: number;
  private m: number;
  private d: number;
  private f: FetchLike;
  private c: string | undefined;
  private p: Promise<string | undefined> | null = null;

  static {
    const proto = OrchidClient.prototype as unknown as Record<string, unknown>;
    for (const route of ROUTES) {
      proto[route[3]] = function (this: OrchidClient, ...args: unknown[]): Promise<unknown> {
        return this.dispatch(route, args);
      };
    }
  }

  constructor(options: ClientOptions & { subscriptionId?: string; resourceGroupName?: string } = {}) {
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.subscriptionId = options.subscriptionId ?? "";
    this.resourceGroupName = options.resourceGroupName ?? "";
    this.v = options.apiVersion ?? "2016-03-01";
    this.k = options.accessToken;
    const safeHeaders: Record<string, string> = Object.create(null) as Record<string, string>;
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      safeHeaders[sanitizeHeaderName(key)] = sanitizeHeaderValue(value);
    }
    this.h = safeHeaders;
    this.t = options.timeoutMs ?? 15_000;
    this.m = options.maxRetries ?? 2;
    this.d = options.baseDelayMs ?? 50;
    this.f = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    if (pathTemplate.includes("://") || pathTemplate.startsWith("//")) {
      throw new Error("Unsafe path template");
    }
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username !== "" || base.password !== "") {
      throw new Error("Base URL must not embed credentials");
    }
    const fallback: Record<string, string> = {
      subscriptionId: this.subscriptionId,
      resourceGroupName: this.resourceGroupName,
    };
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      if (POLLUTED_KEYS.has(key)) {
        throw new Error(`Unsafe path parameter: ${key}`);
      }
      const value = Object.prototype.hasOwnProperty.call(pathParams, key)
        ? pathParams[key]
        : Object.prototype.hasOwnProperty.call(fallback, key)
          ? fallback[key]
          : undefined;
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${resolved.startsWith("/") ? "" : "/"}${resolved}`);
    if (url.origin !== base.origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(sanitizeQueryKey(key), sanitizeQueryValue(key, value));
      }
    }
    return url;
  }

  /** Resolve the access token once, collapsing concurrent refreshes into one call. */
  private async resolveToken(): Promise<string | undefined> {
    const provider = this.k;
    if (typeof provider !== "function") {
      return provider;
    }
    if (this.c !== undefined) {
      return this.c;
    }
    this.p ??= (async (): Promise<string | undefined> => {
      const token = await provider();
      if (token !== undefined) {
        sanitizeHeaderValue(token);
      }
      this.c = token;
      return token;
    })();
    const pending = this.p;
    try {
      return await pending;
    } finally {
      if (this.p === pending) {
        this.p = null;
      }
    }
  }

  /** Issue one operation with timeout, retry/backoff and secret redaction. */
  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, { ...query, "api-version": options.apiVersion ?? this.v });
    let lastError: unknown = null;
    let token: string | undefined;

    for (let attempt = 0; attempt <= this.m; attempt += 1) {
      if (options.signal?.aborted) {
        throw callerAbortError();
      }
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.t);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.h)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.f(url, { method, headers, signal: controller.signal });
        const parsed = parseBody(await response.text(), response.ok, response.status, path);

        if (response.ok) {
          return parsed as T;
        }
        if ([429, 502, 503, 504].includes(response.status) && attempt < this.m) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redact(`HTTP ${response.status} for ${method} ${path}`, [token ?? ""]),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
          throw callerAbortError();
        }
        lastError = timedOut ? timeoutError() : error;
        if (attempt < this.m) {
          await sleep(this.d * (attempt + 1));
          continue;
        }
        throw redactError(lastError, [token ?? ""]);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw redactError(lastError, [token ?? ""]);
    }
    throw new Error(redact(`Request failed: ${method} ${path}`, [token ?? ""]));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.d * (attempt + 1);
  }

  /** Dispatch one route-table entry; shared by every installed operation method. */
  private dispatch(route: readonly [string, string, string, string], args: readonly unknown[]): Promise<unknown> {
    const first = args[0];
    const params: Record<string, PathValue> =
      typeof first === "string" ? { name: first } : ((first ?? {}) as Record<string, PathValue>);
    const ranged = RANGE_TAIL.test(route[2]);
    const range = ranged ? (args[1] as TimeRangeParams | undefined) : undefined;
    const options = (ranged ? args[2] : args[1]) as RequestOptions | undefined;
    return this.request(route[0], `${SCOPES[route[1] as "e"]}${route[2]}`, params, timeQuery(range), options ?? {});
  }
}

/** Typed operation methods are installed on the class from {@link ROUTES}. */
export interface OrchidClient extends OrchidApi {}

/** Replace any secret occurrence inside an error message while keeping the error class. */
function redactError(error: unknown, secrets: readonly string[]): unknown {
  if (error instanceof Error) {
    const message = redact(error.message, secrets);
    if (message !== error.message) {
      const safe = new Error(message);
      safe.name = error.name;
      return safe;
    }
  }
  return error;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(
  options: ClientOptions & { subscriptionId?: string; resourceGroupName?: string } = {}
): OrchidClient {
  return new OrchidClient(options);
}
