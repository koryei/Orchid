/**
 * Zero-dependency TypeScript SDK for Amazon DevOps Guru
 * (`apisguru-apis-amazonaws.com-devops-guru-2020-12-01-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 * No runtime npm dependencies.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Every `(METHOD, path, operationId)` triple of the OpenAPI document. */
const OPS = [
  ["PUT", "/channels", "AddNotificationChannel"],
  ["POST", "/channels", "ListNotificationChannels"],
  ["DELETE", "/insights/{Id}", "DeleteInsight"],
  ["GET", "/insights/{Id}", "DescribeInsight"],
  ["GET", "/accounts/health", "DescribeAccountHealth"],
  ["POST", "/accounts/overview", "DescribeAccountOverview"],
  ["GET", "/anomalies/{Id}", "DescribeAnomaly"],
  ["POST", "/event-sources", "DescribeEventSourcesConfig"],
  ["PUT", "/event-sources", "UpdateEventSourcesConfig"],
  ["POST", "/feedback", "DescribeFeedback"],
  ["PUT", "/feedback", "PutFeedback"],
  ["POST", "/organization/health", "DescribeOrganizationHealth"],
  ["POST", "/organization/overview", "DescribeOrganizationOverview"],
  ["POST", "/organization/health/resource-collection", "DescribeOrganizationResourceCollectionHealth"],
  ["GET", "/accounts/health/resource-collection/{ResourceCollectionType}", "DescribeResourceCollectionHealth"],
  ["GET", "/service-integrations", "DescribeServiceIntegration"],
  ["PUT", "/service-integrations", "UpdateServiceIntegration"],
  ["GET", "/cost-estimation", "GetCostEstimation"],
  ["PUT", "/cost-estimation", "StartCostEstimation"],
  ["GET", "/resource-collections/{ResourceCollectionType}", "GetResourceCollection"],
  ["POST", "/anomalies/insight/{InsightId}", "ListAnomaliesForInsight"],
  ["POST", "/list-log-anomalies", "ListAnomalousLogGroups"],
  ["POST", "/events", "ListEvents"],
  ["POST", "/insights", "ListInsights"],
  ["POST", "/monitoredResources", "ListMonitoredResources"],
  ["POST", "/organization/insights", "ListOrganizationInsights"],
  ["POST", "/recommendations", "ListRecommendations"],
  ["DELETE", "/channels/{Id}", "RemoveNotificationChannel"],
  ["POST", "/insights/search", "SearchInsights"],
  ["POST", "/organization/insights/search", "SearchOrganizationInsights"],
  ["PUT", "/resource-collections", "UpdateResourceCollection"],
] as const;

/** 100% of the `(METHOD, path)` pairs defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A JSON scalar, array or object. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** A JSON object payload. */
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

/** Generic response payload returned by operations without a dedicated type. */
export interface ApiResponse {
  readonly [field: string]: JsonValue;
}

/** Value accepted as a query-string parameter (arrays repeat the key). */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Query-string map. */
export type Query = Readonly<Record<string, QueryValue>>;

/** Path parameter map (`{Id}` -> `"abc123"`). */
export type PathParams = Readonly<Record<string, string | number>>;

/** Extra headers supplied per call. */
export type HeadersInput = Readonly<Record<string, string>>;

/** Per-call options shared by every operation. */
export interface CallOptions {
  /** Query-string parameters. */
  readonly query?: Query;
  /** JSON request body. */
  readonly body?: JsonValue;
  /** Per-call headers (merged over client headers). */
  readonly headers?: HeadersInput;
  /** Caller abort signal. */
  readonly signal?: AbortSignal;
}

/** Constructor options for {@link DevOpsGuruClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://devops-guru.<region>.amazonaws.com`. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request (for example SigV4 `Authorization`). */
  readonly headers?: HeadersInput;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** A start/end time range. */
export interface TimeRange {
  readonly StartTime?: string;
  readonly EndTime?: string;
  readonly FromTime?: string;
  readonly ToTime?: string;
}

/** An Amazon Web Services tag collection. */
export interface TagCollection {
  readonly AppBoundaryKey?: string;
  readonly TagValues?: readonly string[];
}

/** The resources analyzed by DevOps Guru. */
export interface ResourceCollection {
  readonly CloudFormation?: { readonly StackNames?: readonly string[] };
  readonly Tags?: readonly TagCollection[];
}

