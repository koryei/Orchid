/**
 * Zero-dependency TypeScript SDK for the Web Security Scanner API v1beta
 * (`apisguru-apis-googleapis.com-websecurityscanner-v1beta-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1beta/{name}", operationId: "websecurityscanner.projects.scanConfigs.delete" },
  { method: "GET", path: "/v1beta/{name}", operationId: "websecurityscanner.projects.scanConfigs.scanRuns.findings.get" },
  { method: "PATCH", path: "/v1beta/{name}", operationId: "websecurityscanner.projects.scanConfigs.patch" },
  { method: "POST", path: "/v1beta/{name}:start", operationId: "websecurityscanner.projects.scanConfigs.start" },
  { method: "POST", path: "/v1beta/{name}:stop", operationId: "websecurityscanner.projects.scanConfigs.scanRuns.stop" },
  { method: "GET", path: "/v1beta/{parent}/crawledUrls", operationId: "websecurityscanner.projects.scanConfigs.scanRuns.crawledUrls.list" },
  { method: "GET", path: "/v1beta/{parent}/findingTypeStats", operationId: "websecurityscanner.projects.scanConfigs.scanRuns.findingTypeStats.list" },
  { method: "GET", path: "/v1beta/{parent}/findings", operationId: "websecurityscanner.projects.scanConfigs.scanRuns.findings.list" },
  { method: "GET", path: "/v1beta/{parent}/scanConfigs", operationId: "websecurityscanner.projects.scanConfigs.list" },
  { method: "POST", path: "/v1beta/{parent}/scanConfigs", operationId: "websecurityscanner.projects.scanConfigs.create" },
  { method: "GET", path: "/v1beta/{parent}/scanRuns", operationId: "websecurityscanner.projects.scanConfigs.scanRuns.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters shared by every Google API method. */
export interface StandardParams {
  /** V1 error format: `"1"` or `"2"` (sent as `$.xgafv`). */
  xgafv?: "1" | "2";
  /** OAuth access token (sent as `access_token`). */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key for the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Return the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket string for server-side quota accounting. */
  quotaUser?: string;
  /** Upload protocol for media uploads. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media uploads. */
  uploadType?: string;
}

