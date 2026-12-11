/**
 * Zero-dependency TypeScript SDK for the U.S. EPA ECHO Detailed Facility Report
 * (DFR) REST services (`apisguru-apis-epa.gov-dfr-0.0.0-swagger`).
 *
 * Every operation uses only Web Standards: `fetch`, `URL`, `URLSearchParams`,
 * `Headers` and `AbortController`. The 94 OpenAPI operations are driven by one
 * compact route table, so the client stays small without losing any endpoint.
 */
import {
  assertSafeKey,
  assertSafePath,
  assertSafeScalar,
  isAborted,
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
const DOWNLOAD_KEYS = [
  "air_3_yr_download",
  "cwa_3_yr_effluent_download",
  "cwa_3_yr_sepscs_download",
  "get_csv",
  "rcra_3_yr_download",
] as const;

type DownloadKey = (typeof DOWNLOAD_KEYS)[number];

const DOWNLOAD_SET: ReadonlySet<string> = new Set(DOWNLOAD_KEYS);

/** The only POST operation whose OpenAPI document declares query parameters. */
const POST_QUERY_KEYS: ReadonlySet<string> = new Set(["get_d80d90s_details"]);

type D80d90Key = "get_d80d90s_details";

/** True when the operation streams a CSV/binary payload instead of JSON. */
export function isDownloadOperation(key: string): boolean {
  return DOWNLOAD_SET.has(key);
}

const VERBS = ["GET", "POST"] as const;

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
export const SDK_ENDPOINTS: readonly EndpointSpec[] = DFR_SERVICES.flatMap((key) =>
  VERBS.map((method) => ({ method, path: `${SVC}${key}`, operationId: operationId(method, key) }))
);

/**
 * Resolve after `ms`, or immediately once `signal` aborts, so a cancelled call
 * never keeps a backoff timer (or the process) alive.
 */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (isAborted(signal)) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    const onAbort = (): void => {
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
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
    const signal = options.signal;
    if (isAborted(signal)) {
      throw new Error("Request aborted before dispatch");
    }
    const bearer = this.tokenProvider === undefined ? undefined : await this.tokenProvider();
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      signal?.addEventListener("abort", forward, { once: true });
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
          await sleep(this.retryDelay(response, attempt + 1), signal);
          if (isAborted(signal)) {
            throw new Error("Request aborted during backoff");
          }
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
        if (attempt < this.maxRetries && !isAborted(signal)) {
          await sleep(this.baseDelayMs * (attempt + 1), signal);
          if (!isAborted(signal)) {
            continue;
          }
        }
        const message = error instanceof Error ? error.message : String(error);
        const safe = redactSecrets(message);
        throw safe === message ? error : new Error(safe);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forward);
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
}

/** `get_dfr` -> `Dfr`, `cwa_3_yr_effluent_download` -> `Cwa3YrEffluentDownload`. */
type CamelCase<S extends string> = S extends `${infer Head}_${infer Rest}`
  ? `${Capitalize<Head>}${CamelCase<Rest>}`
  : Capitalize<S>;

type ServiceName<K extends string> = K extends `get_${infer Rest}` ? Rest : K;

type MethodName<M extends HttpMethod, K extends string> = `${Lowercase<M>}${CamelCase<ServiceName<K>>}`;

type ServiceParams<K extends string> = K extends D80d90Key ? D80d90Params : DfrParams;

type ServiceArgs<K extends string> = K extends DownloadKey
  ? [params?: DfrQuery, options?: RequestOptions]
  : [params: ServiceParams<K>, options?: RequestOptions];

type ServiceResult<K extends string> = K extends DownloadKey ? string : DfrResponse;

/** One typed method per OpenAPI operation, e.g. `getDfr` and `postDfr`. */
type ServiceMethods = {
  [K in DfrServiceKey as MethodName<"GET", K>]: (...args: ServiceArgs<K>) => Promise<ServiceResult<K>>;
} & {
  [K in DfrServiceKey as MethodName<"POST", K>]: (...args: ServiceArgs<K>) => Promise<ServiceResult<K>>;
};

export interface OrchidClient extends ServiceMethods {}

// Every operation method is installed once on the prototype from the route table.
for (const key of DFR_SERVICES) {
  for (const verb of VERBS) {
    Object.defineProperty(OrchidClient.prototype, operationId(verb, key), {
      value(this: OrchidClient, params: DfrQuery = {}, options: RequestOptions = {}) {
        return this.call(verb, key, params, options);
      },
      writable: true,
      configurable: true,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
