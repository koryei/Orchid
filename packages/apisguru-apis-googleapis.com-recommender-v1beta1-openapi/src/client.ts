/**
 * Zero-dependency TypeScript SDK for the Google Cloud Recommender API (v1beta1).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import type {
  GoogleCloudLocationListLocationsResponse,
  GoogleCloudRecommenderV1beta1Insight,
  GoogleCloudRecommenderV1beta1InsightTypeConfig,
  GoogleCloudRecommenderV1beta1ListInsightTypesResponse,
  GoogleCloudRecommenderV1beta1ListInsightsResponse,
  GoogleCloudRecommenderV1beta1ListRecommendationsResponse,
  GoogleCloudRecommenderV1beta1ListRecommendersResponse,
  GoogleCloudRecommenderV1beta1MarkInsightAcceptedRequest,
  GoogleCloudRecommenderV1beta1MarkRecommendationClaimedRequest,
  GoogleCloudRecommenderV1beta1MarkRecommendationDismissedRequest,
  GoogleCloudRecommenderV1beta1MarkRecommendationFailedRequest,
  GoogleCloudRecommenderV1beta1MarkRecommendationSucceededRequest,
  GoogleCloudRecommenderV1beta1Recommendation,
  GoogleCloudRecommenderV1beta1RecommenderConfig,
} from "./types";

/** Default API origin for the Google Cloud Recommender service. */
export const DEFAULT_BASE_URL = "https://recommender.googleapis.com";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A bearer token, or a (possibly async) provider for one. */
export type AuthToken = string | (() => string | Promise<string>);

/** A scalar or scalar list accepted as a query parameter value. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[];

/** Query string parameters keyed by their wire name. */
export interface QueryParams {
  readonly [key: string]: QueryValue;
}

/**
 * The system query parameters Google APIs accept on every request.
 * See https://cloud.google.com/apis/docs/system-parameters.
 */
export interface GoogleApiQueryParams extends QueryParams {
  /** V1 error format. */
  readonly "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  readonly access_token?: string;
  /** Data format for response. */
  readonly alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  readonly callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  readonly fields?: string;
  /** API key. Identifies your project and provides API access and quota. */
  readonly key?: string;
  /** OAuth 2.0 token for the current user. */
  readonly oauth_token?: string;
  /** Returns the response with indentations and line breaks. */
  readonly prettyPrint?: boolean;
  /** Arbitrary string for quota purposes, at most 40 characters. */
  readonly quotaUser?: string;
  /** Upload protocol for media (e.g. "raw", "multipart"). */
  readonly upload_protocol?: string;
  /** Legacy upload protocol for media (e.g. "media", "multipart"). */
  readonly uploadType?: string;
}

/** Query parameters for paginated collection operations. */
export interface PageQuery extends GoogleApiQueryParams {
  /** The maximum number of results to return per page. */
  readonly pageSize?: number;
  /** A page token received from a previous call. */
  readonly pageToken?: string;
}

/** Query parameters for filtered, paginated collection operations. */
export interface FilterPageQuery extends PageQuery {
  /** Filter expression (AIP-160) restricting the returned resources. */
  readonly filter?: string;
}

/** Query parameters for config update operations. */
export interface UpdateConfigQuery extends GoogleApiQueryParams {
  /** The list of fields to be updated. */
  readonly updateMask?: string;
  /** Validate and preview the change without applying it. */
  readonly validateOnly?: boolean;
}

/** Configuration for {@link RecommenderClient}. */
export interface RecommenderClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** OAuth bearer token or a provider function invoked per request. */
  token?: AuthToken;
  /** API key, sent as the `key` query parameter when present. */
  apiKey?: string;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: Record<string, string>;
  readonly timeoutMs?: number;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

const P_INSIGHT_TYPES = "/v1beta1/insightTypes";
const P_RECOMMENDERS = "/v1beta1/recommenders";
const P_NAME = "/v1beta1/{name}";
const P_LOCATIONS = "/v1beta1/{name}/locations";
const P_MARK_ACCEPTED = "/v1beta1/{name}:markAccepted";
const P_MARK_CLAIMED = "/v1beta1/{name}:markClaimed";
const P_MARK_DISMISSED = "/v1beta1/{name}:markDismissed";
const P_MARK_FAILED = "/v1beta1/{name}:markFailed";
const P_MARK_SUCCEEDED = "/v1beta1/{name}:markSucceeded";
const P_INSIGHTS = "/v1beta1/{parent}/insights";
const P_RECOMMENDATIONS = "/v1beta1/{parent}/recommendations";

const EP_INSIGHT_TYPES_LIST: EndpointSpec = {
  method: "GET",
  path: P_INSIGHT_TYPES,
  operationId: "recommender.insightTypes.list",
};

const EP_RECOMMENDERS_LIST: EndpointSpec = {
  method: "GET",
  path: P_RECOMMENDERS,
  operationId: "recommender.recommenders.list",
};

const EP_RECOMMENDATION_GET: EndpointSpec = {
  method: "GET",
  path: P_NAME,
  operationId: "recommender.projects.locations.recommenders.recommendations.get",
};

