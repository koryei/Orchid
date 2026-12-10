/**
 * Zero-dependency TypeScript SDK for the U.S. EPA Enforcement and Compliance
 * History Online (ECHO) REST services
 * (`apisguru-apis-epa.gov-echo-2019.10.15-swagger`).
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

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/echo_rest_services.get_download",
    operationId: "get_echo_rest_services_get_download",
  },
  {
    method: "POST",
    path: "/echo_rest_services.get_download",
    operationId: "post_echo_rest_services_get_download",
  },
  {
    method: "GET",
    path: "/echo_rest_services.get_facilities",
    operationId: "get_echo_rest_services_get_facilities",
  },
  {
    method: "POST",
    path: "/echo_rest_services.get_facilities",
    operationId: "post_echo_rest_services_get_facilities",
  },
  {
    method: "GET",
    path: "/echo_rest_services.get_facility_info",
    operationId: "get_echo_rest_services_get_facility_info",
  },
  {
    method: "POST",
    path: "/echo_rest_services.get_facility_info",
    operationId: "post_echo_rest_services_get_facility_info",
  },
  {
    method: "GET",
    path: "/echo_rest_services.get_geojson",
    operationId: "get_echo_rest_services_get_geojson",
  },
  {
    method: "POST",
    path: "/echo_rest_services.get_geojson",
    operationId: "post_echo_rest_services_get_geojson",
  },
  {
    method: "GET",
    path: "/echo_rest_services.get_info_clusters",
    operationId: "get_echo_rest_services_get_info_clusters",
  },
  {
    method: "POST",
    path: "/echo_rest_services.get_info_clusters",
    operationId: "post_echo_rest_services_get_info_clusters",
  },
  {
    method: "GET",
    path: "/echo_rest_services.get_map",
    operationId: "get_echo_rest_services_get_map",
  },
  {
    method: "POST",
    path: "/echo_rest_services.get_map",
    operationId: "post_echo_rest_services_get_map",
  },
  {
    method: "GET",
    path: "/echo_rest_services.get_qid",
    operationId: "get_echo_rest_services_get_qid",
  },
  {
    method: "POST",
    path: "/echo_rest_services.get_qid",
    operationId: "post_echo_rest_services_get_qid",
  },
  {
    method: "GET",
    path: "/echo_rest_services.metadata",
    operationId: "get_echo_rest_services_metadata",
  },
  {
    method: "POST",
    path: "/echo_rest_services.metadata",
    operationId: "post_echo_rest_services_metadata",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query or form parameter. */
export type ParamValue = string | number | boolean | null | undefined;

/** Free-form parameter bag shared by every ECHO service. */
export type EchoParams = Record<string, ParamValue>;

/** Parameters of the `get_download` service. */
export interface DownloadParams extends EchoParams {
  /** Output format keyword (`CSV` or `GEOJSOND`). */
  output?: string;
  /** Query ID selector from a previous search. */
  qid?: string;
  /** Comma-separated output column IDs. */
  qcolumns?: string;
  /** Pretty-print flag for GeoJSON output. */
  p_pretty_print?: number;
}

/** Parameters of the `get_facilities` service. */
export interface FacilitiesParams extends EchoParams {
  /** Output format keyword (`JSON`, `JSONP` or `XML`). */
  output?: string;
  /** Query limiter, cannot exceed 70,000 records. */
  queryset?: number;
  /** Response set limiter, cannot exceed 1,000 records per page. */
  responseset?: number;
  /** Comma-separated output column IDs. */
  qcolumns?: string;
}

/** Parameters of the `get_facility_info` service. */
export interface FacilityInfoParams extends EchoParams {
  /** Output format keyword (`JSON`, `JSONP`, `XML`, `CSV`, `GEOJSON`, `GEOJSONP` or `GEOJSOND`). */
  output?: string;
  /** Response set limiter, cannot exceed 1,000 records per page. */
  responseset?: number;
  /** Comma-separated output column IDs. */
  qcolumns?: string;
}

/** Parameters of the `get_geojson` service. */
export interface GeoJsonParams extends EchoParams {
  /** Output format keyword (`GEOJSON`, `GEOJSONP` or `GEOJSOND`). */
  output?: string;
  /** Query ID selector from a previous search. */
  qid?: string;
  /** JSONP callback function name. */
  callback?: string;
  /** Output sort column number. */
  newsort?: number;
  /** `Y` for descending sort on `newsort`, `N` for ascending. */
  descending?: string;
}

