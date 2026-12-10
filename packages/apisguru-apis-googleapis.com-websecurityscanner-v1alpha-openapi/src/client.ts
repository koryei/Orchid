/**
 * Zero-dependency TypeScript SDK for the Web Security Scanner API
 * (`apisguru-apis-googleapis.com-websecurityscanner-v1alpha-openapi`).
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
  {
    method: "DELETE",
    path: "/v1alpha/{name}",
    operationId: "websecurityscanner.projects.scanConfigs.delete",
  },
  {
    method: "GET",
    path: "/v1alpha/{name}",
    operationId: "websecurityscanner.projects.scanConfigs.scanRuns.findings.get",
  },
  {
    method: "PATCH",
    path: "/v1alpha/{name}",
    operationId: "websecurityscanner.projects.scanConfigs.patch",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:start",
    operationId: "websecurityscanner.projects.scanConfigs.start",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:stop",
    operationId: "websecurityscanner.projects.scanConfigs.scanRuns.stop",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/crawledUrls",
    operationId: "websecurityscanner.projects.scanConfigs.scanRuns.crawledUrls.list",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/findingTypeStats",
    operationId: "websecurityscanner.projects.scanConfigs.scanRuns.findingTypeStats.list",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/findings",
    operationId: "websecurityscanner.projects.scanConfigs.scanRuns.findings.list",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/scanConfigs",
    operationId: "websecurityscanner.projects.scanConfigs.list",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/scanConfigs",
    operationId: "websecurityscanner.projects.scanConfigs.create",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/scanRuns",
    operationId: "websecurityscanner.projects.scanConfigs.scanRuns.list",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A generic empty message returned by write operations. */
export type Empty = Record<string, unknown>;

/** A ScanRun is an output-only resource representing an actual run of the scan. */
export interface ScanRun {
  readonly name?: string;
  readonly startTime?: string;
  readonly endTime?: string;
  readonly executionState?: string;
  readonly resultState?: string;
  readonly progressPercent?: number;
  readonly urlsCrawledCount?: string;
  readonly urlsTestedCount?: string;
  readonly hasVulnerabilities?: boolean;
}

/** Scan schedule configuration. */
export interface Schedule {
  readonly scheduleTime?: string;
  readonly intervalDurationDays?: number;
}

/** Authentication configuration using a custom account. */
export interface CustomAccount {
  readonly loginUrl?: string;
  readonly username?: string;
  readonly password?: string;
}

/** Authentication configuration using a Google account. */
export interface GoogleAccount {
  readonly username?: string;
  readonly password?: string;
}

/** Scan authentication configuration. */
export interface Authentication {
  readonly customAccount?: CustomAccount;
  readonly googleAccount?: GoogleAccount;
}

/** A ScanConfig resource contains the configurations to launch a scan. */
export interface ScanConfig {
  readonly name?: string;
  readonly displayName?: string;
  readonly startingUrls?: readonly string[];
  readonly blacklistPatterns?: readonly string[];
  readonly maxQps?: number;
  readonly userAgent?: string;
  readonly targetPlatforms?: readonly string[];
  readonly schedule?: Schedule;
  readonly authentication?: Authentication;
  readonly latestRun?: ScanRun;
}

/** Describes an HTTP header. */
export interface Header {
  readonly name?: string;
  readonly value?: string;
}

/** Information reported for an XSS. */
export interface Xss {
  readonly errorMessage?: string;
  readonly stackTraces?: readonly string[];
}

/** Information reported for an outdated library. */
export interface OutdatedLibrary {
  readonly libraryName?: string;
  readonly version?: string;
  readonly learnMoreUrls?: readonly string[];
}

/** Information regarding a resource causing the vulnerability. */
export interface ViolatingResource {
  readonly contentType?: string;
  readonly resourceUrl?: string;
}

/** Information about vulnerable or missing HTTP headers. */
export interface VulnerableHeaders {
  readonly headers?: readonly Header[];
  readonly missingHeaders?: readonly Header[];
}

/** Information about vulnerable request parameters. */
export interface VulnerableParameters {
  readonly parameterNames?: readonly string[];
}

