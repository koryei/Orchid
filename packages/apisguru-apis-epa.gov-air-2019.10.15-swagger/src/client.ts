/**
 * Zero-dependency TypeScript SDK for the U.S. EPA ECHO Clean Air Act REST
 * services (`apisguru-apis-epa.gov-air-2019.10.15-swagger`).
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

/** Service paths defined by the OpenAPI document. */
export const AIR_PATHS = {
  download: "/air_rest_services.get_download",
  facilities: "/air_rest_services.get_facilities",
  facilityInfo: "/air_rest_services.get_facility_info",
  geojson: "/air_rest_services.get_geojson",
  infoClusters: "/air_rest_services.get_info_clusters",
  map: "/air_rest_services.get_map",
  qid: "/air_rest_services.get_qid",
  metadata: "/air_rest_services.metadata",
} as const;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: AIR_PATHS.download, operationId: "getDownload" },
  { method: "POST", path: AIR_PATHS.download, operationId: "postDownload" },
  { method: "GET", path: AIR_PATHS.facilities, operationId: "getFacilities" },
  { method: "POST", path: AIR_PATHS.facilities, operationId: "postFacilities" },
  { method: "GET", path: AIR_PATHS.facilityInfo, operationId: "getFacilityInfo" },
  { method: "POST", path: AIR_PATHS.facilityInfo, operationId: "postFacilityInfo" },
  { method: "GET", path: AIR_PATHS.geojson, operationId: "getGeojson" },
  { method: "POST", path: AIR_PATHS.geojson, operationId: "postGeojson" },
  { method: "GET", path: AIR_PATHS.infoClusters, operationId: "getInfoClusters" },
  { method: "POST", path: AIR_PATHS.infoClusters, operationId: "postInfoClusters" },
  { method: "GET", path: AIR_PATHS.map, operationId: "getMap" },
  { method: "POST", path: AIR_PATHS.map, operationId: "postMap" },
  { method: "GET", path: AIR_PATHS.qid, operationId: "getQid" },
  { method: "POST", path: AIR_PATHS.qid, operationId: "postQid" },
  { method: "GET", path: AIR_PATHS.metadata, operationId: "getMetadata" },
  { method: "POST", path: AIR_PATHS.metadata, operationId: "postMetadata" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or form parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Loosely typed JSON object returned by the ECHO services. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Common search parameters shared by every ECHO service endpoint. */
export interface SearchParams {
  readonly output?: string;
  readonly qid?: string;
  readonly p_qid?: string;
  readonly pageno?: number;
  readonly callback?: string;
  readonly newsort?: number;
  readonly descending?: "Y" | "N";
  readonly p_id?: string;
  readonly qcolumns?: string;
  readonly p_pretty_print?: number;
  readonly queryset?: number;
  readonly responseset?: number;
  readonly [param: string]: QueryValue;
}

/** Parameters for endpoints whose query selector (`qid`) is required. */
export interface QidParams extends SearchParams {
  readonly qid: string;
}

/** Parameters for `get_map`, which requires both `qid` and `p_id`. */
export interface MapParams extends QidParams {
  readonly p_id: string;
}

/** Parameters for `get_info_clusters`, which requires `p_qid`. */
export interface ClusterParams extends SearchParams {
  readonly p_qid: string;
}

/** Constructor options for {@link AirClient}. */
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
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Description of a single HTTP call performed by the client. */
export interface AirRequest {
  readonly method: "GET" | "POST";
  readonly path: string;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly form?: Readonly<Record<string, QueryValue>>;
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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeForm(values: Readonly<Record<string, QueryValue>>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null) {
      params.append(key, String(value));
    }
  }
  return params.toString();
}

/**
 * Typed client for the EPA ECHO Clean Air Act REST services.
 *
 * @example
 * const client = new AirClient();
 * const page = await client.getFacilities({ p_st: "VA", responseset: 50 });
 */
export class AirClient {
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
  buildUrl(path: string, query?: Readonly<Record<string, QueryValue>>): URL {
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

  /** Execute a request with timeout, retry and backoff handling. */
  async send(request: AirRequest): Promise<Response> {
    const url = this.buildUrl(request.path, request.query);
    const body = request.form ? encodeForm(request.form) : undefined;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      if (request.signal?.aborted) {
        controller.abort();
      }
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      request.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(body !== undefined);
        const response = await this.fetchFn(url, {
          method: request.method,
          headers,
          body,
          signal: controller.signal,
        });
        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const detail = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${request.method} ${request.path}`,
          response.status,
          detail
        );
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
        request.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${request.path}`);
  }

