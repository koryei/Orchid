/**
 * Zero-dependency TypeScript SDK for the Google Analytics API v3
 * (`apisguru-apis-googleapis.com-analytics-v3-openapi`).
 *
 * Built on Web Standards only: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/data/ga", operationId: "analytics.data.ga.get" },
  { method: "GET", path: "/data/mcf", operationId: "analytics.data.mcf.get" },
  { method: "GET", path: "/data/realtime", operationId: "analytics.data.realtime.get" },
  { method: "GET", path: "/management/accountSummaries", operationId: "analytics.management.accountSummaries.list" },
  { method: "GET", path: "/management/accounts", operationId: "analytics.management.accounts.list" },
  { method: "GET", path: "/management/accounts/{accountId}/entityUserLinks", operationId: "analytics.management.accountUserLinks.list" },
  { method: "POST", path: "/management/accounts/{accountId}/entityUserLinks", operationId: "analytics.management.accountUserLinks.insert" },
  { method: "DELETE", path: "/management/accounts/{accountId}/entityUserLinks/{linkId}", operationId: "analytics.management.accountUserLinks.delete" },
  { method: "PUT", path: "/management/accounts/{accountId}/entityUserLinks/{linkId}", operationId: "analytics.management.accountUserLinks.update" },
  { method: "GET", path: "/management/accounts/{accountId}/filters", operationId: "analytics.management.filters.list" },
  { method: "POST", path: "/management/accounts/{accountId}/filters", operationId: "analytics.management.filters.insert" },
  { method: "DELETE", path: "/management/accounts/{accountId}/filters/{filterId}", operationId: "analytics.management.filters.delete" },
  { method: "GET", path: "/management/accounts/{accountId}/filters/{filterId}", operationId: "analytics.management.filters.get" },
  { method: "PATCH", path: "/management/accounts/{accountId}/filters/{filterId}", operationId: "analytics.management.filters.patch" },
  { method: "PUT", path: "/management/accounts/{accountId}/filters/{filterId}", operationId: "analytics.management.filters.update" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties", operationId: "analytics.management.webproperties.list" },
  { method: "POST", path: "/management/accounts/{accountId}/webproperties", operationId: "analytics.management.webproperties.insert" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}", operationId: "analytics.management.webproperties.get" },
  { method: "PATCH", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}", operationId: "analytics.management.webproperties.patch" },
  { method: "PUT", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}", operationId: "analytics.management.webproperties.update" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/customDataSources", operationId: "analytics.management.customDataSources.list" },
  { method: "POST", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/customDataSources/{customDataSourceId}/deleteUploadData", operationId: "analytics.management.uploads.deleteUploadData" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/customDataSources/{customDataSourceId}/uploads", operationId: "analytics.management.uploads.list" },
  { method: "POST", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/customDataSources/{customDataSourceId}/uploads", operationId: "analytics.management.uploads.uploadData" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/customDataSources/{customDataSourceId}/uploads/{uploadId}", operationId: "analytics.management.uploads.get" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/customDimensions", operationId: "analytics.management.customDimensions.list" },
  { method: "POST", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/customDimensions", operationId: "analytics.management.customDimensions.insert" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/customDimensions/{customDimensionId}", operationId: "analytics.management.customDimensions.get" },
  { method: "PATCH", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/customDimensions/{customDimensionId}", operationId: "analytics.management.customDimensions.patch" },
  { method: "PUT", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/customDimensions/{customDimensionId}", operationId: "analytics.management.customDimensions.update" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/customMetrics", operationId: "analytics.management.customMetrics.list" },
  { method: "POST", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/customMetrics", operationId: "analytics.management.customMetrics.insert" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/customMetrics/{customMetricId}", operationId: "analytics.management.customMetrics.get" },
  { method: "PATCH", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/customMetrics/{customMetricId}", operationId: "analytics.management.customMetrics.patch" },
  { method: "PUT", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/customMetrics/{customMetricId}", operationId: "analytics.management.customMetrics.update" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/entityAdWordsLinks", operationId: "analytics.management.webPropertyAdWordsLinks.list" },
  { method: "POST", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/entityAdWordsLinks", operationId: "analytics.management.webPropertyAdWordsLinks.insert" },
  { method: "DELETE", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/entityAdWordsLinks/{webPropertyAdWordsLinkId}", operationId: "analytics.management.webPropertyAdWordsLinks.delete" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/entityAdWordsLinks/{webPropertyAdWordsLinkId}", operationId: "analytics.management.webPropertyAdWordsLinks.get" },
  { method: "PATCH", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/entityAdWordsLinks/{webPropertyAdWordsLinkId}", operationId: "analytics.management.webPropertyAdWordsLinks.patch" },
  { method: "PUT", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/entityAdWordsLinks/{webPropertyAdWordsLinkId}", operationId: "analytics.management.webPropertyAdWordsLinks.update" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/entityUserLinks", operationId: "analytics.management.webpropertyUserLinks.list" },
  { method: "POST", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/entityUserLinks", operationId: "analytics.management.webpropertyUserLinks.insert" },
  { method: "DELETE", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/entityUserLinks/{linkId}", operationId: "analytics.management.webpropertyUserLinks.delete" },
  { method: "PUT", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/entityUserLinks/{linkId}", operationId: "analytics.management.webpropertyUserLinks.update" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles", operationId: "analytics.management.profiles.list" },
  { method: "POST", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles", operationId: "analytics.management.profiles.insert" },
  { method: "DELETE", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}", operationId: "analytics.management.profiles.delete" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}", operationId: "analytics.management.profiles.get" },
  { method: "PATCH", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}", operationId: "analytics.management.profiles.patch" },
  { method: "PUT", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}", operationId: "analytics.management.profiles.update" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/entityUserLinks", operationId: "analytics.management.profileUserLinks.list" },
  { method: "POST", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/entityUserLinks", operationId: "analytics.management.profileUserLinks.insert" },
  { method: "DELETE", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/entityUserLinks/{linkId}", operationId: "analytics.management.profileUserLinks.delete" },
  { method: "PUT", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/entityUserLinks/{linkId}", operationId: "analytics.management.profileUserLinks.update" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/experiments", operationId: "analytics.management.experiments.list" },
  { method: "POST", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/experiments", operationId: "analytics.management.experiments.insert" },
  { method: "DELETE", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/experiments/{experimentId}", operationId: "analytics.management.experiments.delete" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/experiments/{experimentId}", operationId: "analytics.management.experiments.get" },
  { method: "PATCH", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/experiments/{experimentId}", operationId: "analytics.management.experiments.patch" },
  { method: "PUT", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/experiments/{experimentId}", operationId: "analytics.management.experiments.update" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/goals", operationId: "analytics.management.goals.list" },
  { method: "POST", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/goals", operationId: "analytics.management.goals.insert" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/goals/{goalId}", operationId: "analytics.management.goals.get" },
  { method: "PATCH", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/goals/{goalId}", operationId: "analytics.management.goals.patch" },
  { method: "PUT", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/goals/{goalId}", operationId: "analytics.management.goals.update" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/profileFilterLinks", operationId: "analytics.management.profileFilterLinks.list" },
  { method: "POST", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/profileFilterLinks", operationId: "analytics.management.profileFilterLinks.insert" },
  { method: "DELETE", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/profileFilterLinks/{linkId}", operationId: "analytics.management.profileFilterLinks.delete" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/profileFilterLinks/{linkId}", operationId: "analytics.management.profileFilterLinks.get" },
  { method: "PATCH", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/profileFilterLinks/{linkId}", operationId: "analytics.management.profileFilterLinks.patch" },
  { method: "PUT", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/profileFilterLinks/{linkId}", operationId: "analytics.management.profileFilterLinks.update" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/unsampledReports", operationId: "analytics.management.unsampledReports.list" },
  { method: "POST", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/unsampledReports", operationId: "analytics.management.unsampledReports.insert" },
  { method: "DELETE", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/unsampledReports/{unsampledReportId}", operationId: "analytics.management.unsampledReports.delete" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/profiles/{profileId}/unsampledReports/{unsampledReportId}", operationId: "analytics.management.unsampledReports.get" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/remarketingAudiences", operationId: "analytics.management.remarketingAudience.list" },
  { method: "POST", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/remarketingAudiences", operationId: "analytics.management.remarketingAudience.insert" },
  { method: "DELETE", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/remarketingAudiences/{remarketingAudienceId}", operationId: "analytics.management.remarketingAudience.delete" },
  { method: "GET", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/remarketingAudiences/{remarketingAudienceId}", operationId: "analytics.management.remarketingAudience.get" },
  { method: "PATCH", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/remarketingAudiences/{remarketingAudienceId}", operationId: "analytics.management.remarketingAudience.patch" },
  { method: "PUT", path: "/management/accounts/{accountId}/webproperties/{webPropertyId}/remarketingAudiences/{remarketingAudienceId}", operationId: "analytics.management.remarketingAudience.update" },
  { method: "POST", path: "/management/clientId:hashClientId", operationId: "analytics.management.clientId.hashClientId" },
  { method: "GET", path: "/management/segments", operationId: "analytics.management.segments.list" },
  { method: "GET", path: "/metadata/{reportType}/columns", operationId: "analytics.metadata.columns.list" },
  { method: "POST", path: "/provisioning/createAccountTicket", operationId: "analytics.provisioning.createAccountTicket" },
  { method: "POST", path: "/provisioning/createAccountTree", operationId: "analytics.provisioning.createAccountTree" },
  { method: "POST", path: "/userDeletion/userDeletionRequests:upsert", operationId: "analytics.userDeletion.userDeletionRequest.upsert" },
];

/** Operation id of every endpoint in {@link SDK_ENDPOINTS}. */
export type OperationId = string;

