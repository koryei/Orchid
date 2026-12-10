/**
 * Zero-dependency TypeScript SDK for the U.S. EPA ECHO Clean Water Act (CWA) Rest Services
 * (`apisguru-apis-epa.gov-cwa-2019.10.15-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `URLSearchParams` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (18 paths x GET/POST). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/cwa_rest_services.get_download", operationId: "getDownload" },
  { method: "POST", path: "/cwa_rest_services.get_download", operationId: "postDownload" },
  { method: "GET", path: "/cwa_rest_services.get_facilities", operationId: "getFacilities" },
  { method: "POST", path: "/cwa_rest_services.get_facilities", operationId: "postFacilities" },
  { method: "GET", path: "/cwa_rest_services.get_facility_info", operationId: "getFacilityInfo" },
  { method: "POST", path: "/cwa_rest_services.get_facility_info", operationId: "postFacilityInfo" },
  { method: "GET", path: "/cwa_rest_services.get_geojson", operationId: "getGeojson" },
  { method: "POST", path: "/cwa_rest_services.get_geojson", operationId: "postGeojson" },
  { method: "GET", path: "/cwa_rest_services.get_info_clusters", operationId: "getInfoClusters" },
  { method: "POST", path: "/cwa_rest_services.get_info_clusters", operationId: "postInfoClusters" },
  { method: "GET", path: "/cwa_rest_services.get_map", operationId: "getMap" },
  { method: "POST", path: "/cwa_rest_services.get_map", operationId: "postMap" },
  { method: "GET", path: "/cwa_rest_services.get_qid", operationId: "getQid" },
  { method: "POST", path: "/cwa_rest_services.get_qid", operationId: "postQid" },
  { method: "GET", path: "/cwa_rest_services.metadata", operationId: "getMetadata" },
  { method: "POST", path: "/cwa_rest_services.metadata", operationId: "postMetadata" },
  { method: "GET", path: "/rest_lookups.bp_tribes", operationId: "getBpTribes" },
  { method: "POST", path: "/rest_lookups.bp_tribes", operationId: "postBpTribes" },
  { method: "GET", path: "/rest_lookups.cwa_parameters", operationId: "getCwaParameters" },
  { method: "POST", path: "/rest_lookups.cwa_parameters", operationId: "postCwaParameters" },
  { method: "GET", path: "/rest_lookups.cwa_pollutants", operationId: "getCwaPollutants" },
  { method: "POST", path: "/rest_lookups.cwa_pollutants", operationId: "postCwaPollutants" },
  { method: "GET", path: "/rest_lookups.federal_agencies", operationId: "getFederalAgencies" },
  { method: "POST", path: "/rest_lookups.federal_agencies", operationId: "postFederalAgencies" },
  { method: "GET", path: "/rest_lookups.icis_inspection_types", operationId: "getIcisInspectionTypes" },
  { method: "POST", path: "/rest_lookups.icis_inspection_types", operationId: "postIcisInspectionTypes" },
  { method: "GET", path: "/rest_lookups.icis_law_sections", operationId: "getIcisLawSections" },
  { method: "POST", path: "/rest_lookups.icis_law_sections", operationId: "postIcisLawSections" },
  { method: "GET", path: "/rest_lookups.naics_codes", operationId: "getNaicsCodes" },
  { method: "POST", path: "/rest_lookups.naics_codes", operationId: "postNaicsCodes" },
  { method: "GET", path: "/rest_lookups.npdes_parameters", operationId: "getNpdesParameters" },
  { method: "POST", path: "/rest_lookups.npdes_parameters", operationId: "postNpdesParameters" },
  { method: "GET", path: "/rest_lookups.wbd_code_lu", operationId: "getWbdCodeLu" },
  { method: "POST", path: "/rest_lookups.wbd_code_lu", operationId: "postWbdCodeLu" },
  { method: "GET", path: "/rest_lookups.wbd_name_lu", operationId: "getWbdNameLu" },
  { method: "POST", path: "/rest_lookups.wbd_name_lu", operationId: "postWbdNameLu" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or form parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Bag of ECHO parameters. */
export type QueryParams = Record<string, QueryValue>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the ECHO server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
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

/** Shared output-format parameters accepted by the ECHO services. */
export interface OutputParams {
  output?: string;
  callback?: string;
  qcolumns?: string;
}

/** Parameters for the download service (CSV / GeoJSON file output). */
export interface DownloadParams extends OutputParams {
  qid: string;
  p_pretty_print?: number;
}