/** A notification channel (Amazon SNS topic plus optional filters). */
export interface NotificationChannel {
  readonly Id?: string;
  readonly Config?: {
    readonly Sns?: { readonly TopicArn?: string };
    readonly Filters?: {
      readonly Severities?: readonly string[];
      readonly MessageTypes?: readonly string[];
    };
  };
}

/** Open proactive/reactive insight counters and mean time to recover. */
export interface InsightHealth {
  readonly OpenProactiveInsights?: number;
  readonly OpenReactiveInsights?: number;
  readonly MeanTimeToRecoverInMilliseconds?: number;
}

/** Details about an insight. */
export interface Insight {
  readonly Id?: string;
  readonly Name?: string;
  readonly Severity?: "LOW" | "MEDIUM" | "HIGH";
  readonly Status?: "ONGOING" | "CLOSED";
  readonly InsightTimeRange?: TimeRange;
  readonly PredictionTimeRange?: TimeRange;
  readonly ResourceCollection?: ResourceCollection;
  readonly SsmOpsItemId?: string;
  readonly Description?: string;
}

/** Details about an anomaly. */
export interface Anomaly {
  readonly Id?: string;
  readonly Severity?: "LOW" | "MEDIUM" | "HIGH";
  readonly Status?: "ONGOING" | "CLOSED";
  readonly UpdateTime?: string;
  readonly AnomalyTimeRange?: TimeRange;
  readonly AssociatedInsightId?: string;
  readonly Description?: string;
}

/** A paginated collection response. */
export interface Page<T> {
  readonly NextToken?: string;
  readonly Items?: readonly T[];
}

