/**
 * Zero-dependency TypeScript SDK for the AWS Resilience Hub API (2020-04-30).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-resiliencehub-2020-04-30-openapi.json`
 * is exposed through {@link SDK_ENDPOINTS} and a typed method on
 * {@link ResilienceHubClient}.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ResilienceHubClient}. */
export interface ResilienceHubClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ResilienceHubApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ResilienceHubApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://resiliencehub.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const RETRYABLE_IDS = new Set(["ThrottlingException", "InternalServerException"]);

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (retryAfter !== null && Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * 2 ** attempt;
}

function isRetryableBody(body: unknown): boolean {
  if (typeof body !== "object" || body === null) {
    return false;
  }
  const kind = (body as JsonObject).__type;
  if (typeof kind !== "string") {
    return false;
  }
  return [...RETRYABLE_IDS].some((id) => kind.startsWith(id));
}

function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol} (SSRF blocked)`);
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url.toString();
}

function appendQuery(path: string, query: Record<string, unknown>): string {
  const url = new URL(`https://placeholder.invalid${path}`);
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        if (item !== undefined && item !== null) {
          url.searchParams.append(key, String(item));
        }
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
  const search = url.searchParams.toString();
  return search.length > 0 ? `${url.pathname}?${search}` : url.pathname;
}