/** Parameters for the paginated results service. */
export interface QidParams extends OutputParams {
  qid: string;
  pageno?: number;
  newsort?: number;
  descending?: "Y" | "N";
}

/** Parameters for the map service. */
export interface MapParams extends OutputParams {
  qid: string;
  p_id: string;
  tablelist?: "Y" | "N";
  c1_lat?: number;
  c1_long?: number;
  c2_lat?: number;
  c2_long?: number;
}

/** Parameters for the clustered facility info download service. */
export interface InfoClustersParams extends OutputParams {
  p_qid: string;
  p_pretty_print?: number;
}

/** Parameters for the metadata service. */
export interface MetadataParams {
  output?: string;
  callback?: string;
}

/** Parameters for the GeoJSON service. */
export interface GeoJsonParams extends OutputParams {
  qid: string;
  newsort?: number;
  descending?: "Y" | "N";
  p_pretty_print?: number;
}

/** Parameters for the facility search services (get_facilities / get_facility_info). */
export interface FacilitiesParams extends QueryParams {
  p_fn?: string;
  p_st?: string;
  p_co?: string;
  p_ct?: string;
  p_zip?: string;
  p_frs?: string;
  p_reg?: string;
  p_sic?: string;
  p_ncs?: string;
  p_med?: string;
  p_act?: string;
  p_maj?: string;
  p_ico?: string;
  p_qs?: string;
  p_pid?: string;
  p_ptype?: string;
  p_pstat?: string;
  output?: string;
  callback?: string;
  queryset?: number;
  responseset?: number;
  qcolumns?: string;
}

/** Parameters for the simple lookup services. */
export interface LookupParams {
  output?: string;
  callback?: string;
  search_term?: string;
  search_code?: string;
}

/** Parameters for the ICIS NPDES law sections lookup. */
export interface LawSectionsParams extends LookupParams {
  statute_code?: string;
  status_flag?: string;
  sort_order?: number;
}

/** Parameters for the watershed-boundary code lookup. */
export interface WbdCodeParams {
  wbd_code?: string;
  wbd_level?: string;
  output?: string;
  callback?: string;
}

/** Parameters for the watershed-boundary name lookup. */
export interface WbdNameParams {
  wbd_name: string;
  wbd_level?: string;
  output?: string;
  callback?: string;
}

/** Generic ECHO JSON envelope (`Results` plus service specific metadata). */
export interface EchoResponse {
  readonly Results?: Record<string, unknown>;
  readonly MapOutput?: Record<string, unknown>;
  readonly [key: string]: unknown;
}

/** One entry of an ECHO lookup response. */
export interface LookupEntry {
  readonly ValueCode?: string;
  readonly ValueDescription?: string;
}

/** Lookup service envelope. */
export interface LookupResponse {
  readonly Results?: {
    readonly LookupItems?: readonly LookupEntry[];
    readonly [key: string]: unknown;
  };
  readonly [key: string]: unknown;
}

/** A single GeoJSON feature. */
export interface GeoJsonFeature {
  readonly type?: string;
  readonly geometry?: Record<string, unknown> | null;
  readonly properties?: Record<string, unknown>;
}

/** GeoJSON feature collection returned by the GeoJSON service. */
export interface GeoJsonFeatureCollection {
  readonly type?: string;
  readonly features?: readonly GeoJsonFeature[];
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

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      return text;
    }
    return text;
  }
}

function encodeForm(params: object): string {
  const form = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) {
      form.set(key, String(value));
    }
  }
  return form.toString();
}

function assertPath(path: string): void {
  if (!path.startsWith("/") || path.includes("://") || path.includes("\\")) {
    throw new Error(`Invalid endpoint path: ${path}`);
  }
}

