/**
 * Zero-dependency TypeScript SDK for the U.S. EPA ECHO Safe Drinking Water Act
 * (SDWA / SDWIS) REST services (`apisguru-apis-epa.gov-sdw-2019.10.15-swagger`).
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
  { method: "GET", path: "/sdw_rest_services.get_download", operationId: "getDownload" },
  { method: "POST", path: "/sdw_rest_services.get_download", operationId: "postDownload" },
  { method: "GET", path: "/sdw_rest_services.get_qid", operationId: "getQid" },
  { method: "POST", path: "/sdw_rest_services.get_qid", operationId: "postQid" },
  { method: "GET", path: "/sdw_rest_services.get_systems", operationId: "getSystems" },
  { method: "POST", path: "/sdw_rest_services.get_systems", operationId: "postSystems" },
  { method: "GET", path: "/sdw_rest_services.metadata", operationId: "getMetadata" },
  { method: "POST", path: "/sdw_rest_services.metadata", operationId: "postMetadata" },
];

/** Default API root taken from the OpenAPI `servers` entry. */
export const DEFAULT_BASE_URL = "https://echodata.epa.gov/echo";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or form parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameter names accepted by `get_systems`. */
export const SYSTEMS_PARAMS = [
  "output",
  "p_fn",
  "p_ct",
  "p_co",
  "p_fips",
  "p_st",
  "p_zip",
  "p_reg",
  "p_trb",
  "p_act",
  "p_qiv",
  "p_ico",
  "p_pid",
  "p_owop",
  "p_systyp",
  "p_swtyp",
  "p_popsv",
  "p_cntysv",
  "p_cs",
  "p_mr",
  "p_health",
  "p_other",
  "p_pn",
  "p_sv",
  "p_qs",
  "p_sfs",
  "p_pswpol",
  "p_pswvio",
  "p_pbale",
  "p_cuale",
  "p_rc350v",
  "p_pbv",
  "p_cuv",
  "p_lcrv",
  "p_fea",
  "p_feay",
  "p_feaa",
  "p_iea",
  "p_ieay",
  "p_ieaa",
  "p_qis",
  "p_pfead1",
  "p_pfead2",
  "p_pfeat",
  "p_ss5yr",
  "p_sdc",
  "p_sdc_ils",
  "p_ysl",
  "p_ysly",
  "p_ysla",
  "p_idt1",
  "p_idt2",
  "p_cms_flag",
  "queryset",
  "responseset",
  "callback",
  "qcolumns",
] as const;

/** Query parameter names accepted by `get_qid`. */
export const QID_PARAMS = [
  "output",
  "qid",
  "pageno",
  "callback",
  "newsort",
  "descending",
  "qcolumns",
] as const;

/** Query parameter names accepted by `get_download`. */
export const DOWNLOAD_PARAMS = ["output", "qid", "qcolumns"] as const;

/** Query parameter names accepted by `metadata`. */
export const METADATA_PARAMS = ["output", "callback"] as const;

/** A parameter of `get_systems`. */
export type SystemsParam = (typeof SYSTEMS_PARAMS)[number];
/** A parameter of `get_qid`. */
export type QidParam = (typeof QID_PARAMS)[number];
/** A parameter of `get_download`. */
export type DownloadParam = (typeof DOWNLOAD_PARAMS)[number];
/** A parameter of `metadata`. */
export type MetadataParam = (typeof METADATA_PARAMS)[number];

/** Parameters of `get_systems` / `post_systems`. */
export type SystemsParams = Partial<Record<SystemsParam, QueryValue>>;
/** Parameters of `get_qid` / `post_qid`; `qid` is required by the API. */
export type QidParams = Partial<Record<QidParam, QueryValue>> & { qid: string };
/** Parameters of `get_download` / `post_download`; `qid` is required by the API. */
export type DownloadParams = Partial<Record<DownloadParam, QueryValue>> & { qid: string };
/** Parameters of `metadata`. */
export type MetadataParams = Partial<Record<MetadataParam, QueryValue>>;

/** One public water system returned by the SDWIS search services. */
export interface WaterSystem {
  readonly [key: string]: unknown;
  /** Unique identifying code for a public water system, e.g. `VA0033235`. */
  readonly PWSId?: string;
  /** Name of the system regulated under the Safe Drinking Water Act. */
  readonly PWSName?: string;
  /** Two-letter state code of the system. */
  readonly StateCode?: string;
  /** Estimated average daily population served by the system. */
  readonly PopulationServedCount?: string;
  /** EPA region of the system, e.g. `04`. */
  readonly EPARegion?: string;
  /** Compliance status: No Violation, In Violation, Significant Noncompliance or Unknown. */
  readonly SNC?: string;
  /** URL of the facility Detailed Facility Report. */
  readonly DfrUrl?: string;
}

/** Results object returned by `get_qid` (page of water systems). */
export interface Sdw02 {
  readonly Message?: string;
  readonly PageNo?: string;
  readonly QueryID?: string;
  readonly QueryRows?: string;
  readonly WaterSystems?: readonly WaterSystem[];
}