  /** Execute a request and decode the JSON payload. */
  async requestJson<T>(request: AirRequest): Promise<T> {
    const response = await this.send(request);
    const text = await response.text();
    if (text.length === 0) {
      throw new ApiError("Empty response body", response.status, "");
    }
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      throw new ApiError("Malformed JSON response", response.status, text);
    }
    return data as T;
  }

  /** Execute a request and return the raw payload (CSV, GeoJSON or JSON text). */
  async requestText(request: AirRequest): Promise<string> {
    const response = await this.send(request);
    return response.text();
  }

  /** `GET /air_rest_services.get_download` */
  getDownload(params: QidParams, options: RequestOptions = {}): Promise<string> {
    return this.requestText({
      method: "GET",
      path: AIR_PATHS.download,
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /air_rest_services.get_download` */
  postDownload(body: QidParams, options: RequestOptions = {}): Promise<string> {
    return this.requestText({
      method: "POST",
      path: AIR_PATHS.download,
      form: body,
      signal: options.signal,
    });
  }

  /** `GET /air_rest_services.get_facilities` */
  getFacilities(params: SearchParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.requestJson<JsonObject>({
      method: "GET",
      path: AIR_PATHS.facilities,
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /air_rest_services.get_facilities` */
  postFacilities(body: SearchParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.requestJson<JsonObject>({
      method: "POST",
      path: AIR_PATHS.facilities,
      form: body,
      signal: options.signal,
    });
  }

  /** `GET /air_rest_services.get_facility_info` */
  getFacilityInfo(params: SearchParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.requestJson<JsonObject>({
      method: "GET",
      path: AIR_PATHS.facilityInfo,
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /air_rest_services.get_facility_info` */
  postFacilityInfo(body: SearchParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.requestJson<JsonObject>({
      method: "POST",
      path: AIR_PATHS.facilityInfo,
      form: body,
      signal: options.signal,
    });
  }

  /** `GET /air_rest_services.get_geojson` */
  getGeojson(params: QidParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.requestJson<JsonObject>({
      method: "GET",
      path: AIR_PATHS.geojson,
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /air_rest_services.get_geojson` */
  postGeojson(body: QidParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.requestJson<JsonObject>({
      method: "POST",
      path: AIR_PATHS.geojson,
      form: body,
      signal: options.signal,
    });
  }

  /** `GET /air_rest_services.get_info_clusters` */
  getInfoClusters(params: ClusterParams, options: RequestOptions = {}): Promise<string> {
    return this.requestText({
      method: "GET",
      path: AIR_PATHS.infoClusters,
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /air_rest_services.get_info_clusters` */
  postInfoClusters(body: ClusterParams, options: RequestOptions = {}): Promise<string> {
    return this.requestText({
      method: "POST",
      path: AIR_PATHS.infoClusters,
      form: body,
      signal: options.signal,
    });
  }

  /** `GET /air_rest_services.get_map` */
  getMap(params: MapParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.requestJson<JsonObject>({
      method: "GET",
      path: AIR_PATHS.map,
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /air_rest_services.get_map` */
  postMap(body: MapParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.requestJson<JsonObject>({
      method: "POST",
      path: AIR_PATHS.map,
      form: body,
      signal: options.signal,
    });
  }

  /** `GET /air_rest_services.get_qid` */
  getQid(params: QidParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.requestJson<JsonObject>({
      method: "GET",
      path: AIR_PATHS.qid,
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /air_rest_services.get_qid` */
  postQid(body: QidParams, options: RequestOptions = {}): Promise<JsonObject> {
    return this.requestJson<JsonObject>({
      method: "POST",
      path: AIR_PATHS.qid,
      form: body,
      signal: options.signal,
    });
  }

  /** `GET /air_rest_services.metadata` */
  getMetadata(params: SearchParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.requestJson<JsonObject>({
      method: "GET",
      path: AIR_PATHS.metadata,
      query: params,
      signal: options.signal,
    });
  }

  /** `POST /air_rest_services.metadata` */
  postMetadata(body: SearchParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.requestJson<JsonObject>({
      method: "POST",
      path: AIR_PATHS.metadata,
      form: body,
      signal: options.signal,
    });
  }

  private buildHeaders(hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (hasBody) {
      headers.set("Content-Type", "application/x-www-form-urlencoded");
    }
    return headers;
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new AirClient(options)`. */
export function createClient(options: ClientOptions = {}): AirClient {
  return new AirClient(options);
}