/** A Finding resource represents a vulnerability instance identified during a ScanRun. */
export interface Finding {
  readonly name?: string;
  readonly findingType?: string;
  readonly httpMethod?: string;
  readonly fuzzedUrl?: string;
  readonly body?: string;
  readonly description?: string;
  readonly reproductionUrl?: string;
  readonly frameUrl?: string;
  readonly finalUrl?: string;
  readonly trackingId?: string;
  readonly outdatedLibrary?: OutdatedLibrary;
  readonly violatingResource?: ViolatingResource;
  readonly vulnerableHeaders?: VulnerableHeaders;
  readonly vulnerableParameters?: VulnerableParameters;
  readonly xss?: Xss;
}

/** Stats regarding a specific FindingType under a given ScanRun. */
export interface FindingTypeStats {
  readonly findingType?: string;
  readonly findingCount?: number;
}

/** A URL that was crawled during a ScanRun. */
export interface CrawledUrl {
  readonly url?: string;
  readonly httpMethod?: string;
  readonly body?: string;
}

/** Response for the `ListScanConfigs` method. */
export interface ListScanConfigsResponse {
  readonly scanConfigs?: readonly ScanConfig[];
  readonly nextPageToken?: string;
}

/** Response for the `ListScanRuns` method. */
export interface ListScanRunsResponse {
  readonly scanRuns?: readonly ScanRun[];
  readonly nextPageToken?: string;
}

/** Response for the `ListFindings` method. */
export interface ListFindingsResponse {
  readonly findings?: readonly Finding[];
  readonly nextPageToken?: string;
}

/** Response for the `ListFindingTypeStats` method. */
export interface ListFindingTypeStatsResponse {
  readonly findingTypeStats?: readonly FindingTypeStats[];
}

/** Response for the `ListCrawledUrls` method. */
export interface ListCrawledUrlsResponse {
  readonly crawledUrls?: readonly CrawledUrl[];
  readonly nextPageToken?: string;
}

/** Request body for the `StartScanRun` method. */
export type StartScanRunRequest = Record<string, unknown>;

/** Request body for the `StopScanRun` method. */
export type StopScanRunRequest = Record<string, unknown>;

/** Google standard query parameters shared by every operation. */
export interface CommonParams {
  readonly xgafv?: "1" | "2";
  readonly accessToken?: string;
  readonly alt?: "json" | "media" | "proto";
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
}

/** Pagination parameters shared by list operations. */
export interface ListParams {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Parameters for `ListFindings`. */
export interface ListFindingsParams extends ListParams {
  readonly filter?: string;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly common?: CommonParams;
}

/** Per-call options for list operations. */
export interface ListOptions extends RequestOptions, ListParams {}

/** Per-call options for `ListFindings`. */
export interface ListFindingsOptions extends RequestOptions, ListFindingsParams {}

/** Per-call options for `PatchScanConfig`. */
export interface PatchScanConfigOptions extends RequestOptions {
  readonly updateMask?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://websecurityscanner.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const PATH_PARAM = /\{([^}]+)\}/g;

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
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Encode a resource name while preserving its `/` hierarchy separators. */
function encodeResourceName(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(PATH_PARAM, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeResourceName(value);
  });
}

function commonQuery(common: CommonParams | undefined): Record<string, QueryValue> {
  if (common === undefined) {
    return {};
  }
  return {
    "$.xgafv": common.xgafv,
    access_token: common.accessToken,
    alt: common.alt,
    callback: common.callback,
    fields: common.fields,
    key: common.key,
    oauth_token: common.oauthToken,
    prettyPrint: common.prettyPrint,
    quotaUser: common.quotaUser,
    upload_protocol: common.uploadProtocol,
    uploadType: common.uploadType,
  };
}

function listQuery(options: ListParams): Record<string, QueryValue> {
  return { pageSize: options.pageSize, pageToken: options.pageToken };
}

/**
 * Typed client for the Web Security Scanner API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const configs = await client.listScanConfigs("projects/demo");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1alpha/{name}` — deletes a ScanConfig and its child resources. */
  async deleteScanConfig(name: string, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1alpha/{name}", { name }, commonQuery(options.common), undefined, options);
  }