/** Per-call options. */
export interface RequestOptions {
  /** Caller-owned abort signal, forwarded to the in-flight request. */
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as a `Bearer` Authorization header. */
  accessToken?: string;
  /** API key sent as the `key` query parameter when no per-call key is given. */
  apiKey?: string;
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

/** A generic empty message. */
export interface Empty {
  readonly [field: string]: never;
}

/** Describes a HTTP header. */
export interface Header {
  readonly name?: string;
  readonly value?: string;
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

/** Information regarding a resource causing a vulnerability. */
export interface ViolatingResource {
  readonly contentType?: string;
  readonly resourceUrl?: string;
}

/** Information reported for an outdated library. */
export interface OutdatedLibrary {
  readonly learnMoreUrls?: readonly string[];
  readonly libraryName?: string;
  readonly version?: string;
}

/** Information about a vulnerability with an HTML form. */
export interface Form {
  readonly actionUri?: string;
  readonly fields?: readonly string[];
}

/** Information reported for an XSS. */
export interface Xss {
  readonly errorMessage?: string;
  readonly stackTraces?: readonly string[];
}

/** Information reported for an XXE. */
export interface Xxe {
  readonly payloadLocation?: "LOCATION_UNSPECIFIED" | "COMPLETE_REQUEST_BODY";
  readonly payloadValue?: string;
}

/** Authentication configuration using a custom account. */
export interface CustomAccount {
  readonly loginUrl?: string;
  readonly password?: string;
  readonly username?: string;
}

/** Authentication configuration using a Google account. */
export interface GoogleAccount {
  readonly password?: string;
  readonly username?: string;
}

/** Authentication configuration for Identity-Aware-Proxy (IAP). */
export interface IapTestServiceAccountInfo {
  readonly targetAudienceClientId?: string;
}

/** IAP credential description. */
export interface IapCredential {
  readonly iapTestServiceAccountInfo?: IapTestServiceAccountInfo;
}

/** Scan authentication configuration. */
export interface Authentication {
  readonly customAccount?: CustomAccount;
  readonly googleAccount?: GoogleAccount;
  readonly iapCredential?: IapCredential;
}

/** Scan schedule configuration. */
export interface Schedule {
  readonly intervalDurationDays?: number;
  readonly scheduleTime?: string;
}

/** The error trace of a ScanRun. */
export interface ScanConfigError {
  readonly code?: string;
  readonly fieldName?: string;
}

/** Error trace message for a ScanRun. */
export interface ScanRunErrorTrace {
  readonly code?: string;
  readonly mostCommonHttpErrorCode?: number;
  readonly scanConfigError?: ScanConfigError;
}

/** Warning trace message for a ScanRun. */
export interface ScanRunWarningTrace {
  readonly code?: string;
}

/** A ScanRun represents an actual run of the scan. */
export interface ScanRun {
  readonly endTime?: string;
  readonly errorTrace?: ScanRunErrorTrace;
  readonly executionState?: "EXECUTION_STATE_UNSPECIFIED" | "QUEUED" | "SCANNING" | "FINISHED";
  readonly hasVulnerabilities?: boolean;
  readonly name?: string;
  readonly progressPercent?: number;
  readonly resultState?: "RESULT_STATE_UNSPECIFIED" | "SUCCESS" | "ERROR" | "KILLED";
  readonly startTime?: string;
  readonly urlsCrawledCount?: string;
  readonly urlsTestedCount?: string;
  readonly warningTraces?: readonly ScanRunWarningTrace[];
}

/** A ScanConfig resource contains the configurations to launch a scan. */
export interface ScanConfig {
  readonly authentication?: Authentication;
  readonly blacklistPatterns?: readonly string[];
  readonly displayName?: string;
  readonly exportToSecurityCommandCenter?: "EXPORT_TO_SECURITY_COMMAND_CENTER_UNSPECIFIED" | "ENABLED" | "DISABLED";
  readonly ignoreHttpStatusErrors?: boolean;
  readonly latestRun?: ScanRun;
  readonly managedScan?: boolean;
  readonly maxQps?: number;
  readonly name?: string;
  readonly riskLevel?: "RISK_LEVEL_UNSPECIFIED" | "NORMAL" | "LOW";
  readonly schedule?: Schedule;
  readonly startingUrls?: readonly string[];
  readonly staticIpScan?: boolean;
  readonly targetPlatforms?: readonly ("TARGET_PLATFORM_UNSPECIFIED" | "APP_ENGINE" | "COMPUTE" | "CLOUD_RUN" | "CLOUD_FUNCTIONS")[];
  readonly userAgent?: "USER_AGENT_UNSPECIFIED" | "CHROME_LINUX" | "CHROME_ANDROID" | "SAFARI_IPHONE";
}

/** A vulnerability instance identified during a ScanRun. */
export interface Finding {
  readonly body?: string;
  readonly description?: string;
  readonly finalUrl?: string;
  readonly findingType?: string;
  readonly form?: Form;
  readonly frameUrl?: string;
  readonly fuzzedUrl?: string;
  readonly httpMethod?: string;
  readonly name?: string;
  readonly outdatedLibrary?: OutdatedLibrary;
  readonly reproductionUrl?: string;
  readonly severity?: "SEVERITY_UNSPECIFIED" | "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  readonly trackingId?: string;
  readonly violatingResource?: ViolatingResource;
  readonly vulnerableHeaders?: VulnerableHeaders;
  readonly vulnerableParameters?: VulnerableParameters;
  readonly xss?: Xss;
  readonly xxe?: Xxe;
}

/** A URL that was crawled during a ScanRun. */
export interface CrawledUrl {
  readonly body?: string;
  readonly httpMethod?: string;
  readonly url?: string;
}

/** Stats regarding a specific finding type. */
export interface FindingTypeStats {
  readonly findingCount?: number;
  readonly findingType?: string;
}

/** Response for the `ListCrawledUrls` method. */
export interface ListCrawledUrlsResponse {
  readonly crawledUrls?: readonly CrawledUrl[];
  readonly nextPageToken?: string;
}

/** Response for the `ListFindingTypeStats` method. */
export interface ListFindingTypeStatsResponse {
  readonly findingTypeStats?: readonly FindingTypeStats[];
}

/** Response for the `ListFindings` method. */
export interface ListFindingsResponse {
  readonly findings?: readonly Finding[];
  readonly nextPageToken?: string;
}

/** Response for the `ListScanConfigs` method. */
export interface ListScanConfigsResponse {
  readonly nextPageToken?: string;
  readonly scanConfigs?: readonly ScanConfig[];
}

/** Response for the `ListScanRuns` method. */
export interface ListScanRunsResponse {
  readonly nextPageToken?: string;
  readonly scanRuns?: readonly ScanRun[];
}

/** Request for the `StartScanRun` method. */
export interface StartScanRunRequest {
  readonly [field: string]: never;
}

/** Request for the `StopScanRun` method. */
export interface StopScanRunRequest {
  readonly [field: string]: never;
}

/** Parameters for `DELETE /v1beta/{name}` (delete ScanConfig). */
export interface DeleteScanConfigParams extends StandardParams {
  /** Required. Resource name `projects/{projectId}/scanConfigs/{scanConfigId}`. */
  name: string;
}

/** Parameters for `GET /v1beta/{name}` (get Finding). */
export interface GetFindingParams extends StandardParams {
  /** Required. Full resource name of the Finding. */
  name: string;
}

/** Parameters for `PATCH /v1beta/{name}` (patch ScanConfig). */
export interface PatchScanConfigParams extends StandardParams {
  /** Resource name `projects/{projectId}/scanConfigs/{scanConfigId}`. */
  name: string;
  /** Field mask applied to the resource. */
  updateMask?: string;
}

/** Parameters for `POST /v1beta/{name}:start`. */
export interface StartScanConfigParams extends StandardParams {
  /** Required. Resource name of the ScanConfig to start. */
  name: string;
}

/** Parameters for `POST /v1beta/{name}:stop`. */
export interface StopScanRunParams extends StandardParams {
  /** Required. Resource name of the ScanRun to stop. */
  name: string;
}

/** Parameters for `GET /v1beta/{parent}/crawledUrls`. */
export interface ListCrawledUrlsParams extends StandardParams {
  /** Required. Scan run resource name. */
  parent: string;
  /** Maximum number of CrawledUrls to return. */
  pageSize?: number;
  /** Page token from a previous List request. */
  pageToken?: string;
}

/** Parameters for `GET /v1beta/{parent}/findingTypeStats`. */
export interface ListFindingTypeStatsParams extends StandardParams {
  /** Required. Scan run resource name. */
  parent: string;
}

/** Parameters for `GET /v1beta/{parent}/findings`. */
export interface ListFindingsParams extends StandardParams {
  /** Required. Scan run resource name. */
  parent: string;
  /** Required. Filter expression, e.g. `finding_type=SQL_INJECTION`. */
  filter?: string;
  /** Maximum number of Findings to return. */
  pageSize?: number;
  /** Page token from a previous List request. */
  pageToken?: string;
}

/** Parameters for `GET /v1beta/{parent}/scanConfigs`. */
export interface ListScanConfigsParams extends StandardParams {
  /** Required. Project resource name `projects/{projectId}`. */
  parent: string;
  /** Maximum number of ScanConfigs to return. */
  pageSize?: number;
  /** Page token from a previous List request. */
  pageToken?: string;
}

/** Parameters for `POST /v1beta/{parent}/scanConfigs`. */
export interface CreateScanConfigParams extends StandardParams {
  /** Required. Project resource name `projects/{projectId}`. */
  parent: string;
}

/** Parameters for `GET /v1beta/{parent}/scanRuns`. */
export interface ListScanRunsParams extends StandardParams {
  /** Required. Scan config resource name. */
  parent: string;
  /** Maximum number of ScanRuns to return. */
  pageSize?: number;
  /** Page token from a previous List request. */
  pageToken?: string;
}

const DEFAULT_BASE_URL = "https://websecurityscanner.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a resource name for a path segment while preserving its `/`
 * separators (`projects/p/scanConfigs/c`). Dot segments and backslashes are
 * rejected to prevent path traversal.
 */
function encodeResourceName(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  const segments = value.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${value}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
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

function standardQuery(params: StandardParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

/**
 * Typed client for the Web Security Scanner API v1beta.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const configs = await client.listScanConfigs({ parent: "projects/my-project" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams?: Record<string, string>,
    query?: Record<string, QueryValue>
  ): URL {
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeResourceName(value);
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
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

  /** `DELETE /v1beta/{name}` - deletes an existing ScanConfig and its children. */
  async deleteScanConfig(params: DeleteScanConfigParams, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1beta/{name}", options, {
      pathParams: { name: params.name },
      query: standardQuery(params),
    });
  }