/** Parameters of the `get_info_clusters` service. */
export interface InfoClustersParams extends EchoParams {
  /** Output format keyword (`CSV` or `GEOJSOND`). */
  output?: string;
  /** Query ID of a clustered `get_facility_info` query. */
  p_qid?: string;
  /** Pretty-print flag for GeoJSON output. */
  p_pretty_print?: number;
}

/** Parameters of the `get_map` service. */
export interface MapParams extends EchoParams {
  /** Output format keyword (`JSON`, `JSONP` or `XML`). */
  output?: string;
  /** Query ID selector from a previous search. */
  qid?: string;
  /** JSONP callback function name. */
  callback?: string;
  /** `Y` to display the first page of facility results. */
  tablelist?: string;
  /** Latitude of the first bounding-box corner. */
  c1_lat?: number;
  /** Longitude of the first bounding-box corner. */
  c1_long?: number;
  /** Latitude of the second bounding-box corner. */
  c2_lat?: number;
  /** Longitude of the second bounding-box corner. */
  c2_long?: number;
  /** Identifier for the service. */
  p_id?: string;
}

/** Parameters of the `get_qid` service. */
export interface QidParams extends EchoParams {
  /** Output format keyword (`JSON`, `JSONP` or `XML`). */
  output?: string;
  /** Query ID selector from a previous search. */
  qid?: string;
  /** Page number to display. */
  pageno?: number;
  /** JSONP callback function name. */
  callback?: string;
  /** Output sort column number. */
  newsort?: number;
  /** `Y` for descending sort on `newsort`, `N` for ascending. */
  descending?: string;
  /** Comma-separated output column IDs. */
  qcolumns?: string;
}

/** Parameters of the `metadata` service. */
export interface MetadataParams extends EchoParams {
  /** Output format keyword (`JSON`, `JSONP` or `XML`). */
  output?: string;
  /** JSONP callback function name. */
  callback?: string;
}

/** Raw payload returned by an ECHO service: JSON, CSV, XML or GeoJSON text. */
export type EchoPayload = unknown;

/** Constructor options for {@link EchoClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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

function encodeParams(params: EchoParams | undefined): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params ?? {})) {
    if (!/^[A-Za-z0-9_.-]+$/.test(key)) {
      throw new Error(`Invalid parameter name: ${key}`);
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    search.append(key, String(value));
  }
  return search.toString();
}

function parsePayload(text: string, contentType: string): EchoPayload {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  const looksJson =
    contentType.includes("json") || trimmed.startsWith("{") || trimmed.startsWith("[");
  if (looksJson) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return text;
    }
  }
  return text;
}

/**
 * Typed client for the EPA ECHO REST services.
 *
 * @example
 * const client = new EchoClient();
 * const summary = await client.getFacilities({ p_st: "VA", responseset: 100 });
 */