/** Error thrown for non-2xx responses. */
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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE = new Set<number>([429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function safeHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function isList(value: QueryValue): value is readonly (string | number)[] {
  return typeof value === "object" && value !== null;
}

/**
 * Typed client for Amazon DevOps Guru.
 *
 * @example
 * const client = new DevOpsGuruClient({ region: "eu-west-1" });
 * const health = await client.describeAccountHealth();
 */
export class DevOpsGuruClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: HeadersInput;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? `https://devops-guru.${this.region}.amazonaws.com`;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for an OpenAPI path.
   *
   * `{Param}` templates are replaced from `pathParams`. The resulting URL is
   * checked against the configured origin so a hostile parameter can never
   * redirect the request elsewhere (SSRF guard).
   */
  buildUrl(path: string, pathParams: PathParams = {}, query?: Query): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const template = path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = Object.hasOwn(pathParams, key) ? pathParams[key] : undefined;
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(String(value));
    });
    const url = new URL(`${base}${template.startsWith("/") ? template : `/${template}`}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null) continue;
      if (isList(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation by method/path, used by generated and MCP callers. */
  async invoke<T>(
    method: string,
    path: string,
    pathParams: PathParams = {},
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const upper = method.toUpperCase();

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
          headers.set(key, safeHeader(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method: upper, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${upper} ${path}`, response.status, parsed);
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
        options.signal?.removeEventListener("abort", forward);
      }
    }
    throw new Error(`Request failed: ${upper} ${path}`);
  }

  /** `PUT /channels` - add a notification channel. */
  addNotificationChannel(o: CallOptions = {}): Promise<{ Id?: string } & ApiResponse> {
    return this.invoke("PUT", "/channels", {}, o);
  }

  /** `POST /channels` - list notification channels. */
  listNotificationChannels(o: CallOptions = {}): Promise<{ Channels?: readonly NotificationChannel[] } & ApiResponse> {
    return this.invoke("POST", "/channels", {}, o);
  }

  /** `DELETE /insights/{Id}` - delete an insight. */
  deleteInsight(id: string, o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("DELETE", "/insights/{Id}", { Id: id }, o);
  }

  /** `GET /insights/{Id}` - describe an insight. */
  describeInsight(id: string, o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("GET", "/insights/{Id}", { Id: id }, o);
  }

  /** `GET /accounts/health` - account level insight and metric counters. */
  describeAccountHealth(o: CallOptions = {}): Promise<InsightHealth & ApiResponse> {
    return this.invoke("GET", "/accounts/health", {}, o);
  }

  /** `POST /accounts/overview` - account overview for a time range. */
  describeAccountOverview(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("POST", "/accounts/overview", {}, o);
  }

  /** `GET /anomalies/{Id}` - describe an anomaly. */
  describeAnomaly(id: string, o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("GET", "/anomalies/{Id}", { Id: id }, o);
  }

  /** `POST /event-sources` - describe event source configuration. */
  describeEventSourcesConfig(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("POST", "/event-sources", {}, o);
  }

  /** `PUT /event-sources` - update event source configuration. */
  updateEventSourcesConfig(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("PUT", "/event-sources", {}, o);
  }

  /** `POST /feedback` - describe the most recent feedback. */
  describeFeedback(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("POST", "/feedback", {}, o);
  }

  /** `PUT /feedback` - record feedback about an insight. */
  putFeedback(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("PUT", "/feedback", {}, o);
  }

  /** `POST /organization/health` - organization level health. */
  describeOrganizationHealth(o: CallOptions = {}): Promise<InsightHealth & ApiResponse> {
    return this.invoke("POST", "/organization/health", {}, o);
  }

  /** `POST /organization/overview` - organization overview for a time range. */
  describeOrganizationOverview(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("POST", "/organization/overview", {}, o);
  }

  /** `POST /organization/health/resource-collection` - organization resource health. */
  describeOrganizationResourceCollectionHealth(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("POST", "/organization/health/resource-collection", {}, o);
  }

  /** `GET /accounts/health/resource-collection/{ResourceCollectionType}` - resource collection health. */
  describeResourceCollectionHealth(collectionType: string, o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke(
      "GET",
      "/accounts/health/resource-collection/{ResourceCollectionType}",
      { ResourceCollectionType: collectionType },
      o
    );
  }

  /** `GET /service-integrations` - describe service integrations. */
  describeServiceIntegration(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("GET", "/service-integrations", {}, o);
  }

  /** `PUT /service-integrations` - update a service integration. */
  updateServiceIntegration(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("PUT", "/service-integrations", {}, o);
  }

  /** `GET /cost-estimation` - get the monthly cost estimate. */
  getCostEstimation(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("GET", "/cost-estimation", {}, o);
  }

  /** `PUT /cost-estimation` - start a monthly cost estimate. */
  startCostEstimation(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("PUT", "/cost-estimation", {}, o);
  }

  /** `GET /resource-collections/{ResourceCollectionType}` - get a resource collection. */
  getResourceCollection(collectionType: string, o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke(
      "GET",
      "/resource-collections/{ResourceCollectionType}",
      { ResourceCollectionType: collectionType },
      o
    );
  }

  /** `POST /anomalies/insight/{InsightId}` - list the anomalies of an insight. */
  listAnomaliesForInsight(insightId: string, o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("POST", "/anomalies/insight/{InsightId}", { InsightId: insightId }, o);
  }

  /** `POST /list-log-anomalies` - list log groups containing anomalies. */
  listAnomalousLogGroups(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("POST", "/list-log-anomalies", {}, o);
  }

  /** `POST /events` - list resource events. */
  listEvents(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("POST", "/events", {}, o);
  }

  /** `POST /insights` - list insights by status. */
  listInsights(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("POST", "/insights", {}, o);
  }

  /** `POST /monitoredResources` - list monitored resources. */
  listMonitoredResources(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("POST", "/monitoredResources", {}, o);
  }

  /** `POST /organization/insights` - list organization insights. */
  listOrganizationInsights(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("POST", "/organization/insights", {}, o);
  }

  /** `POST /recommendations` - list recommendations for an insight. */
  listRecommendations(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("POST", "/recommendations", {}, o);
  }

  /** `DELETE /channels/{Id}` - remove a notification channel. */
  removeNotificationChannel(id: string, o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("DELETE", "/channels/{Id}", { Id: id }, o);
  }

  /** `POST /insights/search` - search insights. */
  searchInsights(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("POST", "/insights/search", {}, o);
  }

  /** `POST /organization/insights/search` - search organization insights. */
  searchOrganizationInsights(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("POST", "/organization/insights/search", {}, o);
  }

  /** `PUT /resource-collections` - update the analyzed resource collection. */
  updateResourceCollection(o: CallOptions = {}): Promise<ApiResponse> {
    return this.invoke("PUT", "/resource-collections", {}, o);
  }
}

/** Convenience factory mirroring `new DevOpsGuruClient(options)`. */
export function createClient(options: ClientOptions = {}): DevOpsGuruClient {
  return new DevOpsGuruClient(options);
}
