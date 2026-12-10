/**
 * Zero-dependency TypeScript SDK for the U.S. EPA ECHO Effluent Charts and
 * Reporting REST services (`apisguru-apis-epa.gov-eff-2019.10.15-swagger`).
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
  { method: "GET", path: "/eff_rest_services.download_effluent_chart", operationId: "getEffluentChartDownload" },
  { method: "POST", path: "/eff_rest_services.download_effluent_chart", operationId: "postEffluentChartDownload" },
  { method: "GET", path: "/eff_rest_services.get_effluent_chart", operationId: "getEffluentChart" },
  { method: "POST", path: "/eff_rest_services.get_effluent_chart", operationId: "postEffluentChart" },
  { method: "GET", path: "/eff_rest_services.get_summary_chart", operationId: "getSummaryChart" },
  { method: "POST", path: "/eff_rest_services.get_summary_chart", operationId: "postSummaryChart" },
  { method: "GET", path: "/rest_lookups.cwa_parameters", operationId: "getCwaParameters" },
  { method: "POST", path: "/rest_lookups.cwa_parameters", operationId: "postCwaParameters" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or form parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Output format flag accepted by the ECHO services. */
export type OutputFormat = "JSONP" | "JSON" | "XML";

/** Common parameters shared by every Effluent Charts operation. */
export interface CommonParams {
  /** Output format flag (`JSON` by default on the server). */
  output?: OutputFormat;
  /** JSON-P callback name, used with `JSONP` output only. */
  callback?: string;
}

/** Parameters accepted by the effluent chart operations. */
export interface EffluentParams extends CommonParams {
  /** NPDES permit identifier (required by the service). */
  pId: string;
  /** Three-character point-of-discharge (outfall) code. */
  outfall?: string;
  /** Five-digit numeric parameter code. */
  parameterCode?: string;
  /** Start date (`mm/dd/yyyy`) of the date range of interest. */
  startDate?: string;
  /** End date (`mm/dd/yyyy`) of the date range of interest. */
  endDate?: string;
}

/** Parameters accepted by the CWA parameter lookup operation. */
export interface CwaParameterParams extends CommonParams {
  /** Partial or complete search phrase. */
  searchTerm?: string;
  /** Partial or complete code value. */
  searchCode?: string;
}

/** Lookup value pair returned by the CWA parameter lookup. */
export interface LuValue {
  readonly ValueCode: string;
  readonly ValueDescription: string;
}

/** Root results object of a CWA parameter lookup response. */
export interface RootResults<T> {
  readonly Results: T;
}

/** Results object of the CWA parameter lookup service. */
export interface CwaParametersResults {
  readonly LuValues?: readonly LuValue[];
  readonly Message?: string;
}

/** Discharge monitoring report row of an effluent chart. */
export interface DischargeMonitoringReport {
  readonly VersionNmbr?: string;
  readonly PermFeatureId?: string;
  readonly LimitSetId?: string;
  readonly LimitId?: string;
  readonly LimitValueNmbr?: string;
  readonly DMRValueNmbr?: string;
  readonly DMRUnitDesc?: string;
  readonly MonitoringPeriodEndDate?: string;
  readonly ValueReceivedDate?: string;
  readonly ExceedencePct?: string;
  readonly NPDESViolations?: readonly NpdesViolation[];
}

/** NPDES violation attached to a discharge monitoring report row. */
export interface NpdesViolation {
  readonly NPDESViolationId?: string;
  readonly ViolationCode?: string;
  readonly ViolationDesc?: string;
  readonly ViolationSeverity?: string;
  readonly RNCDetectionDate?: string;
  readonly RNCResolutionDesc?: string;
}

/** Permit feature (outfall) of a detailed effluent chart. */
export interface EffluentPermFeature {
  readonly PermFeatureNmbr?: string;
  readonly PermFeatureTypeCode?: string;
  readonly PermFeatureTypeDesc?: string;
  readonly Parameters?: readonly EffluentParameter[];
}