  /** `GET /v1beta/{name}` - gets a Finding. */
  async getFinding(params: GetFindingParams, options: RequestOptions = {}): Promise<Finding> {
    return this.request<Finding>("GET", "/v1beta/{name}", options, {
      pathParams: { name: params.name },
      query: standardQuery(params),
    });
  }

  /** `PATCH /v1beta/{name}` - updates (partially) a ScanConfig. */
  async patchScanConfig(
    params: PatchScanConfigParams,
    body: ScanConfig,
    options: RequestOptions = {}
  ): Promise<ScanConfig> {
    return this.request<ScanConfig>("PATCH", "/v1beta/{name}", options, {
      pathParams: { name: params.name },
      query: { ...standardQuery(params), updateMask: params.updateMask },
      body,
    });
  }

  /** `POST /v1beta/{name}:start` - starts a ScanRun for the given ScanConfig. */
  async startScanConfig(
    params: StartScanConfigParams,
    body: StartScanRunRequest = {},
    options: RequestOptions = {}
  ): Promise<ScanRun> {
    return this.request<ScanRun>("POST", "/v1beta/{name}:start", options, {
      pathParams: { name: params.name },
      query: standardQuery(params),
      body,
    });
  }

  /** `POST /v1beta/{name}:stop` - stops a ScanRun and returns it. */
  async stopScanRun(
    params: StopScanRunParams,
    body: StopScanRunRequest = {},
    options: RequestOptions = {}
  ): Promise<ScanRun> {
    return this.request<ScanRun>("POST", "/v1beta/{name}:stop", options, {
      pathParams: { name: params.name },
      query: standardQuery(params),
      body,
    });
  }