/** Index of the endpoint table by operation id. */
const BY_OPERATION: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Constructor options for {@link AnalyticsClient}. */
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
  signal?: AbortSignal;
}

/** Standard Google API query parameters shared by every operation. */
export interface StandardParams {
  [param: string]: QueryValue;
  alt?: "json";
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  userIp?: string;
}

/** `max-results` / `start-index` pagination parameters. */
export interface PagingParams {
  "max-results"?: number;
  "start-index"?: number;
}

/** Extra query parameters accepted by the custom dimension/metric write calls. */
export interface IgnoreLinksParams {
  ignoreCustomDataSourceLinks?: boolean;
}

/** Query parameters of the Core Reporting (`/data/ga`) endpoint. */
export interface GaQueryParams extends StandardParams {
  ids: string;
  "start-date": string;
  "end-date": string;
  metrics: string;
  dimensions?: string;
  filters?: string;
  "include-empty-rows"?: boolean;
  "max-results"?: number;
  output?: "dataTable" | "json";
  samplingLevel?: "DEFAULT" | "FASTER" | "HIGHER_PRECISION";
  segment?: string;
  sort?: string;
  "start-index"?: number;
}

/** Query parameters of the Multi-Channel Funnels (`/data/mcf`) endpoint. */
export interface McfQueryParams extends StandardParams {
  ids: string;
  "start-date": string;
  "end-date": string;
  metrics: string;
  dimensions?: string;
  filters?: string;
  "max-results"?: number;
  samplingLevel?: "DEFAULT" | "FASTER" | "HIGHER_PRECISION";
  sort?: string;
  "start-index"?: number;
}