const EP_RECOMMENDER_CONFIG_UPDATE: EndpointSpec = {
  method: "PATCH",
  path: P_NAME,
  operationId: "recommender.projects.locations.recommenders.updateConfig",
};

const EP_LOCATIONS_LIST: EndpointSpec = {
  method: "GET",
  path: P_LOCATIONS,
  operationId: "recommender.projects.locations.list",
};

const EP_INSIGHT_MARK_ACCEPTED: EndpointSpec = {
  method: "POST",
  path: P_MARK_ACCEPTED,
  operationId: "recommender.projects.locations.insightTypes.insights.markAccepted",
};

const EP_RECOMMENDATION_MARK_CLAIMED: EndpointSpec = {
  method: "POST",
  path: P_MARK_CLAIMED,
  operationId: "recommender.projects.locations.recommenders.recommendations.markClaimed",
};

const EP_RECOMMENDATION_MARK_DISMISSED: EndpointSpec = {
  method: "POST",
  path: P_MARK_DISMISSED,
  operationId: "recommender.projects.locations.recommenders.recommendations.markDismissed",
};

const EP_RECOMMENDATION_MARK_FAILED: EndpointSpec = {
  method: "POST",
  path: P_MARK_FAILED,
  operationId: "recommender.projects.locations.recommenders.recommendations.markFailed",
};

const EP_RECOMMENDATION_MARK_SUCCEEDED: EndpointSpec = {
  method: "POST",
  path: P_MARK_SUCCEEDED,
  operationId: "recommender.projects.locations.recommenders.recommendations.markSucceeded",
};

const EP_INSIGHTS_LIST: EndpointSpec = {
  method: "GET",
  path: P_INSIGHTS,
  operationId: "recommender.projects.locations.insightTypes.insights.list",
};

const EP_RECOMMENDATIONS_LIST: EndpointSpec = {
  method: "GET",
  path: P_RECOMMENDATIONS,
  operationId: "recommender.projects.locations.recommenders.recommendations.list",
};

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_INSIGHT_TYPES_LIST,
  EP_RECOMMENDERS_LIST,
  EP_RECOMMENDATION_GET,
  EP_RECOMMENDER_CONFIG_UPDATE,
  EP_LOCATIONS_LIST,
  EP_INSIGHT_MARK_ACCEPTED,
  EP_RECOMMENDATION_MARK_CLAIMED,
  EP_RECOMMENDATION_MARK_DISMISSED,
  EP_RECOMMENDATION_MARK_FAILED,
  EP_RECOMMENDATION_MARK_SUCCEEDED,
  EP_INSIGHTS_LIST,
  EP_RECOMMENDATIONS_LIST,
];

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a resource-name path parameter. Slashes are preserved because Google
 * resource names are multi-segment (`projects/1/locations/global/...`), while
 * traversal segments and control characters are rejected.
 */
function encodePathValue(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  const segments = raw.split("/");
  return segments
    .map((segment) => {
      if (segment.length === 0) {
        throw new Error(`Invalid empty segment in path parameter: ${raw}`);
      }
      if (segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter segment: ${segment}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function appendQuery(url: URL, query: QueryParams | undefined): void {
  if (!query) return;
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, String(item));
      }
      continue;
    }
    url.searchParams.append(key, String(value));
  }
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error?: { message?: unknown } }).error;
    if (error && typeof error.message === "string" && error.message.length > 0) {
      return error.message;
    }
  }
  return undefined;
}

/** Client for the Google Cloud Recommender API (v1beta1). */
export class RecommenderClient {
  readonly baseUrl: string;
  private readonly config: RecommenderClientConfig;

