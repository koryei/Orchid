/**
 * Zero-dependency TypeScript SDK for the Google Cloud Recommender API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-recommender-v1-openapi.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Query parameters supported by every Google API v1 method. */
export type GoogleCommonParams = {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
};

/** Query parameters accepted by paginated list methods. */
export type ListParams = GoogleCommonParams & {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
};

/** Query parameters accepted by the recommender config update method. */
export type UpdateConfigParams = GoogleCommonParams & {
  updateMask?: string;
  validateOnly?: boolean;
};

/** Flat query map forwarded to the transport. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Configuration for {@link RecommenderClient}. */
export interface RecommenderClientOptions {
  /** API root, defaults to `https://recommender.googleapis.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link RecommenderClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Represents an amount of money with its currency type. */
export interface GoogleTypeMoney {
  currencyCode?: string;
  nanos?: number;
  units?: string;
}

/** Contains metadata about how much money a recommendation can save or incur. */
export interface CostProjection {
  cost?: GoogleTypeMoney;
  costInLocalCurrency?: GoogleTypeMoney;
  duration?: string;
}

/** Contains information on the impact of a reliability recommendation. */
export interface ReliabilityProjection {
  details?: Record<string, unknown>;
  risks?: Array<"RISK_TYPE_UNSPECIFIED" | "SERVICE_DISRUPTION" | "DATA_LOSS" | "ACCESS_DENY">;
}

/** Contains various ways of describing the impact on security. */
export interface SecurityProjection {
  details?: Record<string, unknown>;
}

/** Contains metadata about how much sustainability a recommendation can save or incur. */
export interface SustainabilityProjection {
  duration?: string;
  kgCO2e?: number;
}

/** Contains the impact a recommendation can have for a given category. */
export interface Impact {
  category?: string;
  costProjection?: CostProjection;
  reliabilityProjection?: ReliabilityProjection;
  securityProjection?: SecurityProjection;
  sustainabilityProjection?: SustainabilityProjection;
}

/** Reference to an associated insight. */
export interface RecommendationInsightReference {
  insight?: string;
}

/** Reference to an associated recommendation. */
export interface InsightRecommendationReference {
  recommendation?: string;
}

/** Information for the state of a recommendation, with metadata. */
export interface RecommendationStateInfo {
  state?: "STATE_UNSPECIFIED" | "ACTIVE" | "CLAIMED" | "SUCCEEDED" | "FAILED" | "DISMISSED";
  stateMetadata?: Record<string, string>;
}

/** Information related to the state of an insight. */
export interface InsightStateInfo {
  state?: "STATE_UNSPECIFIED" | "ACTIVE" | "ACCEPTED" | "DISMISSED";
  stateMetadata?: Record<string, string>;
}

/** Contains various matching options for values of a GCP resource field. */
export interface ValueMatcher {
  matchesPattern?: string;
}

/** Contains an operation for a resource loosely based on the JSON-PATCH format. */
export interface Operation {
  action?: string;
  path?: string;
  pathFilters?: Record<string, unknown>;
  pathValueMatchers?: Record<string, ValueMatcher>;
  resource?: string;
  resourceType?: string;
  sourcePath?: string;
  sourceResource?: string;
  value?: unknown;
  valueMatcher?: ValueMatcher;
}

/** Group of operations that need to be performed atomically. */
export interface OperationGroup {
  operations?: Operation[];
}

/** Contains what resources are changing and how they are changing. */
export interface RecommendationContent {
  operationGroups?: OperationGroup[];
  overview?: Record<string, unknown>;
}

/** A recommendation along with a suggested action. */
export interface Recommendation {
  additionalImpact?: Impact[];
  associatedInsights?: RecommendationInsightReference[];
  content?: RecommendationContent;
  description?: string;
  etag?: string;
  lastRefreshTime?: string;
  name?: string;
  primaryImpact?: Impact;
  priority?: "PRIORITY_UNSPECIFIED" | "P4" | "P3" | "P2" | "P1";
  recommenderSubtype?: string;
  stateInfo?: RecommendationStateInfo;
  targetResources?: string[];
  xorGroupId?: string;
}

/** An insight along with the information used to derive the insight. */
export interface Insight {
  associatedRecommendations?: InsightRecommendationReference[];
  category?: string;
  content?: Record<string, unknown>;
  description?: string;
  etag?: string;
  insightSubtype?: string;
  lastRefreshTime?: string;
  name?: string;
  observationPeriod?: string;
  severity?: "SEVERITY_UNSPECIFIED" | "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  stateInfo?: InsightStateInfo;
  targetResources?: string[];
}

/** A configuration to customize the generation of recommendations. */
export interface RecommenderGenerationConfig {
  params?: Record<string, unknown>;
}

/** Configuration for a Recommender. */
export interface RecommenderConfig {
  annotations?: Record<string, string>;
  displayName?: string;
  etag?: string;
  name?: string;
  recommenderGenerationConfig?: RecommenderGenerationConfig;
  revisionId?: string;
  updateTime?: string;
}

/** Request for the `MarkInsightAccepted` method. */
export interface MarkInsightAcceptedRequest {
  etag?: string;
  stateMetadata?: Record<string, string>;
}

/** Request for the `MarkRecommendationClaimed` method. */
export interface MarkRecommendationClaimedRequest {
  etag?: string;
  stateMetadata?: Record<string, string>;
}

/** Request for the `MarkRecommendationDismissed` method. */
export interface MarkRecommendationDismissedRequest {
  etag?: string;
}

/** Request for the `MarkRecommendationFailed` method. */
export interface MarkRecommendationFailedRequest {
  etag?: string;
  stateMetadata?: Record<string, string>;
}

/** Request for the `MarkRecommendationSucceeded` method. */
export interface MarkRecommendationSucceededRequest {
  etag?: string;
  stateMetadata?: Record<string, string>;
}

/** Response to the `ListInsights` method. */
export interface ListInsightsResponse {
  insights?: Insight[];
  nextPageToken?: string;
}

/** Response to the `ListRecommendations` method. */
export interface ListRecommendationsResponse {
  nextPageToken?: string;
  recommendations?: Recommendation[];
}

/** Error thrown for any non-2xx response or transport failure. */
export class RecommenderApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RecommenderApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://recommender.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes one templated path parameter. Resource names such as
 * `projects/p/locations/l/recommenders/r` legitimately contain slashes, so
 * segments are preserved while traversal and control characters are rejected.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n\u0000]/.test(raw)) {
    throw new Error("Path parameter must not contain control characters");
  }
  if (raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment === ".." || segment === ".") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(baseUrl: string, pathTemplate: string, pathParams?: Record<string, string | number | boolean>, query?: QueryParams): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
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