export class EchoClient {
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
  buildUrl(path: string, params?: EchoParams): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const encoded = encodeParams(params);
    if (encoded.length > 0) {
      url.search = encoded;
    }
    return url;
  }

  /** `GET /echo_rest_services.get_download` — download facility results as CSV or GeoJSON. */
  async getDownload(params: DownloadParams = {}, options: RequestOptions = {}): Promise<EchoPayload> {
    return this.request("GET", "/echo_rest_services.get_download", params, options);
  }

  /** `POST /echo_rest_services.get_download` — download facility results as CSV or GeoJSON. */
  async postDownload(params: DownloadParams = {}, options: RequestOptions = {}): Promise<EchoPayload> {
    return this.request("POST", "/echo_rest_services.get_download", params, options);
  }

  /** `GET /echo_rest_services.get_facilities` — validate search parameters and return a QID. */
  async getFacilities(params: FacilitiesParams = {}, options: RequestOptions = {}): Promise<EchoPayload> {
    return this.request("GET", "/echo_rest_services.get_facilities", params, options);
  }

  /** `POST /echo_rest_services.get_facilities` — validate search parameters and return a QID. */
  async postFacilities(params: FacilitiesParams = {}, options: RequestOptions = {}): Promise<EchoPayload> {
    return this.request("POST", "/echo_rest_services.get_facilities", params, options);
  }

  /** `GET /echo_rest_services.get_facility_info` — enhanced self-contained facility or cluster search. */
  async getFacilityInfo(
    params: FacilityInfoParams = {},
    options: RequestOptions = {}
  ): Promise<EchoPayload> {
    return this.request("GET", "/echo_rest_services.get_facility_info", params, options);
  }

  /** `POST /echo_rest_services.get_facility_info` — enhanced self-contained facility or cluster search. */
  async postFacilityInfo(
    params: FacilityInfoParams = {},
    options: RequestOptions = {}
  ): Promise<EchoPayload> {
    return this.request("POST", "/echo_rest_services.get_facility_info", params, options);
  }

  /** `GET /echo_rest_services.get_geojson` — GeoJSON feature collection for a QID. */
  async getGeoJson(params: GeoJsonParams = {}, options: RequestOptions = {}): Promise<EchoPayload> {
    return this.request("GET", "/echo_rest_services.get_geojson", params, options);
  }

  /** `POST /echo_rest_services.get_geojson` — GeoJSON feature collection for a QID. */
  async postGeoJson(params: GeoJsonParams = {}, options: RequestOptions = {}): Promise<EchoPayload> {
    return this.request("POST", "/echo_rest_services.get_geojson", params, options);
  }

  /** `GET /echo_rest_services.get_info_clusters` — cluster facility information for a QID. */
  async getInfoClusters(
    params: InfoClustersParams = {},
    options: RequestOptions = {}
  ): Promise<EchoPayload> {
    return this.request("GET", "/echo_rest_services.get_info_clusters", params, options);
  }

  /** `POST /echo_rest_services.get_info_clusters` — cluster facility information for a QID. */
  async postInfoClusters(
    params: InfoClustersParams = {},
    options: RequestOptions = {}
  ): Promise<EchoPayload> {
    return this.request("POST", "/echo_rest_services.get_info_clusters", params, options);
  }

  /** `GET /echo_rest_services.get_map` — map coordinates and clusters for a QID. */
  async getMap(params: MapParams = {}, options: RequestOptions = {}): Promise<EchoPayload> {
    return this.request("GET", "/echo_rest_services.get_map", params, options);
  }

  /** `POST /echo_rest_services.get_map` — map coordinates and clusters for a QID. */
  async postMap(params: MapParams = {}, options: RequestOptions = {}): Promise<EchoPayload> {
    return this.request("POST", "/echo_rest_services.get_map", params, options);
  }

  /** `GET /echo_rest_services.get_qid` — paginated facility results for a QID. */
  async getQid(params: QidParams = {}, options: RequestOptions = {}): Promise<EchoPayload> {
    return this.request("GET", "/echo_rest_services.get_qid", params, options);
  }

  /** `POST /echo_rest_services.get_qid` — paginated facility results for a QID. */
  async postQid(params: QidParams = {}, options: RequestOptions = {}): Promise<EchoPayload> {
    return this.request("POST", "/echo_rest_services.get_qid", params, options);
  }

  /** `GET /echo_rest_services.metadata` — object names and column IDs usable with `qcolumns`. */
  async getMetadata(params: MetadataParams = {}, options: RequestOptions = {}): Promise<EchoPayload> {
    return this.request("GET", "/echo_rest_services.metadata", params, options);
  }

  /** `POST /echo_rest_services.metadata` — object names and column IDs usable with `qcolumns`. */
  async postMetadata(params: MetadataParams = {}, options: RequestOptions = {}): Promise<EchoPayload> {
    return this.request("POST", "/echo_rest_services.metadata", params, options);
  }

  private async request(
    method: string,
    path: string,
    params: EchoParams,
    options: RequestOptions
  ): Promise<EchoPayload> {
    const encoded = encodeParams(params);
    const url =
      method === "GET" ? this.buildUrl(path, params) : this.buildUrl(path);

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
        headers.set("Accept", "application/json, text/csv, application/xml, text/plain");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (method !== "GET") {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          init.body = encoded;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const payload = parsePayload(text, response.headers.get("Content-Type") ?? "");

        if (response.ok) {
          return payload;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, payload);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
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

/** Convenience factory mirroring `new EchoClient(options)`. */
export function createClient(options: ClientOptions = {}): EchoClient {
  return new EchoClient(options);
}