  constructor(config: RecommenderClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async authHeader(): Promise<string | undefined> {
    const token = this.config.token;
    if (!token) return undefined;
    const value = typeof token === "function" ? await token() : token;
    return value.length > 0 ? `Bearer ${value}` : undefined;
  }

  private buildUrl(
    endpoint: EndpointSpec,
    pathParams: Record<string, string | number | boolean> | undefined,
    query: QueryParams | undefined,
  ): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, this.config.apiKey ? { key: this.config.apiKey, ...query } : query);
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async request<T>(
    endpoint: EndpointSpec,
    options: RequestOptions & {
      body?: unknown;
      pathParams?: Record<string, string | number | boolean>;
      query?: QueryParams;
    } = {},
  ): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const url = this.buildUrl(endpoint, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));
      if (payload !== undefined) headers.set("Content-Type", "application/json");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const message = extractErrorMessage(parsed) ?? `HTTP ${response.status}`;
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status) && error.status < 500) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Lists available InsightTypes. No IAM permissions are required. */
  listInsightTypes(
    params: PageQuery = {},
    options: RequestOptions = {},
  ): Promise<GoogleCloudRecommenderV1beta1ListInsightTypesResponse> {
    return this.request(EP_INSIGHT_TYPES_LIST, { ...options, query: params });
  }

  /** Lists all available Recommenders. No IAM permissions are required. */
  listRecommenders(
    params: PageQuery = {},
    options: RequestOptions = {},
  ): Promise<GoogleCloudRecommenderV1beta1ListRecommendersResponse> {
    return this.request(EP_RECOMMENDERS_LIST, { ...options, query: params });
  }

  /** Gets the requested recommendation. Requires `recommender.*.get` IAM. */
  getRecommendation(
    name: string,
    params: GoogleApiQueryParams = {},
    options: RequestOptions = {},
  ): Promise<GoogleCloudRecommenderV1beta1Recommendation> {
    return this.request(EP_RECOMMENDATION_GET, { ...options, pathParams: { name }, query: params });
  }

  /** Updates a Recommender Config, creating a new revision of the config. */
  updateRecommenderConfig(
    name: string,
    body: GoogleCloudRecommenderV1beta1RecommenderConfig,
    params: UpdateConfigQuery = {},
    options: RequestOptions = {},
  ): Promise<GoogleCloudRecommenderV1beta1RecommenderConfig> {
    return this.request(EP_RECOMMENDER_CONFIG_UPDATE, {
      ...options,
      pathParams: { name },
      query: params,
      body,
    });
  }

  /** Lists locations with recommendations or insights. */
  listLocations(
    name: string,
    params: FilterPageQuery = {},
    options: RequestOptions = {},
  ): Promise<GoogleCloudLocationListLocationsResponse> {
    return this.request(EP_LOCATIONS_LIST, { ...options, pathParams: { name }, query: params });
  }

  /** Marks the Insight state as Accepted, stopping its content from updating. */
  markInsightAccepted(
    name: string,
    body: GoogleCloudRecommenderV1beta1MarkInsightAcceptedRequest,
    params: GoogleApiQueryParams = {},
    options: RequestOptions = {},
  ): Promise<GoogleCloudRecommenderV1beta1Insight> {
    return this.request(EP_INSIGHT_MARK_ACCEPTED, {
      ...options,
      pathParams: { name },
      query: params,
      body,
    });
  }

  /** Marks the Recommendation state as Claimed. */
  markRecommendationClaimed(
    name: string,
    body: GoogleCloudRecommenderV1beta1MarkRecommendationClaimedRequest,
    params: GoogleApiQueryParams = {},
    options: RequestOptions = {},
  ): Promise<GoogleCloudRecommenderV1beta1Recommendation> {
    return this.request(EP_RECOMMENDATION_MARK_CLAIMED, {
      ...options,
      pathParams: { name },
      query: params,
      body,
    });
  }

  /** Marks the Recommendation state as Dismissed. */
  markRecommendationDismissed(
    name: string,
    body: GoogleCloudRecommenderV1beta1MarkRecommendationDismissedRequest,
    params: GoogleApiQueryParams = {},
    options: RequestOptions = {},
  ): Promise<GoogleCloudRecommenderV1beta1Recommendation> {
    return this.request(EP_RECOMMENDATION_MARK_DISMISSED, {
      ...options,
      pathParams: { name },
      query: params,
      body,
    });
  }

  /** Marks the Recommendation state as Failed. */
  markRecommendationFailed(
    name: string,
    body: GoogleCloudRecommenderV1beta1MarkRecommendationFailedRequest,
    params: GoogleApiQueryParams = {},
    options: RequestOptions = {},
  ): Promise<GoogleCloudRecommenderV1beta1Recommendation> {
    return this.request(EP_RECOMMENDATION_MARK_FAILED, {
      ...options,
      pathParams: { name },
      query: params,
      body,
    });
  }

  /** Marks the Recommendation state as Succeeded. */
  markRecommendationSucceeded(
    name: string,
    body: GoogleCloudRecommenderV1beta1MarkRecommendationSucceededRequest,
    params: GoogleApiQueryParams = {},
    options: RequestOptions = {},
  ): Promise<GoogleCloudRecommenderV1beta1Recommendation> {
    return this.request(EP_RECOMMENDATION_MARK_SUCCEEDED, {
      ...options,
      pathParams: { name },
      query: params,
      body,
    });
  }

  /** Lists insights for the specified Cloud Resource. Requires `recommender.*.list`. */
  listInsights(
    parent: string,
    params: FilterPageQuery = {},
    options: RequestOptions = {},
  ): Promise<GoogleCloudRecommenderV1beta1ListInsightsResponse> {
    return this.request(EP_INSIGHTS_LIST, { ...options, pathParams: { parent }, query: params });
  }

  /** Lists recommendations for the specified Cloud Resource. Requires `recommender.*.list`. */
  listRecommendations(
    parent: string,
    params: FilterPageQuery = {},
    options: RequestOptions = {},
  ): Promise<GoogleCloudRecommenderV1beta1ListRecommendationsResponse> {
    return this.request(EP_RECOMMENDATIONS_LIST, { ...options, pathParams: { parent }, query: params });
  }
}

/** Create a {@link RecommenderClient}. */
export function createClient(config: RecommenderClientConfig = {}): RecommenderClient {
  return new RecommenderClient(config);
}

export type { GoogleCloudRecommenderV1beta1InsightTypeConfig };