function isRetryable(err: unknown): boolean {
  if (err instanceof RecommenderApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud Recommender API v1. */
export class RecommenderClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: RecommenderClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted = err instanceof RecommenderApiError && err.retryAfterMs !== undefined ? err.retryAfterMs : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new RecommenderApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * `GET /v1/{name}` - Gets the requested recommendation.
   * Requires the `recommender.*.get` IAM permission for the specified recommender.
   */
  getRecommendation(name: string, params: GoogleCommonParams = {}): Promise<Recommendation> {
    return this.request<Recommendation>("GET", "/v1/{name}", { pathParams: { name }, query: params });
  }

  /**
   * `PATCH /v1/{name}` - Updates a Recommender Config, creating a new revision.
   */
  updateRecommenderConfig(name: string, body: RecommenderConfig, params: UpdateConfigParams = {}): Promise<RecommenderConfig> {
    return this.request<RecommenderConfig>("PATCH", "/v1/{name}", { pathParams: { name }, query: params, body });
  }

  /**
   * `POST /v1/{name}:markAccepted` - Marks an insight state as accepted.
   */
  markInsightAccepted(name: string, body: MarkInsightAcceptedRequest, params: GoogleCommonParams = {}): Promise<Insight> {
    return this.request<Insight>("POST", "/v1/{name}:markAccepted", { pathParams: { name }, query: params, body });
  }

  /**
   * `POST /v1/{name}:markClaimed` - Marks a recommendation state as claimed.
   */
  markRecommendationClaimed(name: string, body: MarkRecommendationClaimedRequest, params: GoogleCommonParams = {}): Promise<Recommendation> {
    return this.request<Recommendation>("POST", "/v1/{name}:markClaimed", { pathParams: { name }, query: params, body });
  }

  /**
   * `POST /v1/{name}:markDismissed` - Marks a recommendation state as dismissed.
   */
  markRecommendationDismissed(name: string, body: MarkRecommendationDismissedRequest, params: GoogleCommonParams = {}): Promise<Recommendation> {
    return this.request<Recommendation>("POST", "/v1/{name}:markDismissed", { pathParams: { name }, query: params, body });
  }

  /**
   * `POST /v1/{name}:markFailed` - Marks a recommendation state as failed.
   */
  markRecommendationFailed(name: string, body: MarkRecommendationFailedRequest, params: GoogleCommonParams = {}): Promise<Recommendation> {
    return this.request<Recommendation>("POST", "/v1/{name}:markFailed", { pathParams: { name }, query: params, body });
  }

  /**
   * `POST /v1/{name}:markSucceeded` - Marks a recommendation state as succeeded.
   */
  markRecommendationSucceeded(name: string, body: MarkRecommendationSucceededRequest, params: GoogleCommonParams = {}): Promise<Recommendation> {
    return this.request<Recommendation>("POST", "/v1/{name}:markSucceeded", { pathParams: { name }, query: params, body });
  }

  /**
   * `GET /v1/{parent}/insights` - Lists insights for the specified Cloud Resource.
   */
  listInsights(parent: string, params: ListParams = {}): Promise<ListInsightsResponse> {
    return this.request<ListInsightsResponse>("GET", "/v1/{parent}/insights", { pathParams: { parent }, query: params });
  }

  /**
   * `GET /v1/{parent}/recommendations` - Lists recommendations for the specified Cloud Resource.
   */
  listRecommendations(parent: string, params: ListParams = {}): Promise<ListRecommendationsResponse> {
    return this.request<ListRecommendationsResponse>("GET", "/v1/{parent}/recommendations", { pathParams: { parent }, query: params });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/{name}", operationId: "recommender.projects.locations.recommenders.recommendations.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "recommender.projects.locations.recommenders.updateConfig" },
  { method: "POST", path: "/v1/{name}:markAccepted", operationId: "recommender.projects.locations.insightTypes.insights.markAccepted" },
  { method: "POST", path: "/v1/{name}:markClaimed", operationId: "recommender.projects.locations.recommenders.recommendations.markClaimed" },
  { method: "POST", path: "/v1/{name}:markDismissed", operationId: "recommender.projects.locations.recommenders.recommendations.markDismissed" },
  { method: "POST", path: "/v1/{name}:markFailed", operationId: "recommender.projects.locations.recommenders.recommendations.markFailed" },
  { method: "POST", path: "/v1/{name}:markSucceeded", operationId: "recommender.projects.locations.recommenders.recommendations.markSucceeded" },
  { method: "GET", path: "/v1/{parent}/insights", operationId: "recommender.projects.locations.insightTypes.insights.list" },
  { method: "GET", path: "/v1/{parent}/recommendations", operationId: "recommender.projects.locations.recommenders.recommendations.list" },
];
