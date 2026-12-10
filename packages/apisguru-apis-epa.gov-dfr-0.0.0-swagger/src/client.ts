/**
 * Zero-dependency TypeScript SDK for the U.S. EPA ECHO Detailed Facility Report
 * (DFR) REST services (`apisguru-apis-epa.gov-dfr-0.0.0-swagger`).
 *
 * Every operation uses only Web Standards: `fetch`, `URL`, `URLSearchParams`,
 * `Headers` and `AbortController`.
 */
import {
  assertSafeKey,
  assertSafePath,
  assertSafeScalar,
  parseBaseUrl,
  redactSecrets,
  sanitizeErrorBody,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or form parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** HTTP verbs used by the DFR REST services. */
export type HttpMethod = "GET" | "POST";

/** Output format flag accepted by the `output` parameter. */
export type DfrOutput = "JSON" | "JSONP" | "XML";

/** Parameters shared by the DFR REST services. */
export interface DfrQuery {
  /** EPA FRS REGISTRY_ID or a program identifier (HANDLER_ID, SCSC, NPDES_ID, PWS_ID). */
  p_id?: string;
  /** Output format: JSON (default), JSONP or XML. */
  output?: DfrOutput;
  /** JSONP callback name, only used with JSONP output. */
  callback?: string;
  /** Single system acronym used to filter results (e.g. CAA, CWA, RCRA). */
  p_system?: string;
  /** NPDES permit identifier used by the D80/D90 download. */
  p_npdes_id?: string;
  /** Whether MISSING or LATE DMR measurements are downloaded. */
  p_missinglate?: "MISSING" | "LATE";
  /** Time frame type for the D80/D90 download: MONTH or QUARTER. */
  p_qmtype?: "MONTH" | "QUARTER";
  /** Month or quarter number (1-39) for the D80/D90 download. */
  p_qmvalue?: string;
}

/** Parameters of the DFR data services: `p_id` is required by the OpenAPI document. */
export type DfrParams = DfrQuery & { p_id: string };

/** Parameters of the D80/D90 detail service. */
export type D80d90Params = DfrParams &
  Pick<DfrQuery, "p_npdes_id" | "p_missinglate" | "p_qmtype" | "p_qmvalue">;

/** Root object returned by the DFR REST services (`{ "Results": { ... } }`). */
export interface DfrResponse {
  readonly Results?: Record<string, unknown>;
  readonly [key: string]: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the ECHO server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum accepted response body in characters (default 4 MiB). */
  maxResponseBytes?: number;
  /** Bearer token provider; use a single-flight cache such as `TokenVault`. */
  tokenProvider?: () => Promise<string>;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  /** Caller abort signal, forwarded to the in-flight request. */
  signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed JSON payloads. */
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

/** Server root declared by the OpenAPI document. */
export const DFR_BASE_URL = "https://echodata.epa.gov/echo";

/** Path prefix shared by every DFR REST operation. */
const SVC = "/dfr_rest_services.";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const DEFAULT_MAX_RESPONSE_BYTES = 4 * 1024 * 1024;

/** Operation keys of the DFR REST services (each one supports GET and POST). */
export const DFR_SERVICES = [
  "air_3_yr_download",
  "cwa_3_yr_effluent_download",
  "cwa_3_yr_sepscs_download",
  "get_air_compliance",
  "get_air_quality",
  "get_aws_docs",
  "get_case_formal_actions",
  "get_compliance_history",
  "get_compliance_summary",
  "get_csv",
  "get_cwa_3yr_compliance",
  "get_cwa_3yr_d80d90_counts",
  "get_cwa_cs_compliance",
  "get_cwa_eff_alr",
  "get_cwa_eff_alr_exp",
  "get_cwa_eff_compliance",
  "get_cwa_eff_compliance_exp",
  "get_cwa_ps_compliance",
  "get_cwa_rnc_compliance",
  "get_cwa_se_compliance",
  "get_d80d90s_details",
  "get_demographics_by_id",
  "get_dfr",
  "get_ejscreen_indexes",
  "get_enforcement_summary",
  "get_extract_dates",
  "get_formal_actions",
  "get_icis_formal_actions",
  "get_inspections",
  "get_map",
  "get_naics",
  "get_notices",
  "get_permits",
  "get_rcra_compliance",
  "get_sdwa_lead_and_copper",
  "get_sdwa_sanitary_surveys",
  "get_sdwa_site_visits",
  "get_sdwa_violations",
  "get_sdwis_compliance",
  "get_sic_codes",
  "get_spatial_metadata",
  "get_tri_history",
  "get_tri_releases",
  "get_tribes",
  "get_water_quality",
  "get_water_quality_details",
  "rcra_3_yr_download",
] as const;

/** A DFR REST operation key, e.g. `"get_dfr"`. */
export type DfrServiceKey = (typeof DFR_SERVICES)[number];

/** Operations that stream a CSV/binary payload instead of a JSON model. */
const DOWNLOAD_KEYS = new Set<string>([
  "air_3_yr_download",
  "cwa_3_yr_effluent_download",
  "cwa_3_yr_sepscs_download",
  "get_csv",
  "rcra_3_yr_download",
]);

/** The only POST operation whose OpenAPI document declares query parameters. */
const POST_QUERY_KEYS = new Set<string>(["get_d80d90s_details"]);

/** True when the operation streams a CSV/binary payload instead of JSON. */
export function isDownloadOperation(key: string): boolean {
  return DOWNLOAD_KEYS.has(key);
}

function capitalize(part: string): string {
  return part.charAt(0).toUpperCase() + part.slice(1);
}

/** camelCase operation id for a service key, e.g. `get_dfr` -> `getDfr`. */
function operationId(method: HttpMethod, key: string): string {
  const base = key.startsWith("get_") ? key.slice(4) : key;
  const parts = base.split("_").filter((part) => part.length > 0);
  return method.toLowerCase() + parts.map(capitalize).join("");
}

/** 100% of the operations defined in the OpenAPI document (47 paths, 94 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = DFR_SERVICES.flatMap((key) => [
  { method: "GET", path: `${SVC}${key}`, operationId: operationId("GET", key) },
  { method: "POST", path: `${SVC}${key}`, operationId: operationId("POST", key) },
]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeForm(params: DfrQuery): string {
  const form = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      assertSafeKey(key);
      const text = String(value);
      assertSafeScalar(text, key);
      form.set(key, text);
    }
  }
  return form.toString();
}

function parseErrorBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function parsePayload(text: string, contentType: string): unknown {
  if (text.length === 0) {
    return null;
  }
  const looksJson = contentType.toLowerCase().includes("json") || /^\s*[[{]/.test(text);
  if (!looksJson) {
    return text;
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError("Malformed JSON response", 200, redactSecrets(text.slice(0, 512)));
  }
}

/**
 * Typed client for the EPA ECHO Detailed Facility Report REST services.
 *
 * @example
 * const client = new OrchidClient();
 * const dfr = await client.getDfr({ p_id: "110020837601" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DFR_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.tokenProvider = options.tokenProvider;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = parseBaseUrl(base);
    const relative = path.startsWith("/") ? path : `/${path}`;
    assertSafePath(relative);
    const url = new URL(`${base}${relative}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        assertSafeKey(key);
        const text = String(value);
        assertSafeScalar(text, key);
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /**
   * Execute any DFR REST operation by service key.
   *
   * GET parameters are sent in the query string; POST parameters are sent as an
   * `application/x-www-form-urlencoded` body, except for the single POST that
   * the OpenAPI document declares with query parameters.
   */
  async call<T = DfrResponse>(
    method: HttpMethod,
    key: DfrServiceKey,
    params: DfrQuery = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const path = `${SVC}${key}`;
    const asQuery = method === "GET" || POST_QUERY_KEYS.has(key);
    const query: Record<string, QueryValue> = asQuery ? { ...params } : {};
    const body = asQuery ? undefined : encodeForm(params);
    return this.send<T>(method, path, this.buildUrl(path, query), body, options);
  }

  private async send<T>(
    method: HttpMethod,
    path: string,
    url: URL,
    body: string | undefined,
    options: RequestOptions
  ): Promise<T> {
    const bearer = this.tokenProvider === undefined ? undefined : await this.tokenProvider();
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        if (bearer !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(bearer)}`);
        }
        headers.set("Accept", "application/json, text/csv;q=0.9, */*;q=0.8");
        if (body !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }
        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (text.length > this.maxResponseBytes) {
          throw new ApiError(`Response exceeds ${this.maxResponseBytes} bytes`, response.status, undefined);
        }
        if (response.ok) {
          return sanitizeJson(parsePayload(text, response.headers.get("Content-Type") ?? "")) as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt + 1));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          sanitizeErrorBody(parseErrorBody(text))
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries && options.signal?.aborted !== true) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        const message = error instanceof Error ? error.message : String(error);
        const safe = redactSecrets(message);
        throw safe === message ? error : new Error(safe);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const header = response.headers.get("Retry-After");
    const seconds = header === null ? Number.NaN : Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, 2_000);
    }
    return this.baseDelayMs * attempt;
  }

  private get<T>(key: DfrServiceKey, params: DfrQuery, options: RequestOptions): Promise<T> {
    return this.call<T>("GET", key, params, options);
  }

  private post<T>(key: DfrServiceKey, params: DfrQuery, options: RequestOptions): Promise<T> {
    return this.call<T>("POST", key, params, options);
  }

  /** `GET /dfr_rest_services.get_dfr` - the complete Detailed Facility Report. */
  getDfr(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_dfr", params, options);
  }

  /** `POST /dfr_rest_services.get_dfr` - the complete Detailed Facility Report. */
  postDfr(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_dfr", params, options);
  }

  /** `GET /dfr_rest_services.get_air_compliance` - air compliance history (12 quarters). */
  getAirCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_air_compliance", params, options);
  }

  /** `POST /dfr_rest_services.get_air_compliance` - air compliance history (12 quarters). */
  postAirCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_air_compliance", params, options);
  }

  /** `GET /dfr_rest_services.get_air_quality` - air quality nonattainment areas. */
  getAirQuality(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_air_quality", params, options);
  }

  /** `POST /dfr_rest_services.get_air_quality` - air quality nonattainment areas. */
  postAirQuality(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_air_quality", params, options);
  }

  /** `GET /dfr_rest_services.get_case_formal_actions` - cases related to the facility. */
  getCaseFormalActions(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_case_formal_actions", params, options);
  }

  /** `POST /dfr_rest_services.get_case_formal_actions` - cases related to the facility. */
  postCaseFormalActions(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_case_formal_actions", params, options);
  }

  /** `GET /dfr_rest_services.get_compliance_history` - 5 year compliance monitoring history. */
  getComplianceHistory(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_compliance_history", params, options);
  }

  /** `POST /dfr_rest_services.get_compliance_history` - 5 year compliance monitoring history. */
  postComplianceHistory(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_compliance_history", params, options);
  }

  /** `GET /dfr_rest_services.get_compliance_summary` - compliance summary data. */
  getComplianceSummary(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_compliance_summary", params, options);
  }

  /** `POST /dfr_rest_services.get_compliance_summary` - compliance summary data. */
  postComplianceSummary(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_compliance_summary", params, options);
  }

  /** `GET /dfr_rest_services.get_cwa_3yr_compliance` - CWA facility level status by quarter. */
  getCwa3yrCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_cwa_3yr_compliance", params, options);
  }

  /** `POST /dfr_rest_services.get_cwa_3yr_compliance` - CWA facility level status by quarter. */
  postCwa3yrCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_cwa_3yr_compliance", params, options);
  }

  /** `GET /dfr_rest_services.get_cwa_3yr_d80d90_counts` - monthly/quarterly D80 and D90 counts. */
  getCwa3yrD80d90Counts(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_cwa_3yr_d80d90_counts", params, options);
  }

  /** `POST /dfr_rest_services.get_cwa_3yr_d80d90_counts` - monthly/quarterly D80 and D90 counts. */
  postCwa3yrD80d90Counts(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_cwa_3yr_d80d90_counts", params, options);
  }

  /** `GET /dfr_rest_services.get_cwa_cs_compliance` - CWA compliance schedule violations. */
  getCwaCsCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_cwa_cs_compliance", params, options);
  }

  /** `POST /dfr_rest_services.get_cwa_cs_compliance` - CWA compliance schedule violations. */
  postCwaCsCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_cwa_cs_compliance", params, options);
  }

  /** `GET /dfr_rest_services.get_cwa_eff_alr` - CWA effluent ALR exceedences. */
  getCwaEffAlr(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_cwa_eff_alr", params, options);
  }

  /** `POST /dfr_rest_services.get_cwa_eff_alr` - CWA effluent ALR exceedences. */
  postCwaEffAlr(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_cwa_eff_alr", params, options);
  }

  /** `GET /dfr_rest_services.get_cwa_eff_alr_exp` - expanded CWA effluent ALR exceedences. */
  getCwaEffAlrExp(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_cwa_eff_alr_exp", params, options);
  }

  /** `POST /dfr_rest_services.get_cwa_eff_alr_exp` - expanded CWA effluent ALR exceedences. */
  postCwaEffAlrExp(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_cwa_eff_alr_exp", params, options);
  }

  /** `GET /dfr_rest_services.get_cwa_eff_compliance` - CWA effluent compliance. */
  getCwaEffCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_cwa_eff_compliance", params, options);
  }

  /** `POST /dfr_rest_services.get_cwa_eff_compliance` - CWA effluent compliance. */
  postCwaEffCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_cwa_eff_compliance", params, options);
  }

  /** `GET /dfr_rest_services.get_cwa_eff_compliance_exp` - expanded CWA effluent compliance. */
  getCwaEffComplianceExp(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_cwa_eff_compliance_exp", params, options);
  }

  /** `POST /dfr_rest_services.get_cwa_eff_compliance_exp` - expanded CWA effluent compliance. */
  postCwaEffComplianceExp(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_cwa_eff_compliance_exp", params, options);
  }

  /** `GET /dfr_rest_services.get_cwa_ps_compliance` - CWA permit schedule violations. */
  getCwaPsCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_cwa_ps_compliance", params, options);
  }

  /** `POST /dfr_rest_services.get_cwa_ps_compliance` - CWA permit schedule violations. */
  postCwaPsCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_cwa_ps_compliance", params, options);
  }

  /** `GET /dfr_rest_services.get_cwa_rnc_compliance` - CWA SNC/RNC history by quarter. */
  getCwaRncCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_cwa_rnc_compliance", params, options);
  }

  /** `POST /dfr_rest_services.get_cwa_rnc_compliance` - CWA SNC/RNC history by quarter. */
  postCwaRncCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_cwa_rnc_compliance", params, options);
  }

  /** `GET /dfr_rest_services.get_cwa_se_compliance` - CWA single event violations. */
  getCwaSeCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_cwa_se_compliance", params, options);
  }

  /** `POST /dfr_rest_services.get_cwa_se_compliance` - CWA single event violations. */
  postCwaSeCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_cwa_se_compliance", params, options);
  }

  /** `GET /dfr_rest_services.get_d80d90s_details` - detailed D80/D90 information for a period. */
  getD80d90sDetails(params: D80d90Params, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_d80d90s_details", params, options);
  }

  /** `POST /dfr_rest_services.get_d80d90s_details` - detailed D80/D90 information for a period. */
  postD80d90sDetails(params: D80d90Params, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_d80d90s_details", params, options);
  }

  /** `GET /dfr_rest_services.get_demographics_by_id` - 2010 Census and ACS demographics. */
  getDemographicsById(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_demographics_by_id", params, options);
  }

  /** `POST /dfr_rest_services.get_demographics_by_id` - 2010 Census and ACS demographics. */
  postDemographicsById(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_demographics_by_id", params, options);
  }

  /** `GET /dfr_rest_services.get_ejscreen_indexes` - EJScreen environmental indexes. */
  getEjscreenIndexes(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_ejscreen_indexes", params, options);
  }

  /** `POST /dfr_rest_services.get_ejscreen_indexes` - EJScreen environmental indexes. */
  postEjscreenIndexes(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_ejscreen_indexes", params, options);
  }

  /** `GET /dfr_rest_services.get_enforcement_summary` - enforcement and compliance summary. */
  getEnforcementSummary(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_enforcement_summary", params, options);
  }

  /** `POST /dfr_rest_services.get_enforcement_summary` - enforcement and compliance summary. */
  postEnforcementSummary(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_enforcement_summary", params, options);
  }

  /** `GET /dfr_rest_services.get_extract_dates` - native system extract dates. */
  getExtractDates(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_extract_dates", params, options);
  }

  /** `POST /dfr_rest_services.get_extract_dates` - native system extract dates. */
  postExtractDates(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_extract_dates", params, options);
  }

  /** `GET /dfr_rest_services.get_formal_actions` - formal enforcement actions. */
  getFormalActions(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_formal_actions", params, options);
  }

  /** `POST /dfr_rest_services.get_formal_actions` - formal enforcement actions. */
  postFormalActions(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_formal_actions", params, options);
  }

  /** `GET /dfr_rest_services.get_icis_formal_actions` - ICIS formal enforcement actions. */
  getIcisFormalActions(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_icis_formal_actions", params, options);
  }

  /** `POST /dfr_rest_services.get_icis_formal_actions` - ICIS formal enforcement actions. */
  postIcisFormalActions(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_icis_formal_actions", params, options);
  }

  /** `GET /dfr_rest_services.get_inspections` - inspections summary. */
  getInspections(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_inspections", params, options);
  }

  /** `POST /dfr_rest_services.get_inspections` - inspections summary. */
  postInspections(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_inspections", params, options);
  }

  /** `GET /dfr_rest_services.get_map` - latitude and longitude of the facility. */
  getMap(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_map", params, options);
  }

  /** `POST /dfr_rest_services.get_map` - latitude and longitude of the facility. */
  postMap(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_map", params, options);
  }

  /** `GET /dfr_rest_services.get_naics` - facility NAICS codes. */
  getNaics(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_naics", params, options);
  }

  /** `POST /dfr_rest_services.get_naics` - facility NAICS codes. */
  postNaics(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_naics", params, options);
  }

  /** `GET /dfr_rest_services.get_notices` - notices and informal actions. */
  getNotices(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_notices", params, options);
  }

  /** `POST /dfr_rest_services.get_notices` - notices and informal actions. */
  postNotices(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_notices", params, options);
  }

  /** `GET /dfr_rest_services.get_permits` - permits, regulatory interests and facility characteristics. */
  getPermits(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_permits", params, options);
  }

  /** `POST /dfr_rest_services.get_permits` - permits, regulatory interests and facility characteristics. */
  postPermits(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_permits", params, options);
  }

  /** `GET /dfr_rest_services.get_rcra_compliance` - RCRA compliance. */
  getRcraCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_rcra_compliance", params, options);
  }

  /** `POST /dfr_rest_services.get_rcra_compliance` - RCRA compliance. */
  postRcraCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_rcra_compliance", params, options);
  }

  /** `GET /dfr_rest_services.get_sdwa_lead_and_copper` - SDWA lead and copper rule. */
  getSdwaLeadAndCopper(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_sdwa_lead_and_copper", params, options);
  }

  /** `POST /dfr_rest_services.get_sdwa_lead_and_copper` - SDWA lead and copper rule. */
  postSdwaLeadAndCopper(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_sdwa_lead_and_copper", params, options);
  }

  /** `GET /dfr_rest_services.get_sdwa_sanitary_surveys` - SDWA sanitary surveys. */
  getSdwaSanitarySurveys(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_sdwa_sanitary_surveys", params, options);
  }

  /** `POST /dfr_rest_services.get_sdwa_sanitary_surveys` - SDWA sanitary surveys. */
  postSdwaSanitarySurveys(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_sdwa_sanitary_surveys", params, options);
  }

  /** `GET /dfr_rest_services.get_sdwa_site_visits` - SDWA sanitary site visits. */
  getSdwaSiteVisits(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_sdwa_site_visits", params, options);
  }

  /** `POST /dfr_rest_services.get_sdwa_site_visits` - SDWA sanitary site visits. */
  postSdwaSiteVisits(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_sdwa_site_visits", params, options);
  }

  /** `GET /dfr_rest_services.get_sdwa_violations` - SDWA violations. */
  getSdwaViolations(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_sdwa_violations", params, options);
  }

  /** `POST /dfr_rest_services.get_sdwa_violations` - SDWA violations. */
  postSdwaViolations(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_sdwa_violations", params, options);
  }

  /** `GET /dfr_rest_services.get_sdwis_compliance` - SDWIS compliance. */
  getSdwisCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_sdwis_compliance", params, options);
  }

  /** `POST /dfr_rest_services.get_sdwis_compliance` - SDWIS compliance. */
  postSdwisCompliance(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_sdwis_compliance", params, options);
  }

  /** `GET /dfr_rest_services.get_sic_codes` - facility SIC codes. */
  getSicCodes(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_sic_codes", params, options);
  }

  /** `POST /dfr_rest_services.get_sic_codes` - facility SIC codes. */
  postSicCodes(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_sic_codes", params, options);
  }

  /** `GET /dfr_rest_services.get_spatial_metadata` - facility coordinate spatial metadata. */
  getSpatialMetadata(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_spatial_metadata", params, options);
  }

  /** `POST /dfr_rest_services.get_spatial_metadata` - facility coordinate spatial metadata. */
  postSpatialMetadata(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_spatial_metadata", params, options);
  }

  /** `GET /dfr_rest_services.get_tri_history` - TRI history. */
  getTriHistory(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_tri_history", params, options);
  }

  /** `POST /dfr_rest_services.get_tri_history` - TRI history. */
  postTriHistory(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_tri_history", params, options);
  }

  /** `GET /dfr_rest_services.get_tri_releases` - TRI releases. */
  getTriReleases(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_tri_releases", params, options);
  }

  /** `POST /dfr_rest_services.get_tri_releases` - TRI releases. */
  postTriReleases(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_tri_releases", params, options);
  }

  /** `GET /dfr_rest_services.get_tribes` - tribes and reservations. */
  getTribes(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_tribes", params, options);
  }

  /** `POST /dfr_rest_services.get_tribes` - tribes and reservations. */
  postTribes(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_tribes", params, options);
  }

  /** `GET /dfr_rest_services.get_water_quality` - water quality. */
  getWaterQuality(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_water_quality", params, options);
  }

  /** `POST /dfr_rest_services.get_water_quality` - water quality. */
  postWaterQuality(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_water_quality", params, options);
  }

  /** `GET /dfr_rest_services.get_water_quality_details` - detailed Office of Water information. */
  getWaterQualityDetails(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_water_quality_details", params, options);
  }

  /** `POST /dfr_rest_services.get_water_quality_details` - detailed Office of Water information. */
  postWaterQualityDetails(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_water_quality_details", params, options);
  }

  /** `GET /dfr_rest_services.get_aws_docs` - AWS documents. */
  getAwsDocs(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.get<DfrResponse>("get_aws_docs", params, options);
  }

  /** `POST /dfr_rest_services.get_aws_docs` - AWS documents. */
  postAwsDocs(params: DfrParams, options: RequestOptions = {}): Promise<DfrResponse> {
    return this.post<DfrResponse>("get_aws_docs", params, options);
  }

  /** `GET /dfr_rest_services.air_3_yr_download` - Air compliance history CSV. */
  getAir3YrDownload(params: DfrQuery = {}, options: RequestOptions = {}): Promise<string> {
    return this.get<string>("air_3_yr_download", params, options);
  }

  /** `POST /dfr_rest_services.air_3_yr_download` - Air compliance history CSV. */
  postAir3YrDownload(params: DfrQuery = {}, options: RequestOptions = {}): Promise<string> {
    return this.post<string>("air_3_yr_download", params, options);
  }

  /** `GET /dfr_rest_services.cwa_3_yr_effluent_download` - NPDES effluent violations CSV. */
  getCwa3YrEffluentDownload(params: DfrQuery = {}, options: RequestOptions = {}): Promise<string> {
    return this.get<string>("cwa_3_yr_effluent_download", params, options);
  }

  /** `POST /dfr_rest_services.cwa_3_yr_effluent_download` - NPDES effluent violations CSV. */
  postCwa3YrEffluentDownload(params: DfrQuery = {}, options: RequestOptions = {}): Promise<string> {
    return this.post<string>("cwa_3_yr_effluent_download", params, options);
  }

  /** `GET /dfr_rest_services.cwa_3_yr_sepscs_download` - NPDES CS/PS/SEV information CSV. */
  getCwa3YrSepscsDownload(params: DfrQuery = {}, options: RequestOptions = {}): Promise<string> {
    return this.get<string>("cwa_3_yr_sepscs_download", params, options);
  }

  /** `POST /dfr_rest_services.cwa_3_yr_sepscs_download` - NPDES CS/PS/SEV information CSV. */
  postCwa3YrSepscsDownload(params: DfrQuery = {}, options: RequestOptions = {}): Promise<string> {
    return this.post<string>("cwa_3_yr_sepscs_download", params, options);
  }

  /** `GET /dfr_rest_services.get_csv` - a specific DFR section as CSV. */
  getCsv(params: DfrQuery = {}, options: RequestOptions = {}): Promise<string> {
    return this.get<string>("get_csv", params, options);
  }

  /** `POST /dfr_rest_services.get_csv` - a specific DFR section as CSV. */
  postCsv(params: DfrQuery = {}, options: RequestOptions = {}): Promise<string> {
    return this.post<string>("get_csv", params, options);
  }

  /** `GET /dfr_rest_services.rcra_3_yr_download` - RCRA compliance history CSV. */
  getRcra3YrDownload(params: DfrQuery = {}, options: RequestOptions = {}): Promise<string> {
    return this.get<string>("rcra_3_yr_download", params, options);
  }

  /** `POST /dfr_rest_services.rcra_3_yr_download` - RCRA compliance history CSV. */
  postRcra3YrDownload(params: DfrQuery = {}, options: RequestOptions = {}): Promise<string> {
    return this.post<string>("rcra_3_yr_download", params, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