/** Results object returned by `get_systems` (search summary plus systems). */
export interface Sdw03 extends Sdw02 {
  readonly BadSystemIDs?: string;
  readonly CVRows?: string;
  readonly FEARows?: string;
  readonly INSPRows?: string;
  readonly IndianCountryRows?: string;
  readonly InfFEARows?: string;
  readonly SVRows?: string;
  readonly V3Rows?: string;
  readonly Version?: string;
}

/** One column described by the metadata service. */
export interface Meta3 {
  readonly ColumnID?: string;
  readonly ColumnName?: string;
  readonly DataLength?: string;
  readonly DataType?: string;
  readonly Description?: string;
  readonly ObjectName?: string;
}

/** Results object returned by `metadata`. */
export interface Meta1 {
  readonly Message?: string;
  readonly ResultColumns?: readonly Meta3[];
}

/** Root envelope of every JSON response: `{ "Results": <results object> }`. */
export interface ResultsRoot<T> {
  readonly Results?: T;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to {@link DEFAULT_BASE_URL}. */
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

function parseJson(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function encodeParams(params: Record<string, QueryValue>, allowed: readonly string[]): URLSearchParams {
  const search = new URLSearchParams();
  for (const key of allowed) {
    const value = params[key];
    if (value === undefined || value === null || value === "") {
      continue;
    }
    search.set(key, String(value));
  }
  return search;
}

/**
 * Typed client for the EPA ECHO Safe Drinking Water Act REST services.
 *
 * @example
 * const client = new OrchidClient();
 * const systems = await client.getSystems({ p_st: "VA", p_systyp: "CWS" });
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
  buildUrl(path: string, query?: URLSearchParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of query ?? []) {
      url.searchParams.set(key, value);
    }
    return url;
  }

  /** `GET /sdw_rest_services.get_systems` — search public water systems. */
  getSystems(params: SystemsParams = {}, options: RequestOptions = {}): Promise<ResultsRoot<Sdw03>> {
    return this.request("GET", "/sdw_rest_services.get_systems", encodeParams(params, SYSTEMS_PARAMS), options);
  }

  /** `POST /sdw_rest_services.get_systems` — search public water systems. */
  postSystems(params: SystemsParams = {}, options: RequestOptions = {}): Promise<ResultsRoot<Sdw03>> {
    return this.request("POST", "/sdw_rest_services.get_systems", encodeParams(params, SYSTEMS_PARAMS), options);
  }

  /** `GET /sdw_rest_services.get_qid` — paginate a previous search by query id. */
  getQid(params: QidParams, options: RequestOptions = {}): Promise<ResultsRoot<Sdw02>> {
    return this.request("GET", "/sdw_rest_services.get_qid", encodeParams(params, QID_PARAMS), options);
  }

  /** `POST /sdw_rest_services.get_qid` — paginate a previous search by query id. */
  postQid(params: QidParams, options: RequestOptions = {}): Promise<ResultsRoot<Sdw02>> {
    return this.request("POST", "/sdw_rest_services.get_qid", encodeParams(params, QID_PARAMS), options);
  }

  /** `GET /sdw_rest_services.get_download` — CSV export of a query id. */
  getDownload(params: DownloadParams, options: RequestOptions = {}): Promise<string> {
    return this.requestText("GET", "/sdw_rest_services.get_download", encodeParams(params, DOWNLOAD_PARAMS), options);
  }

  /** `POST /sdw_rest_services.get_download` — CSV export of a query id. */
  postDownload(params: DownloadParams, options: RequestOptions = {}): Promise<string> {
    return this.requestText("POST", "/sdw_rest_services.get_download", encodeParams(params, DOWNLOAD_PARAMS), options);
  }

  /** `GET /sdw_rest_services.metadata` — column ids usable in `qcolumns`. */
  getMetadata(params: MetadataParams = {}, options: RequestOptions = {}): Promise<ResultsRoot<Meta1>> {
    return this.request("GET", "/sdw_rest_services.metadata", encodeParams(params, METADATA_PARAMS), options);
  }

  /** `POST /sdw_rest_services.metadata` — column ids usable in `qcolumns`. */
  postMetadata(params: MetadataParams = {}, options: RequestOptions = {}): Promise<ResultsRoot<Meta1>> {
    return this.request("POST", "/sdw_rest_services.metadata", encodeParams(params, METADATA_PARAMS), options);
  }

  private request<T>(method: string, path: string, body: URLSearchParams, options: RequestOptions): Promise<T> {
    return this.send(method, path, body, options).then((text) => parseJson(text, true) as T);
  }

  private requestText(method: string, path: string, body: URLSearchParams, options: RequestOptions): Promise<string> {
    return this.send(method, path, body, options);
  }

  private async send(
    method: string,
    path: string,
    body: URLSearchParams,
    options: RequestOptions
  ): Promise<string> {
    const isPost = method === "POST";
    const url = this.buildUrl(path, isPost ? undefined : body);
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
        let payload: string | undefined;
        if (isPost) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          payload = body.toString();
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();

        if (response.ok) {
          return text;
        }
        const parsed = parseJson(text, false);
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