/** Query parameters of the Real Time (`/data/realtime`) endpoint. */
export interface RealtimeQueryParams extends StandardParams {
  ids: string;
  metrics: string;
  dimensions?: string;
  filters?: string;
  "max-results"?: number;
  sort?: string;
}

/** Column header of an Analytics data response. */
export interface ColumnHeader {
  readonly name?: string;
  readonly columnType?: string;
  readonly dataType?: string;
}

/** Core reporting response (`GaData`). */
export interface GaData {
  readonly kind?: string;
  readonly id?: string;
  readonly columnHeaders?: readonly ColumnHeader[];
  readonly containsSampledData?: boolean;
  readonly dataLastRefreshed?: string;
  readonly itemsPerPage?: number;
  readonly nextLink?: string;
  readonly previousLink?: string;
  readonly rows?: readonly (readonly string[])[];
  readonly sampleSize?: string;
  readonly sampleSpace?: string;
  readonly selfLink?: string;
  readonly totalResults?: number;
  readonly totalsForAllResults?: Readonly<Record<string, string>>;
  readonly profileInfo?: Readonly<Record<string, unknown>>;
  readonly query?: Readonly<Record<string, unknown>>;
}

/** Multi-Channel Funnels response (`McfData`), whose rows hold union objects. */
export type McfData = Omit<GaData, "rows"> & {
  readonly rows?: readonly (readonly (Readonly<Record<string, unknown>>)[])[];
};

/** Real time response (`RealtimeData`). */
export type RealtimeData = GaData;

/** Generic Analytics management resource payload. */
export interface AnalyticsResource {
  readonly [key: string]: unknown;
}