/** Path to a Resilience Hub operation; the service routes on the URL path. */
function opPath(operationId: string): string {
  const kebab = operationId.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
  return `/${kebab}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/add-draft-app-version-resource-mappings", operationId: "AddDraftAppVersionResourceMappings" },
  { method: "POST", path: "/batch-update-recommendation-status", operationId: "BatchUpdateRecommendationStatus" },
  { method: "POST", path: "/create-app", operationId: "CreateApp" },
  { method: "POST", path: "/create-app-version-app-component", operationId: "CreateAppVersionAppComponent" },
  { method: "POST", path: "/create-app-version-resource", operationId: "CreateAppVersionResource" },
  { method: "POST", path: "/create-recommendation-template", operationId: "CreateRecommendationTemplate" },
  { method: "POST", path: "/create-resiliency-policy", operationId: "CreateResiliencyPolicy" },
  { method: "POST", path: "/delete-app", operationId: "DeleteApp" },
  { method: "POST", path: "/delete-app-assessment", operationId: "DeleteAppAssessment" },
  { method: "POST", path: "/delete-app-input-source", operationId: "DeleteAppInputSource" },
  { method: "POST", path: "/delete-app-version-app-component", operationId: "DeleteAppVersionAppComponent" },
  { method: "POST", path: "/delete-app-version-resource", operationId: "DeleteAppVersionResource" },
  { method: "POST", path: "/delete-recommendation-template", operationId: "DeleteRecommendationTemplate" },
  { method: "POST", path: "/delete-resiliency-policy", operationId: "DeleteResiliencyPolicy" },
  { method: "POST", path: "/describe-app", operationId: "DescribeApp" },
  { method: "POST", path: "/describe-app-assessment", operationId: "DescribeAppAssessment" },
  { method: "POST", path: "/describe-app-version", operationId: "DescribeAppVersion" },
  { method: "POST", path: "/describe-app-version-app-component", operationId: "DescribeAppVersionAppComponent" },
  { method: "POST", path: "/describe-app-version-resource", operationId: "DescribeAppVersionResource" },
  { method: "POST", path: "/describe-app-version-resources-resolution-status", operationId: "DescribeAppVersionResourcesResolutionStatus" },
  { method: "POST", path: "/describe-app-version-template", operationId: "DescribeAppVersionTemplate" },
  { method: "POST", path: "/describe-draft-app-version-resources-import-status", operationId: "DescribeDraftAppVersionResourcesImportStatus" },
  { method: "POST", path: "/describe-resiliency-policy", operationId: "DescribeResiliencyPolicy" },
  { method: "POST", path: "/import-resources-to-draft-app-version", operationId: "ImportResourcesToDraftAppVersion" },
  { method: "POST", path: "/list-alarm-recommendations", operationId: "ListAlarmRecommendations" },
  { method: "POST", path: "/list-app-assessment-compliance-drifts", operationId: "ListAppAssessmentComplianceDrifts" },
  { method: "GET", path: "/list-app-assessments", operationId: "ListAppAssessments" },
  { method: "POST", path: "/list-app-component-compliances", operationId: "ListAppComponentCompliances" },
  { method: "POST", path: "/list-app-component-recommendations", operationId: "ListAppComponentRecommendations" },
  { method: "POST", path: "/list-app-input-sources", operationId: "ListAppInputSources" },
  { method: "POST", path: "/list-app-version-app-components", operationId: "ListAppVersionAppComponents" },
  { method: "POST", path: "/list-app-version-resource-mappings", operationId: "ListAppVersionResourceMappings" },
  { method: "POST", path: "/list-app-version-resources", operationId: "ListAppVersionResources" },
  { method: "POST", path: "/list-app-versions", operationId: "ListAppVersions" },
  { method: "GET", path: "/list-apps", operationId: "ListApps" },
  { method: "GET", path: "/list-recommendation-templates#assessmentArn", operationId: "ListRecommendationTemplates" },
  { method: "GET", path: "/list-resiliency-policies", operationId: "ListResiliencyPolicies" },
  { method: "POST", path: "/list-sop-recommendations", operationId: "ListSopRecommendations" },
  { method: "GET", path: "/list-suggested-resiliency-policies", operationId: "ListSuggestedResiliencyPolicies" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/list-test-recommendations", operationId: "ListTestRecommendations" },
  { method: "POST", path: "/list-unsupported-app-version-resources", operationId: "ListUnsupportedAppVersionResources" },
  { method: "POST", path: "/publish-app-version", operationId: "PublishAppVersion" },
  { method: "POST", path: "/put-draft-app-version-template", operationId: "PutDraftAppVersionTemplate" },
  { method: "POST", path: "/remove-draft-app-version-resource-mappings", operationId: "RemoveDraftAppVersionResourceMappings" },
  { method: "POST", path: "/resolve-app-version-resources", operationId: "ResolveAppVersionResources" },
  { method: "POST", path: "/start-app-assessment", operationId: "StartAppAssessment" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/update-app", operationId: "UpdateApp" },
  { method: "POST", path: "/update-app-version", operationId: "UpdateAppVersion" },
  { method: "POST", path: "/update-app-version-app-component", operationId: "UpdateAppVersionAppComponent" },
  { method: "POST", path: "/update-app-version-resource", operationId: "UpdateAppVersionResource" },
  { method: "POST", path: "/update-resiliency-policy", operationId: "UpdateResiliencyPolicy" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the AWS Resilience Hub API.
 *
 * Transport concerns (timeouts, abort signals, retry with exponential
 * backoff) live in {@link ResilienceHubClient.request} so every endpoint
 * method stays a thin typed wrapper.
 */
export class ResilienceHubClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ResilienceHubClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://resiliencehub.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    method: string,
    operationId: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        const retryable = RETRYABLE_STATUS.has(response.status) || isRetryableBody(parsed);
        if (retryable && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new ResilienceHubApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ResilienceHubApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, this.baseDelayMs, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  private post<T>(operationId: string, body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.request<T>("POST", operationId, opPath(operationId), body, options);
  }

  private get<T>(
    operationId: string,
    path: string,
    query: Record<string, unknown>,
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>("GET", operationId, appendQuery(path, query), undefined, options);
  }

  /** Adds the resource mapping for the draft application version. */
  addDraftAppVersionResourceMappings(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post<JsonObject>("AddDraftAppVersionResourceMappings", body, options);
  }

  /** Includes or excludes one or more operational recommendations. */
  batchUpdateRecommendationStatus(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post<JsonObject>("BatchUpdateRecommendationStatus", body, options);
  }

  /** Creates a Resilience Hub application. */
  createApp(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("CreateApp", body, options);
  }

  /** Creates a new Application Component in the application. */
  createAppVersionAppComponent(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post<JsonObject>("CreateAppVersionAppComponent", body, options);
  }

  /** Adds a resource to the application and assigns Application Components. */
  createAppVersionResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("CreateAppVersionResource", body, options);
  }

  /** Creates a new recommendation template for the application. */
  createRecommendationTemplate(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("CreateRecommendationTemplate", body, options);
  }

  /** Creates a resiliency policy for an application. */
  createResiliencyPolicy(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("CreateResiliencyPolicy", body, options);
  }

  /** Deletes a Resilience Hub application. */
  deleteApp(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("DeleteApp", body, options);
  }

  /** Deletes an application assessment. */
  deleteAppAssessment(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("DeleteAppAssessment", body, options);
  }

  /** Deletes the input source and its imported resources. */
  deleteAppInputSource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("DeleteAppInputSource", body, options);
  }

  /** Deletes an Application Component from the application. */
  deleteAppVersionAppComponent(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("DeleteAppVersionAppComponent", body, options);
  }

  /** Deletes a resource from the application. */
  deleteAppVersionResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("DeleteAppVersionResource", body, options);
  }

  /** Deletes a recommendation template. */
  deleteRecommendationTemplate(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("DeleteRecommendationTemplate", body, options);
  }

  /** Deletes a resiliency policy. */
  deleteResiliencyPolicy(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("DeleteResiliencyPolicy", body, options);
  }

  /** Describes a Resilience Hub application. */
  describeApp(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("DescribeApp", body, options);
  }

  /** Describes an assessment for an application. */
  describeAppAssessment(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("DescribeAppAssessment", body, options);
  }

  /** Describes the application version. */
  describeAppVersion(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("DescribeAppVersion", body, options);
  }

  /** Describes an Application Component in the application. */
  describeAppVersionAppComponent(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post<JsonObject>("DescribeAppVersionAppComponent", body, options);
  }

  /** Describes a resource of the application. */
  describeAppVersionResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("DescribeAppVersionResource", body, options);
  }

  /** Returns the resolution status for an application version. */
  describeAppVersionResourcesResolutionStatus(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post<JsonObject>("DescribeAppVersionResourcesResolutionStatus", body, options);
  }

  /** Describes the application template of a version. */
  describeAppVersionTemplate(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("DescribeAppVersionTemplate", body, options);
  }

  /** Describes the status of importing resources to an application version. */
  describeDraftAppVersionResourcesImportStatus(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post<JsonObject>("DescribeDraftAppVersionResourcesImportStatus", body, options);
  }

  /** Describes the specified resiliency policy. */
  describeResiliencyPolicy(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("DescribeResiliencyPolicy", body, options);
  }

  /** Imports resources to the application draft version from input sources. */
  importResourcesToDraftAppVersion(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post<JsonObject>("ImportResourcesToDraftAppVersion", body, options);
  }

  /** Lists the alarm recommendations for an application. */
  listAlarmRecommendations(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("ListAlarmRecommendations", body, options);
  }

  /** Lists compliance drifts detected while running an assessment. */
  listAppAssessmentComplianceDrifts(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post<JsonObject>("ListAppAssessmentComplianceDrifts", body, options);
  }

  /** Lists the assessments for an application. */
  listAppAssessments(
    query: Record<string, unknown> = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.get<JsonObject>("ListAppAssessments", "/list-app-assessments", query, options);
  }

  /** Lists the compliances for an Application Component. */
  listAppComponentCompliances(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("ListAppComponentCompliances", body, options);
  }

  /** Lists the recommendations for an Application Component. */
  listAppComponentRecommendations(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post<JsonObject>("ListAppComponentRecommendations", body, options);
  }

  /** Lists all the input sources of the application. */
  listAppInputSources(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("ListAppInputSources", body, options);
  }

  /** Lists all the Application Components in the application. */
  listAppVersionAppComponents(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("ListAppVersionAppComponents", body, options);
  }

  /** Lists how resources in an application version are mapped/sourced. */
  listAppVersionResourceMappings(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("ListAppVersionResourceMappings", body, options);
  }

  /** Lists all the resources in an application version. */
  listAppVersionResources(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("ListAppVersionResources", body, options);
  }

  /** Lists the different versions of the application. */
  listAppVersions(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("ListAppVersions", body, options);
  }

  /** Lists your Resilience Hub applications. */
  listApps(query: Record<string, unknown> = {}, options?: RequestOptions): Promise<JsonObject> {
    return this.get<JsonObject>("ListApps", "/list-apps", query, options);
  }

  /** Lists the recommendation templates for the applications. */
  listRecommendationTemplates(
    query: Record<string, unknown> = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.get<JsonObject>(
      "ListRecommendationTemplates",
      "/list-recommendation-templates#assessmentArn",
      query,
      options
    );
  }

  /** Lists the resiliency policies for the applications. */
  listResiliencyPolicies(
    query: Record<string, unknown> = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.get<JsonObject>("ListResiliencyPolicies", "/list-resiliency-policies", query, options);
  }

  /** Lists the standard operating procedure recommendations. */
  listSopRecommendations(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("ListSopRecommendations", body, options);
  }

  /** Lists the suggested resiliency policies for the applications. */
  listSuggestedResiliencyPolicies(
    query: Record<string, unknown> = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.get<JsonObject>(
      "ListSuggestedResiliencyPolicies",
      "/list-suggested-resiliency-policies",
      query,
      options
    );
  }

  /** Lists the tags for a resource in your applications. */
  listTagsForResource(resourceArn: string, options?: RequestOptions): Promise<JsonObject> {
    const path = `/tags/${encodeURIComponent(resourceArn)}`;
    return this.get<JsonObject>("ListTagsForResource", path, {}, options);
  }

  /** Applies one or more tags to a resource. */
  tagResource(
    resourceArn: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = `/tags/${encodeURIComponent(resourceArn)}`;
    return this.request<JsonObject>("POST", "TagResource", path, body, options);
  }

  /** Lists the test recommendations for the application. */
  listTestRecommendations(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("ListTestRecommendations", body, options);
  }

  /** Lists the resources that are not currently supported in Resilience Hub. */
  listUnsupportedAppVersionResources(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post<JsonObject>("ListUnsupportedAppVersionResources", body, options);
  }

  /** Publishes a new version of the application. */
  publishAppVersion(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("PublishAppVersion", body, options);
  }

  /** Adds or updates the app template for a draft version. */
  putDraftAppVersionTemplate(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("PutDraftAppVersionTemplate", body, options);
  }

  /** Removes resource mappings from a draft application version. */
  removeDraftAppVersionResourceMappings(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.post<JsonObject>("RemoveDraftAppVersionResourceMappings", body, options);
  }

  /** Resolves the resources for an application version. */
  resolveAppVersionResources(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("ResolveAppVersionResources", body, options);
  }

  /** Creates a new application assessment. */
  startAppAssessment(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("StartAppAssessment", body, options);
  }

  /** Removes one or more tags from a resource. */
  untagResource(
    resourceArn: string,
    tagKeys: readonly string[],
    options?: RequestOptions
  ): Promise<JsonObject> {
    const path = appendQuery(`/tags/${encodeURIComponent(resourceArn)}#tagKeys`, { tagKeys });
    return this.request<JsonObject>("DELETE", "UntagResource", path, undefined, options);
  }

  /** Updates an application. */
  updateApp(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("UpdateApp", body, options);
  }

  /** Updates the application version. */
  updateAppVersion(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("UpdateAppVersion", body, options);
  }

  /** Updates an existing Application Component. */
  updateAppVersionAppComponent(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("UpdateAppVersionAppComponent", body, options);
  }

  /** Updates the resource details in the application. */
  updateAppVersionResource(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("UpdateAppVersionResource", body, options);
  }

  /** Updates a resiliency policy. */
  updateResiliencyPolicy(body: JsonObject, options?: RequestOptions): Promise<JsonObject> {
    return this.post<JsonObject>("UpdateResiliencyPolicy", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ResilienceHubClientConfig = {}): ResilienceHubClient {
  return new ResilienceHubClient(config);
}