/** Effluent parameter of a detailed effluent chart. */
export interface EffluentParameter {
  readonly ParameterCode?: string;
  readonly ParameterDesc?: string;
  readonly MonitoringLocationCode?: string;
  readonly MonitoringLocationDesc?: string;
  readonly DischargeMonitoringReports?: readonly DischargeMonitoringReport[];
}

/** Linked permit entry of a summary chart. */
export interface LinkedPermit {
  readonly SourceId?: string;
  readonly CWPName?: string;
  readonly CWPCity?: string;
  readonly CWPState?: string;
  readonly CWPPermitStatusDesc?: string;
  readonly CWPCurrentSNCStatus?: string;
}

/** Permit feature (outfall) of a summary chart. */
export interface SummaryPermFeature {
  readonly PermFeatureNmbr?: string;
  readonly PermFeatureTypeCode?: string;
  readonly PermFeatureTypeDesc?: string;
  readonly Parameters?: readonly SummaryParameter[];
}

/** Parameter compliance rollup of a summary chart. */
export interface SummaryParameter {
  readonly ParameterCode?: string;
  readonly ParameterDesc?: string;
  readonly MaxVioStatus?: string;
  readonly CurrentVioStatus?: string;
}

/** Results object of the detailed effluent chart service. */
export interface EffluentChartResults {
  readonly Message?: string;
  readonly SourceId?: string;
  readonly EPASystem?: string;
  readonly RegistryId?: string;
  readonly Statute?: string;
  readonly CWPName?: string;
  readonly CWPStreet?: string;
  readonly CWPCity?: string;
  readonly CWPState?: string;
  readonly CWPZip?: string;
  readonly CWPPermitStatusDesc?: string;
  readonly CWPMajorMinorStatusFlag?: string;
  readonly CWPPermitTypeDesc?: string;
  readonly CWPCurrentSNCStatus?: string;
  readonly StartDate?: string;
  readonly EndDate?: string;
  readonly PermFeatures?: readonly EffluentPermFeature[];
}

/** Results object of the summary effluent chart service. */
export interface SummaryChartResults {
  readonly Message?: string;
  readonly SourceId?: string;
  readonly EPASystem?: string;
  readonly RegistryId?: string;
  readonly Statute?: string;
  readonly CWPName?: string;
  readonly CWPStreet?: string;
  readonly CWPCity?: string;
  readonly CWPState?: string;
  readonly CWPZip?: string;
  readonly CWPPermitStatusDesc?: string;
  readonly CWPMajorMinorStatusFlag?: string;
  readonly CWPPermitTypeDesc?: string;
  readonly CWPCurrentSNCStatus?: string;
  readonly StartDate?: string;
  readonly EndDate?: string;
  readonly PermFeatures?: readonly SummaryPermFeature[];
  readonly LinkedPermits?: readonly LinkedPermit[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://echodata.epa.gov/echo";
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

function toQuery(source: Record<string, QueryValue>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = String(value);
    }
  }
  return out;
}