/** Analytics management collection envelope. */
export interface AnalyticsCollection {
  readonly kind?: string;
  readonly items?: readonly AnalyticsResource[];
  readonly itemsPerPage?: number;
  readonly startIndex?: number;
  readonly totalResults?: number;
  readonly nextLink?: string;
  readonly previousLink?: string;
  readonly username?: string;
  readonly [key: string]: unknown;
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

const DEFAULT_BASE_URL = "https://analytics.googleapis.com/analytics/v3";
const RETRYABLE = new Set([429, 502, 503, 504]);
const UNSAFE_PARAM = /\.\.|\/|\\|%2e|%2f/i;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) throw new Error("Invalid CRLF sequence in header value");
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) throw new Error("Empty path parameter");
  if (UNSAFE_PARAM.test(raw)) throw new Error(`Unsafe path parameter: ${raw}`);
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    if (ok) throw new ApiError("Malformed JSON response", 200, text);
    return text;
  }
}

/** Per-call parameter bag accepted by {@link AnalyticsClient.invoke}. */
export interface InvokeParams {
  path?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  options?: RequestOptions;
}

/**
 * Typed, zero-dependency client for the Google Analytics API v3.
 *
 * @example
 * const client = new AnalyticsClient();
 * const accounts = await client.accountsList();
 */
export class AnalyticsClient {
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
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) throw new Error(`Missing required path parameter: ${key}`);
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) throw new Error("URL origin mismatch (SSRF blocked)");
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Look up the endpoint descriptor for an OpenAPI operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = BY_OPERATION.get(operationId);
    if (!found) throw new Error(`Unknown operationId: ${operationId}`);
    return found;
  }

  /** Execute any operation by its OpenAPI operation id. */
  invoke<T = unknown>(operationId: string, params: InvokeParams = {}): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(
      endpoint.method,
      endpoint.path,
      params.path ?? {},
      params.query,
      params.body,
      params.options ?? {}
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);

    for (let attempt = 0; ; attempt += 1) {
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
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) return parsed as T;
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1);
          await sleep(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** `GET /data/ga` — Analytics data for a view (profile). */
  gaGet(query: GaQueryParams, options: RequestOptions = {}): Promise<GaData> {
    return this.invoke<GaData>("analytics.data.ga.get", { query, options });
  }

  /** `GET /data/mcf` — Multi-Channel Funnels data for a view (profile). */
  mcfGet(query: McfQueryParams, options: RequestOptions = {}): Promise<McfData> {
    return this.invoke<McfData>("analytics.data.mcf.get", { query, options });
  }

  /** `GET /data/realtime` — real time data for a view (profile). */
  realtimeGet(query: RealtimeQueryParams, options: RequestOptions = {}): Promise<RealtimeData> {
    return this.invoke<RealtimeData>("analytics.data.realtime.get", { query, options });
  }

  /** `GET /management/accounts` */
  accountsList(query: StandardParams & PagingParams = {}, options: RequestOptions = {}): Promise<AnalyticsCollection> {
    return this.invoke("analytics.management.accounts.list", { query, options });
  }

  /** `POST /management/accounts/{accountId}/filters` */
  filtersInsert(accountId: string, body: AnalyticsResource, query: StandardParams = {}, options: RequestOptions = {}): Promise<AnalyticsResource> {
    return this.invoke("analytics.management.filters.insert", { path: { accountId }, query, body, options });
  }

  /** `GET .../webproperties/{webPropertyId}/profiles/{profileId}` */
  profilesGet(accountId: string, webPropertyId: string, profileId: string, query: StandardParams = {}, options: RequestOptions = {}): Promise<AnalyticsResource> {
    return this.invoke("analytics.management.profiles.get", { path: { accountId, webPropertyId, profileId }, query, options });
  }

  /** `GET /management/segments` */
  segmentsList(query: StandardParams & PagingParams = {}, options: RequestOptions = {}): Promise<AnalyticsCollection> {
    return this.invoke("analytics.management.segments.list", { query, options });
  }

  /** `GET /metadata/{reportType}/columns` */
  metadataColumnsList(reportType: string, query: StandardParams = {}, options: RequestOptions = {}): Promise<AnalyticsCollection> {
    return this.invoke("analytics.metadata.columns.list", { path: { reportType }, query, options });
  }
}

/** Convenience factory mirroring `new AnalyticsClient(options)`. */
export function createClient(options: ClientOptions = {}): AnalyticsClient {
  return new AnalyticsClient(options);
}