  /** `GET /v1beta/{parent}/crawledUrls` - lists CrawledUrls under a ScanRun. */
  async listCrawledUrls(
    params: ListCrawledUrlsParams,
    options: RequestOptions = {}
  ): Promise<ListCrawledUrlsResponse> {
    return this.request<ListCrawledUrlsResponse>("GET", "/v1beta/{parent}/crawledUrls", options, {
      pathParams: { parent: params.parent },
      query: { ...standardQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
    });
  }

  /** `GET /v1beta/{parent}/findingTypeStats` - lists stats under a ScanRun. */
  async listFindingTypeStats(
    params: ListFindingTypeStatsParams,
    options: RequestOptions = {}
  ): Promise<ListFindingTypeStatsResponse> {
    return this.request<ListFindingTypeStatsResponse>("GET", "/v1beta/{parent}/findingTypeStats", options, {
      pathParams: { parent: params.parent },
      query: standardQuery(params),
    });
  }

  /** `GET /v1beta/{parent}/findings` - lists Findings under a ScanRun. */
  async listFindings(params: ListFindingsParams, options: RequestOptions = {}): Promise<ListFindingsResponse> {
    return this.request<ListFindingsResponse>("GET", "/v1beta/{parent}/findings", options, {
      pathParams: { parent: params.parent },
      query: {
        ...standardQuery(params),
        filter: params.filter,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
    });
  }

  /** `GET /v1beta/{parent}/scanConfigs` - lists ScanConfigs under a project. */
  async listScanConfigs(
    params: ListScanConfigsParams,
    options: RequestOptions = {}
  ): Promise<ListScanConfigsResponse> {
    return this.request<ListScanConfigsResponse>("GET", "/v1beta/{parent}/scanConfigs", options, {
      pathParams: { parent: params.parent },
      query: { ...standardQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
    });
  }

  /** `POST /v1beta/{parent}/scanConfigs` - creates a new ScanConfig. */
  async createScanConfig(
    params: CreateScanConfigParams,
    body: ScanConfig,
    options: RequestOptions = {}
  ): Promise<ScanConfig> {
    return this.request<ScanConfig>("POST", "/v1beta/{parent}/scanConfigs", options, {
      pathParams: { parent: params.parent },
      query: standardQuery(params),
      body,
    });
  }

  /** `GET /v1beta/{parent}/scanRuns` - lists ScanRuns under a ScanConfig. */
  async listScanRuns(params: ListScanRunsParams, options: RequestOptions = {}): Promise<ListScanRunsResponse> {
    return this.request<ListScanRunsResponse>("GET", "/v1beta/{parent}/scanRuns", options, {
      pathParams: { parent: params.parent },
      query: { ...standardQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
    });
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    options: RequestOptions,
    init: {
      pathParams?: Record<string, string>;
      query?: Record<string, QueryValue>;
      body?: unknown;
    } = {}
  ): Promise<T> {
    const query: Record<string, QueryValue> = { ...init.query };
    if (query.key === undefined && this.apiKey !== undefined) {
      query.key = this.apiKey;
    }
    const url = this.buildUrl(pathTemplate, init.pathParams, query);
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
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        let bodyText: string | undefined;
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          bodyText = JSON.stringify(init.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted === true) {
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