/**
 * Typed client for the ECHO Effluent Charts REST services.
 *
 * @example
 * const client = new OrchidClient();
 * const summary = await client.getSummaryChart({ pId: "ALR040033" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    for (const [key, value] of Object.entries(toQuery(query ?? {}))) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** `GET /eff_rest_services.download_effluent_chart` — CSV download of DMR data. */
  getEffluentChartDownload(params: EffluentParams, options: RequestOptions = {}): Promise<string> {
    const path = "/eff_rest_services.download_effluent_chart";
    return this.requestText("GET", path, toQuery(effluentQuery(params)), options);
  }

  /** `POST /eff_rest_services.download_effluent_chart` — CSV download of DMR data. */
  postEffluentChartDownload(params: EffluentParams, options: RequestOptions = {}): Promise<string> {
    const path = "/eff_rest_services.download_effluent_chart";
    return this.requestText("POST", path, toQuery(effluentQuery(params)), options);
  }

  /** `GET /eff_rest_services.get_effluent_chart` — detailed DMR and violation data. */
  getEffluentChart(
    params: EffluentParams,
    options: RequestOptions = {}
  ): Promise<RootResults<EffluentChartResults>> {
    const path = "/eff_rest_services.get_effluent_chart";
    return this.request<RootResults<EffluentChartResults>>(
      "GET",
      path,
      toQuery(effluentQuery(params)),
      options
    );
  }

  /** `POST /eff_rest_services.get_effluent_chart` — detailed DMR and violation data. */
  postEffluentChart(
    params: EffluentParams,
    options: RequestOptions = {}
  ): Promise<RootResults<EffluentChartResults>> {
    const path = "/eff_rest_services.get_effluent_chart";
    return this.request<RootResults<EffluentChartResults>>(
      "POST",
      path,
      toQuery(effluentQuery(params)),
      options
    );
  }

  /** `GET /eff_rest_services.get_summary_chart` — per-outfall compliance summary. */
  getSummaryChart(
    params: EffluentParams,
    options: RequestOptions = {}
  ): Promise<RootResults<SummaryChartResults>> {
    const path = "/eff_rest_services.get_summary_chart";
    return this.request<RootResults<SummaryChartResults>>(
      "GET",
      path,
      toQuery({ p_id: params.pId, output: params.output, callback: params.callback, start_date: params.startDate, end_date: params.endDate }),
      options
    );
  }

  /** `POST /eff_rest_services.get_summary_chart` — per-outfall compliance summary. */
  postSummaryChart(
    params: EffluentParams,
    options: RequestOptions = {}
  ): Promise<RootResults<SummaryChartResults>> {
    const path = "/eff_rest_services.get_summary_chart";
    return this.request<RootResults<SummaryChartResults>>(
      "POST",
      path,
      toQuery({ p_id: params.pId, output: params.output, callback: params.callback, start_date: params.startDate, end_date: params.endDate }),
      options
    );
  }

  /** `GET /rest_lookups.cwa_parameters` — CWA parameter code lookup. */
  getCwaParameters(
    params: CwaParameterParams = {},
    options: RequestOptions = {}
  ): Promise<RootResults<CwaParametersResults>> {
    const path = "/rest_lookups.cwa_parameters";
    return this.request<RootResults<CwaParametersResults>>("GET", path, toQuery(lookupQuery(params)), options);
  }

  /** `POST /rest_lookups.cwa_parameters` — CWA parameter code lookup. */
  postCwaParameters(
    params: CwaParameterParams = {},
    options: RequestOptions = {}
  ): Promise<RootResults<CwaParametersResults>> {
    const path = "/rest_lookups.cwa_parameters";
    return this.request<RootResults<CwaParametersResults>>("POST", path, toQuery(lookupQuery(params)), options);
  }

  private async request<T>(
    method: string,
    path: string,
    params: Record<string, string>,
    options: RequestOptions
  ): Promise<T> {
    const text = await this.send(method, path, params, options, true);
    if (text.length === 0) {
      return undefined as T;
    }
    try {
      return JSON.parse(text) as T;
    } catch {
      throw new ApiError("Malformed JSON response", 200, text);
    }
  }

  private requestText(
    method: string,
    path: string,
    params: Record<string, string>,
    options: RequestOptions
  ): Promise<string> {
    return this.send(method, path, params, options, false);
  }

  private async send(
    method: string,
    path: string,
    params: Record<string, string>,
    options: RequestOptions,
    expectJson: boolean
  ): Promise<string> {
    const isForm = method === "POST";
    const url = this.buildUrl(path, isForm ? {} : params);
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
        headers.set("Accept", expectJson ? "application/json" : "text/csv, application/json;q=0.9");
        let body: string | undefined;
        if (isForm) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          body = new URLSearchParams(params).toString();
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          return text;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, text);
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

function effluentQuery(params: EffluentParams): Record<string, QueryValue> {
  return {
    p_id: params.pId,
    outfall: params.outfall,
    parameter_code: params.parameterCode,
    start_date: params.startDate,
    end_date: params.endDate,
    output: params.output,
    callback: params.callback,
  };
}

function lookupQuery(params: CwaParameterParams): Record<string, QueryValue> {
  return {
    output: params.output,
    callback: params.callback,
    search_term: params.searchTerm,
    search_code: params.searchCode,
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