/**
 * Typed client for the ECHO Clean Water Act (CWA) Rest Services.
 *
 * @example
 * const client = new OrchidClient();
 * const summary = await client.getFacilities({ p_st: "VA", responseset: 10 });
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: object = {}): URL {
    assertPath(path);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path}`);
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

  /** Dispatch to any documented operation by method, path and parameter bag. */
  async invoke(method: string, path: string, params: object = {}, options: RequestOptions = {}): Promise<unknown> {
    const verb = method.toUpperCase();
    if (verb === "GET") {
      return this.request<unknown>("GET", path, params, undefined, options);
    }
    if (verb === "POST") {
      return this.request<unknown>("POST", path, {}, params, options);
    }
    throw new Error(`Unsupported HTTP method: ${method}`);
  }

  /** `GET /cwa_rest_services.get_download` - facility download file. */
  getDownload(params: DownloadParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/cwa_rest_services.get_download", params, undefined, options);
  }

  /** `POST /cwa_rest_services.get_download` - facility download file. */
  postDownload(params: DownloadParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("POST", "/cwa_rest_services.get_download", {}, params, options);
  }

  /** `GET /cwa_rest_services.get_facilities` - facility search summary and QID. */
  getFacilities(params: FacilitiesParams = {}, options: RequestOptions = {}): Promise<EchoResponse> {
    return this.request<EchoResponse>("GET", "/cwa_rest_services.get_facilities", params, undefined, options);
  }

  /** `POST /cwa_rest_services.get_facilities` - facility search summary and QID. */
  postFacilities(params: FacilitiesParams = {}, options: RequestOptions = {}): Promise<EchoResponse> {
    return this.request<EchoResponse>("POST", "/cwa_rest_services.get_facilities", {}, params, options);
  }

  /** `GET /cwa_rest_services.get_facility_info` - facilities or clusters. */
  getFacilityInfo(params: FacilitiesParams = {}, options: RequestOptions = {}): Promise<EchoResponse> {
    return this.request<EchoResponse>("GET", "/cwa_rest_services.get_facility_info", params, undefined, options);
  }

  /** `POST /cwa_rest_services.get_facility_info` - facilities or clusters. */
  postFacilityInfo(params: FacilitiesParams = {}, options: RequestOptions = {}): Promise<EchoResponse> {
    return this.request<EchoResponse>("POST", "/cwa_rest_services.get_facility_info", {}, params, options);
  }

  /** `GET /cwa_rest_services.get_geojson` - facility GeoJSON. */
  getGeojson(params: GeoJsonParams, options: RequestOptions = {}): Promise<GeoJsonFeatureCollection> {
    return this.request<GeoJsonFeatureCollection>(
      "GET",
      "/cwa_rest_services.get_geojson",
      params,
      undefined,
      options
    );
  }

  /** `POST /cwa_rest_services.get_geojson` - facility GeoJSON. */
  postGeojson(params: GeoJsonParams, options: RequestOptions = {}): Promise<GeoJsonFeatureCollection> {
    return this.request<GeoJsonFeatureCollection>("POST", "/cwa_rest_services.get_geojson", {}, params, options);
  }

  /** `GET /cwa_rest_services.get_info_clusters` - cluster download. */
  getInfoClusters(params: InfoClustersParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("GET", "/cwa_rest_services.get_info_clusters", params, undefined, options);
  }

  /** `POST /cwa_rest_services.get_info_clusters` - cluster download. */
  postInfoClusters(params: InfoClustersParams, options: RequestOptions = {}): Promise<string> {
    return this.request<string>("POST", "/cwa_rest_services.get_info_clusters", {}, params, options);
  }

  /** `GET /cwa_rest_services.get_map` - map coordinates. */
  getMap(params: MapParams, options: RequestOptions = {}): Promise<EchoResponse> {
    return this.request<EchoResponse>("GET", "/cwa_rest_services.get_map", params, undefined, options);
  }

  /** `POST /cwa_rest_services.get_map` - map coordinates. */
  postMap(params: MapParams, options: RequestOptions = {}): Promise<EchoResponse> {
    return this.request<EchoResponse>("POST", "/cwa_rest_services.get_map", {}, params, options);
  }

  /** `GET /cwa_rest_services.get_qid` - paginated facility results. */
  getQid(params: QidParams, options: RequestOptions = {}): Promise<EchoResponse> {
    return this.request<EchoResponse>("GET", "/cwa_rest_services.get_qid", params, undefined, options);
  }

  /** `POST /cwa_rest_services.get_qid` - paginated facility results. */
  postQid(params: QidParams, options: RequestOptions = {}): Promise<EchoResponse> {
    return this.request<EchoResponse>("POST", "/cwa_rest_services.get_qid", {}, params, options);
  }

  /** `GET /cwa_rest_services.metadata` - column metadata. */
  getMetadata(params: MetadataParams = {}, options: RequestOptions = {}): Promise<EchoResponse> {
    return this.request<EchoResponse>("GET", "/cwa_rest_services.metadata", params, undefined, options);
  }

  /** `POST /cwa_rest_services.metadata` - column metadata. */
  postMetadata(params: MetadataParams = {}, options: RequestOptions = {}): Promise<EchoResponse> {
    return this.request<EchoResponse>("POST", "/cwa_rest_services.metadata", {}, params, options);
  }

  /** `GET /rest_lookups.bp_tribes` - tribal lookup. */
  getBpTribes(params: LookupParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("GET", "/rest_lookups.bp_tribes", params, undefined, options);
  }

  /** `POST /rest_lookups.bp_tribes` - tribal lookup. */
  postBpTribes(params: LookupParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("POST", "/rest_lookups.bp_tribes", {}, params, options);
  }

  /** `GET /rest_lookups.cwa_parameters` - CWA parameter lookup. */
  getCwaParameters(params: LookupParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("GET", "/rest_lookups.cwa_parameters", params, undefined, options);
  }

  /** `POST /rest_lookups.cwa_parameters` - CWA parameter lookup. */
  postCwaParameters(params: LookupParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("POST", "/rest_lookups.cwa_parameters", {}, params, options);
  }

  /** `GET /rest_lookups.cwa_pollutants` - CWA pollutant lookup. */
  getCwaPollutants(params: LookupParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("GET", "/rest_lookups.cwa_pollutants", params, undefined, options);
  }

  /** `POST /rest_lookups.cwa_pollutants` - CWA pollutant lookup. */
  postCwaPollutants(params: LookupParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("POST", "/rest_lookups.cwa_pollutants", {}, params, options);
  }

  /** `GET /rest_lookups.federal_agencies` - federal agency lookup. */
  getFederalAgencies(params: LookupParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("GET", "/rest_lookups.federal_agencies", params, undefined, options);
  }

  /** `POST /rest_lookups.federal_agencies` - federal agency lookup. */
  postFederalAgencies(params: LookupParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("POST", "/rest_lookups.federal_agencies", {}, params, options);
  }

  /** `GET /rest_lookups.icis_inspection_types` - inspection type lookup. */
  getIcisInspectionTypes(params: LookupParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("GET", "/rest_lookups.icis_inspection_types", params, undefined, options);
  }

  /** `POST /rest_lookups.icis_inspection_types` - inspection type lookup. */
  postIcisInspectionTypes(params: LookupParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("POST", "/rest_lookups.icis_inspection_types", {}, params, options);
  }

  /** `GET /rest_lookups.icis_law_sections` - law section lookup. */
  getIcisLawSections(params: LawSectionsParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("GET", "/rest_lookups.icis_law_sections", params, undefined, options);
  }

  /** `POST /rest_lookups.icis_law_sections` - law section lookup. */
  postIcisLawSections(params: LawSectionsParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("POST", "/rest_lookups.icis_law_sections", {}, params, options);
  }

  /** `GET /rest_lookups.naics_codes` - NAICS code lookup. */
  getNaicsCodes(params: LookupParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("GET", "/rest_lookups.naics_codes", params, undefined, options);
  }

  /** `POST /rest_lookups.naics_codes` - NAICS code lookup. */
  postNaicsCodes(params: LookupParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("POST", "/rest_lookups.naics_codes", {}, params, options);
  }

  /** `GET /rest_lookups.npdes_parameters` - NPDES parameter lookup. */
  getNpdesParameters(params: LookupParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("GET", "/rest_lookups.npdes_parameters", params, undefined, options);
  }

  /** `POST /rest_lookups.npdes_parameters` - NPDES parameter lookup. */
  postNpdesParameters(params: LookupParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("POST", "/rest_lookups.npdes_parameters", {}, params, options);
  }

  /** `GET /rest_lookups.wbd_code_lu` - watershed code lookup. */
  getWbdCodeLu(params: WbdCodeParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("GET", "/rest_lookups.wbd_code_lu", params, undefined, options);
  }

  /** `POST /rest_lookups.wbd_code_lu` - watershed code lookup. */
  postWbdCodeLu(params: WbdCodeParams = {}, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("POST", "/rest_lookups.wbd_code_lu", {}, params, options);
  }

  /** `GET /rest_lookups.wbd_name_lu` - watershed name lookup. */
  getWbdNameLu(params: WbdNameParams, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("GET", "/rest_lookups.wbd_name_lu", params, undefined, options);
  }

  /** `POST /rest_lookups.wbd_name_lu` - watershed name lookup. */
  postWbdNameLu(params: WbdNameParams, options: RequestOptions = {}): Promise<LookupResponse> {
    return this.request<LookupResponse>("POST", "/rest_lookups.wbd_name_lu", {}, params, options);
  }

  private async request<T>(
    method: "GET" | "POST",
    path: string,
    query: object,
    body: object | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, method === "GET" ? query : {});
    const payload = method === "POST" ? encodeForm(body ?? {}) : undefined;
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url.toString(), {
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
