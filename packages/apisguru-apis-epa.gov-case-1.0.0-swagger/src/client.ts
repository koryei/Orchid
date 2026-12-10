/**
 * Zero-dependency TypeScript SDK for the U.S. EPA ECHO Enforcement Case Search
 * API (`apisguru-apis-epa.gov-case-1.0.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Canonical paths of the ECHO CASE REST services. */
export const API_PATHS = {
  caseInfo: "/case_rest_services.get_case_info",
  caseReport: "/case_rest_services.get_case_report",
  cases: "/case_rest_services.get_cases",
  casesFromFacility: "/case_rest_services.get_cases_from_facility",
  crCaseReport: "/case_rest_services.get_crcase_report",
  download: "/case_rest_services.get_download",
  facilitiesFromCase: "/case_rest_services.get_facilities_from_case",
  map: "/case_rest_services.get_map",
  qid: "/case_rest_services.get_qid",
  metadata: "/case_rest_services.metadata",
  icisLawSections: "/rest_lookups.icis_law_sections",
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: API_PATHS.caseInfo, operationId: "getCaseInfo" },
  { method: "POST", path: API_PATHS.caseInfo, operationId: "postCaseInfo" },
  { method: "GET", path: API_PATHS.caseReport, operationId: "getCaseReport" },
  { method: "POST", path: API_PATHS.caseReport, operationId: "postCaseReport" },
  { method: "GET", path: API_PATHS.cases, operationId: "getCases" },
  { method: "POST", path: API_PATHS.cases, operationId: "postCases" },
  { method: "GET", path: API_PATHS.casesFromFacility, operationId: "getCasesFromFacility" },
  { method: "POST", path: API_PATHS.casesFromFacility, operationId: "postCasesFromFacility" },
  { method: "GET", path: API_PATHS.crCaseReport, operationId: "getCrCaseReport" },
  { method: "POST", path: API_PATHS.crCaseReport, operationId: "postCrCaseReport" },
  { method: "GET", path: API_PATHS.download, operationId: "getDownload" },
  { method: "POST", path: API_PATHS.download, operationId: "postDownload" },
  { method: "GET", path: API_PATHS.facilitiesFromCase, operationId: "getFacilitiesFromCase" },
  { method: "POST", path: API_PATHS.facilitiesFromCase, operationId: "postFacilitiesFromCase" },
  { method: "GET", path: API_PATHS.map, operationId: "getMap" },
  { method: "POST", path: API_PATHS.map, operationId: "postMap" },
  { method: "GET", path: API_PATHS.qid, operationId: "getQidResults" },
  { method: "POST", path: API_PATHS.qid, operationId: "postQidResults" },
  { method: "GET", path: API_PATHS.metadata, operationId: "getMetadata" },
  { method: "POST", path: API_PATHS.metadata, operationId: "postMetadata" },
  { method: "GET", path: API_PATHS.icisLawSections, operationId: "getIcisLawSections" },
  { method: "POST", path: API_PATHS.icisLawSections, operationId: "postIcisLawSections" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or form parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loose bag of ECHO parameters; concrete interfaces narrow the common ones. */
export interface QueryParams {
  readonly [key: string]: QueryValue;
}

/** Output format flag supported by every ECHO service. */
export type OutputFormat = "JSON" | "JSONP" | "XML";

/** Any decoded ECHO JSON payload. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** A single enforcement case row. */
export interface CaseRecord extends JsonObject {
  readonly CaseNumber?: string;
  readonly CaseName?: string;
  readonly CaseCategoryCode?: string;
  readonly CaseStatusCode?: string;
  readonly PrimaryLaw?: string;
}

/** Result of `get_case_info`. */
export interface CaseInfoResults extends JsonObject {
  readonly Message?: string;
  readonly QueryID?: string;
  readonly QueryRows?: string;
  readonly Cases?: readonly CaseRecord[];
}

/** Result of `get_case_report`. */
export interface CaseReportResults extends JsonObject {
  readonly Message?: string;
  readonly CaseInformation?: JsonObject;
}

/** Result of `get_cases`. */
export interface CasesResults extends JsonObject {
  readonly Message?: string;
  readonly QueryID?: string;
  readonly PageNo?: string;
  readonly QueryRows?: string;
  readonly Cases?: readonly CaseRecord[];
}

/** Result of `get_cases_from_facility` and `get_facilities_from_case`. */
export interface RelatedResults extends JsonObject {
  readonly Results?: JsonObject;
}

/** Result of `get_crcase_report`. */
export interface CrCaseReportResults extends JsonObject {
  readonly Message?: string;
  readonly CRCaseInformation?: JsonObject;
}

/** One map point or cluster. */
export interface MapPoint extends JsonObject {
  readonly LAT?: string;
  readonly LON?: string;
  readonly NAME?: string;
  readonly TYPE?: string;
}

/** Result of `get_map`. */
export interface MapResults extends JsonObject {
  readonly QueryID?: string;
  readonly IconBaseURL?: string;
  readonly PopUpBaseURL?: string;
  readonly MapData?: readonly MapPoint[];
}

/** Result of `get_qid`. */
export interface QidResults extends JsonObject {
  readonly Message?: string;
  readonly QueryID?: string;
  readonly PageNo?: string;
  readonly Cases?: readonly CaseRecord[];
}

/** One metadata column descriptor. */
export interface MetadataColumn extends JsonObject {
  readonly ColumnID?: string;
  readonly ColumnName?: string;
  readonly ObjectName?: string;
}

/** Result of `metadata`. */
export interface MetadataResults extends JsonObject {
  readonly Message?: string;
  readonly ResultColumns?: readonly MetadataColumn[];
}

/** One lookup value. */
export interface LookupValue extends JsonObject {
  readonly ValueCode?: string;
  readonly ValueDescription?: string;
}

/** Result of `rest_lookups.icis_law_sections`. */
export interface LawSectionsResults extends JsonObject {
  readonly Message?: string;
  readonly LuValues?: readonly LookupValue[];
}

/** Parameters shared by the case search services. */
export interface CaseSearchParams extends QueryParams {
  readonly output?: OutputFormat;
  readonly p_case_category?: string;
  readonly p_case_status?: string;
  readonly p_case_number?: string;
  readonly p_from_date?: string;
  readonly p_to_date?: string;
  readonly p_region?: string;
  readonly p_state?: string;
  readonly p_civil_criminal_indicator?: "CI" | "CR" | "ALL";
  readonly queryset?: number;
  readonly responseset?: number;
  readonly callback?: string;
  readonly qcolumns?: string;
}

/** Parameters of the detailed case report services. */
export interface ReportParams extends QueryParams {
  readonly p_id?: string;
  readonly output?: OutputFormat;
  readonly callback?: string;
  readonly mapset?: string;
}

/** Parameters of the download service. */
export interface DownloadParams extends QueryParams {
  readonly qid: string;
  readonly output?: string;
  readonly qcolumns?: string;
}

/** Parameters of the paginated QID service. */
export interface QidParams extends QueryParams {
  readonly qid: string;
  readonly output?: OutputFormat;
  readonly pageno?: number;
  readonly callback?: string;
  readonly newsort?: number;
  readonly descending?: "Y" | "N";
  readonly qcolumns?: string;
}

/** Parameters of the map service. */
export interface MapParams extends QueryParams {
  readonly qid: string;
  readonly output?: OutputFormat;
  readonly callback?: string;
  readonly tablelist?: "Y" | "N";
  readonly c1_lat?: number;
  readonly c1_long?: number;
  readonly c2_lat?: number;
  readonly c2_long?: number;
  readonly mapset?: string;
}

/** Parameters of the metadata service. */
export interface MetadataParams extends QueryParams {
  readonly output?: OutputFormat;
  readonly callback?: string;
}

/** Parameters of the ICIS law section lookup service. */
export interface LawSectionParams extends QueryParams {
  readonly output?: OutputFormat;
  readonly callback?: string;
  readonly statute_code?: string;
  readonly status_flag?: string;
  readonly search_term?: string;
  readonly search_code?: string;
  readonly sort_order?: number;
}

/** Parameters of the facility/case cross-reference services. */
export interface FacilityIdParams extends QueryParams {
  readonly p_id: string;
  readonly output?: OutputFormat;
  readonly callback?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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
  readonly responseType?: "json" | "text";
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

function decode(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function encodeForm(form: QueryParams): URLSearchParams {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(form)) {
    if (value !== undefined && value !== null) {
      body.set(key, String(value));
    }
  }
  return body;
}

/**
 * Typed client for the EPA ECHO Enforcement Case Search API.
 *
 * @example
 * const client = new OrchidClient();
 * const page = await client.getCases({ p_state: "VA", responseset: 50 });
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

  /** Build a validated, same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: QueryParams = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /case_rest_services.get_case_info` */
  getCaseInfo(params: CaseSearchParams = {}, options: RequestOptions = {}): Promise<CaseInfoResults> {
    return this.call<CaseInfoResults>("GET", API_PATHS.caseInfo, params, undefined, options);
  }

  /** `POST /case_rest_services.get_case_info` */
  postCaseInfo(params: CaseSearchParams = {}, options: RequestOptions = {}): Promise<CaseInfoResults> {
    return this.call<CaseInfoResults>("POST", API_PATHS.caseInfo, {}, params, options);
  }

  /** `GET /case_rest_services.get_case_report` */
  getCaseReport(params: ReportParams = {}, options: RequestOptions = {}): Promise<CaseReportResults> {
    return this.call<CaseReportResults>("GET", API_PATHS.caseReport, params, undefined, options);
  }

  /** `POST /case_rest_services.get_case_report` */
  postCaseReport(params: ReportParams = {}, options: RequestOptions = {}): Promise<CaseReportResults> {
    return this.call<CaseReportResults>("POST", API_PATHS.caseReport, {}, params, options);
  }

  /** `GET /case_rest_services.get_cases` */
  getCases(params: CaseSearchParams = {}, options: RequestOptions = {}): Promise<CasesResults> {
    return this.call<CasesResults>("GET", API_PATHS.cases, params, undefined, options);
  }

  /** `POST /case_rest_services.get_cases` */
  postCases(params: CaseSearchParams = {}, options: RequestOptions = {}): Promise<CasesResults> {
    return this.call<CasesResults>("POST", API_PATHS.cases, {}, params, options);
  }

  /** `GET /case_rest_services.get_cases_from_facility` */
  getCasesFromFacility(params: FacilityIdParams, options: RequestOptions = {}): Promise<RelatedResults> {
    return this.call<RelatedResults>("GET", API_PATHS.casesFromFacility, params, undefined, options);
  }

  /** `POST /case_rest_services.get_cases_from_facility` (query parameters per OpenAPI) */
  postCasesFromFacility(params: FacilityIdParams, options: RequestOptions = {}): Promise<RelatedResults> {
    return this.call<RelatedResults>("POST", API_PATHS.casesFromFacility, params, undefined, options);
  }

  /** `GET /case_rest_services.get_crcase_report` */
  getCrCaseReport(params: ReportParams = {}, options: RequestOptions = {}): Promise<CrCaseReportResults> {
    return this.call<CrCaseReportResults>("GET", API_PATHS.crCaseReport, params, undefined, options);
  }

  /** `POST /case_rest_services.get_crcase_report` */
  postCrCaseReport(params: ReportParams = {}, options: RequestOptions = {}): Promise<CrCaseReportResults> {
    return this.call<CrCaseReportResults>("POST", API_PATHS.crCaseReport, {}, params, options);
  }

  /** `GET /case_rest_services.get_download` */
  getDownload(params: DownloadParams, options: RequestOptions = {}): Promise<string> {
    return this.call<string>("GET", API_PATHS.download, params, undefined, { ...options, responseType: "text" });
  }

  /** `POST /case_rest_services.get_download` */
  postDownload(params: DownloadParams, options: RequestOptions = {}): Promise<string> {
    return this.call<string>("POST", API_PATHS.download, {}, params, { ...options, responseType: "text" });
  }

  /** `GET /case_rest_services.get_facilities_from_case` */
  getFacilitiesFromCase(params: FacilityIdParams, options: RequestOptions = {}): Promise<RelatedResults> {
    return this.call<RelatedResults>("GET", API_PATHS.facilitiesFromCase, params, undefined, options);
  }

  /** `POST /case_rest_services.get_facilities_from_case` (query parameters per OpenAPI) */
  postFacilitiesFromCase(params: FacilityIdParams, options: RequestOptions = {}): Promise<RelatedResults> {
    return this.call<RelatedResults>("POST", API_PATHS.facilitiesFromCase, params, undefined, options);
  }

  /** `GET /case_rest_services.get_map` */
  getMap(params: MapParams, options: RequestOptions = {}): Promise<MapResults> {
    return this.call<MapResults>("GET", API_PATHS.map, params, undefined, options);
  }

  /** `POST /case_rest_services.get_map` */
  postMap(params: MapParams, options: RequestOptions = {}): Promise<MapResults> {
    return this.call<MapResults>("POST", API_PATHS.map, {}, params, options);
  }

  /** `GET /case_rest_services.get_qid` */
  getQidResults(params: QidParams, options: RequestOptions = {}): Promise<QidResults> {
    return this.call<QidResults>("GET", API_PATHS.qid, params, undefined, options);
  }

  /** `POST /case_rest_services.get_qid` */
  postQidResults(params: QidParams, options: RequestOptions = {}): Promise<QidResults> {
    return this.call<QidResults>("POST", API_PATHS.qid, {}, params, options);
  }

  /** `GET /case_rest_services.metadata` */
  getMetadata(params: MetadataParams = {}, options: RequestOptions = {}): Promise<MetadataResults> {
    return this.call<MetadataResults>("GET", API_PATHS.metadata, params, undefined, options);
  }

  /** `POST /case_rest_services.metadata` */
  postMetadata(params: MetadataParams = {}, options: RequestOptions = {}): Promise<MetadataResults> {
    return this.call<MetadataResults>("POST", API_PATHS.metadata, {}, params, options);
  }

  /** `GET /rest_lookups.icis_law_sections` */
  getIcisLawSections(params: LawSectionParams = {}, options: RequestOptions = {}): Promise<LawSectionsResults> {
    return this.call<LawSectionsResults>("GET", API_PATHS.icisLawSections, params, undefined, options);
  }

  /** `POST /rest_lookups.icis_law_sections` */
  postIcisLawSections(params: LawSectionParams = {}, options: RequestOptions = {}): Promise<LawSectionsResults> {
    return this.call<LawSectionsResults>("POST", API_PATHS.icisLawSections, {}, params, options);
  }

  private async call<T>(
    method: string,
    path: string,
    query: QueryParams,
    form: QueryParams | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const responseType = options.responseType ?? "json";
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
        headers.set(
          "Accept",
          responseType === "text" ? "text/csv, text/plain" : "application/json, application/xml;q=0.9"
        );
        let body: string | undefined;
        if (form) {
          body = encodeForm(form).toString();
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();

        if (response.ok) {
          if (responseType === "text") {
            return text as T;
          }
          const parsed = decode(text);
          if (parsed === text && text.length > 0) {
            throw new ApiError("Malformed JSON response", response.status, text);
          }
          return parsed as T;
        }

        const errorBody = decode(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, errorBody);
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