  /** `GET /v1alpha/{name}` — gets a Finding. */
  async getFinding(name: string, options: RequestOptions = {}): Promise<Finding> {
    return this.request<Finding>("GET", "/v1alpha/{name}", { name }, commonQuery(options.common), undefined, options);
  }

  /** `PATCH /v1alpha/{name}` — updates a ScanConfig (partial update supported). */
  async patchScanConfig(
    name: string,
    body: ScanConfig,
    options: PatchScanConfigOptions = {}
  ): Promise<ScanConfig> {
    const query = { ...commonQuery(options.common), updateMask: options.updateMask };
    return this.request<ScanConfig>("PATCH", "/v1alpha/{name}", { name }, query, body, options);
  }

  /** `POST /v1alpha/{name}:start` — starts a ScanRun for the given ScanConfig. */
  async startScanRun(
    name: string,
    body: StartScanRunRequest = {},
    options: RequestOptions = {}
  ): Promise<ScanRun> {
    return this.request<ScanRun>(
      "POST",
      "/v1alpha/{name}:start",
      { name },
      commonQuery(options.common),
      body,
      options
    );
  }

  /** `POST /v1alpha/{name}:stop` — stops a ScanRun and returns it. */
  async stopScanRun(
    name: string,
    body: StopScanRunRequest = {},
    options: RequestOptions = {}
  ): Promise<ScanRun> {
    return this.request<ScanRun>(
      "POST",
      "/v1alpha/{name}:stop",
      { name },
      commonQuery(options.common),
      body,
      options
    );
  }

  /** `GET /v1alpha/{parent}/crawledUrls` — lists CrawledUrls under a ScanRun. */
  async listCrawledUrls(parent: string, options: ListOptions = {}): Promise<ListCrawledUrlsResponse> {
    const query = { ...commonQuery(options.common), ...listQuery(options) };
    return this.request<ListCrawledUrlsResponse>(
      "GET",
      "/v1alpha/{parent}/crawledUrls",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `GET /v1alpha/{parent}/findingTypeStats` — lists FindingTypeStats under a ScanRun. */
  async listFindingTypeStats(
    parent: string,
    options: RequestOptions = {}
  ): Promise<ListFindingTypeStatsResponse> {
    return this.request<ListFindingTypeStatsResponse>(
      "GET",
      "/v1alpha/{parent}/findingTypeStats",
      { parent },
      commonQuery(options.common),
      undefined,
      options
    );
  }

  /** `GET /v1alpha/{parent}/findings` — lists Findings under a ScanRun. */
  async listFindings(
    parent: string,
    options: ListFindingsOptions = {}
  ): Promise<ListFindingsResponse> {
    const query = { ...commonQuery(options.common), filter: options.filter, ...listQuery(options) };
    return this.request<ListFindingsResponse>(
      "GET",
      "/v1alpha/{parent}/findings",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `GET /v1alpha/{parent}/scanConfigs` — lists ScanConfigs under a project. */
  async listScanConfigs(
    parent: string,
    options: ListOptions = {}
  ): Promise<ListScanConfigsResponse> {
    const query = { ...commonQuery(options.common), ...listQuery(options) };
    return this.request<ListScanConfigsResponse>(
      "GET",
      "/v1alpha/{parent}/scanConfigs",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1alpha/{parent}/scanConfigs` — creates a new ScanConfig. */
  async createScanConfig(
    parent: string,
    body: ScanConfig,
    options: RequestOptions = {}
  ): Promise<ScanConfig> {
    return this.request<ScanConfig>(
      "POST",
      "/v1alpha/{parent}/scanConfigs",
      { parent },
      commonQuery(options.common),
      body,
      options
    );
  }

  /** `GET /v1alpha/{parent}/scanRuns` — lists ScanRuns under a ScanConfig. */
  async listScanRuns(parent: string, options: ListOptions = {}): Promise<ListScanRunsResponse> {
    const query = { ...commonQuery(options.common), ...listQuery(options) };
    return this.request<ListScanRunsResponse>(
      "GET",
      "/v1alpha/{parent}/scanRuns",
      { parent },
      query,
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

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
