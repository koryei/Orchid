/**
 * Zero-dependency TypeScript SDK for the Amazon Web Services AmplifyBackend API
 * (version 2020-08-11).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Free-form JSON object used for AmplifyBackend request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call overrides accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Pagination query parameters accepted by ListBackendJobs. */
export interface PaginationQuery {
  MaxResults?: string;
  NextToken?: string;
}

/** Configuration for {@link AmplifyBackendClient}. */
export interface AmplifyBackendClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AmplifyBackendApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AmplifyBackendApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default region used when none is supplied. */
export const DEFAULT_REGION = "us-east-1";

/** Default service endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://amplifybackend.${DEFAULT_REGION}.amazonaws.com`;

/** Auth mode of a data model. */
export type AuthMode = "API_KEY" | "AWS_IAM" | "AMAZON_COGNITO_USER_POOLS" | "OPENID_CONNECT";

/** Conflict resolution strategy of a data model. */
export type ResolutionStrategy = "OPTIMISTIC_CONCURRENCY" | "LAMBDA" | "AUTOMERGE" | "NONE";

/** Auth types configured for a data model. */
export interface BackendAPIAuthType extends JsonObject {
  Mode?: AuthMode;
  Settings?: JsonObject;
}

/** Resource config of a data model, as configured in the Amplify project. */
export interface BackendAPIResourceConfig extends JsonObject {
  AdditionalAuthTypes?: BackendAPIAuthType[];
  ApiName?: string;
  ConflictResolution?: JsonObject;
  DefaultAuthType?: BackendAPIAuthType;
  Service?: string;
  TransformSchema?: string;
}

/** Request body for CloneBackend. */
export interface CloneBackendRequest extends JsonObject {
  targetEnvironmentName: string;
}

/** Request body for CreateBackend. */
export interface CreateBackendRequest extends JsonObject {
  appId: string;
  appName: string;
  backendEnvironmentName: string;
  resourceConfig?: JsonObject;
  resourceName?: string;
}

/** Request body for CreateBackendAPI. */
export interface CreateBackendAPIRequest extends JsonObject {
  backendEnvironmentName: string;
  resourceConfig: BackendAPIResourceConfig;
  resourceName: string;
}

/** Request body for CreateBackendAuth. */
export interface CreateBackendAuthRequest extends JsonObject {
  backendEnvironmentName: string;
  resourceConfig: JsonObject;
  resourceName: string;
}

/** Request body for CreateBackendConfig. */
export interface CreateBackendConfigRequest extends JsonObject {
  backendManagerAppId?: string;
}

/** Request body for CreateBackendStorage. */
export interface CreateBackendStorageRequest extends JsonObject {
  backendEnvironmentName: string;
  resourceConfig: JsonObject;
  resourceName: string;
}

/** Request body for DeleteBackendAPI. */
export interface DeleteBackendAPIRequest extends JsonObject {
  resourceConfig?: BackendAPIResourceConfig;
  resourceName: string;
}

/** Request body for DeleteBackendAuth. */
export interface DeleteBackendAuthRequest extends JsonObject {
  resourceName: string;
}

/** Request body for DeleteBackendStorage. */
export interface DeleteBackendStorageRequest extends JsonObject {
  resourceName: string;
  serviceName: "S3";
}

/** Request body for GenerateBackendAPIModels and GetBackendAPIModels. */
export interface ResourceNameRequest extends JsonObject {
  resourceName: string;
}

/** Request body for GetBackend. */
export interface GetBackendRequest extends JsonObject {
  backendEnvironmentName?: string;
}

/** Request body for GetBackendAPI and UpdateBackendAPI. */
export interface BackendAPIResourceRequest extends JsonObject {
  resourceConfig?: BackendAPIResourceConfig;
  resourceName: string;
}

/** Request body for GetBackendStorage. */
export interface GetBackendStorageRequest extends JsonObject {
  resourceName: string;
}

/** Request body for ImportBackendAuth. */
export interface ImportBackendAuthRequest extends JsonObject {
  identityPoolId?: string;
  nativeClientId: string;
  userPoolId: string;
  webClientId: string;
}

/** Request body for ImportBackendStorage. */
export interface ImportBackendStorageRequest extends JsonObject {
  bucketName?: string;
  serviceName: "S3";
}

/** Request body for ListBackendJobs. */
export interface ListBackendJobsRequest extends JsonObject {
  jobId?: string;
  maxResults?: number;
  nextToken?: string;
  operation?: string;
  status?: string;
}

/** Request body for ListS3Buckets. */
export interface ListS3BucketsRequest extends JsonObject {
  nextToken?: string;
}

/** Request body for RemoveAllBackends. */
export interface RemoveAllBackendsRequest extends JsonObject {
  cleanAmplifyApp?: boolean;
}

/** Request body for UpdateBackendAuth. */
export interface UpdateBackendAuthRequest extends JsonObject {
  resourceConfig: JsonObject;
  resourceName: string;
}

/** Request body for UpdateBackendConfig. */
export interface UpdateBackendConfigRequest extends JsonObject {
  loginAuthConfig?: JsonObject;
}

/** Request body for UpdateBackendJob. */
export interface UpdateBackendJobRequest extends JsonObject {
  operation?: string;
  status?: string;
}

/** Request body for UpdateBackendStorage. */
export interface UpdateBackendStorageRequest extends JsonObject {
  resourceConfig: JsonObject;
  resourceName: string;
}

/** Standard asynchronous-operation response returned by most operations. */
export interface BackendOperationResponse extends JsonObject {
  AppId?: string;
  BackendEnvironmentName?: string;
  Error?: string;
  JobId?: string;
  Operation?: string;
  Status?: string;
}

/** Response of CreateToken and GetToken. */
export interface TokenResponse extends JsonObject {
  AppId?: string;
  ChallengeCode?: string;
  SessionId?: string;
  Ttl?: string;
}

/** Response of DeleteToken. */
export interface DeleteTokenResponse extends JsonObject {
  IsSuccess?: boolean;
}

/** Response of GetBackend. */
export interface BackendDetailsResponse extends JsonObject {
  AmplifyFeatureFlags?: string;
  AmplifyMetaConfig?: string;
  AppId?: string;
  AppName?: string;
  BackendEnvironmentList?: string[];
  BackendEnvironmentName?: string;
  Error?: string;
}

/** Metadata of an S3 bucket. */
export interface S3BucketInfo extends JsonObject {
  CreationDate?: string;
  Name?: string;
}

/** Response of ListS3Buckets. */
export interface ListS3BucketsResponse extends JsonObject {
  Buckets?: S3BucketInfo[];
  NextToken?: string;
}

/** One asynchronous backend job. */
export interface BackendJob extends JsonObject {
  AppId?: string;
  BackendEnvironmentName?: string;
  CreateTime?: string;
  Error?: string;
  JobId?: string;
  Operation?: string;
  Status?: string;
  UpdateTime?: string;
}

/** Response of ListBackendJobs. */
export interface ListBackendJobsResponse extends JsonObject {
  Jobs?: BackendJob[];
  NextToken?: string;
}

/** Response of RemoveBackendConfig. */
export interface RemoveBackendConfigResponse extends JsonObject {
  Error?: string;
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

function retryDelayMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? 0 : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AmplifyBackend REST API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in a
 * single private helper so each endpoint method remains a one-liner.
 */
export class AmplifyBackendClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AmplifyBackendClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://amplifybackend.${region}.amazonaws.com`).replace(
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
    this.signal = config.signal;
  }

  /** Fills `{name}` placeholders in a path template from `params`. */
  static fillPath(pathTemplate: string, params: Record<string, string>): string {
    return pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, unknown>
  ): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = AmplifyBackendClient.fillPath(pathTemplate, pathParams);
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value === undefined || value === null) continue;
        if (Array.isArray(value)) {
          for (const item of value) {
            url.searchParams.append(key, String(item));
          }
        } else {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    options: {
      pathParams?: Record<string, string>;
      query?: Record<string, unknown>;
      body?: unknown;
      headers?: Record<string, string>;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, options.pathParams, options.query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          if (/[\r\n]/.test(value)) {
            throw new Error("Invalid CRLF sequence in header value");
          }
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelayMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new AmplifyBackendApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AmplifyBackendApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(retryDelayMs(attempt, 50, null));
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

  cloneBackend(
    appId: string,
    backendEnvironmentName: string,
    body: CloneBackendRequest,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/environments/{backendEnvironmentName}/clone", {
      pathParams: { appId, backendEnvironmentName },
      body,
      ...options,
    });
  }

  createBackend(
    body: CreateBackendRequest,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend", { body, ...options });
  }

  createBackendAPI(
    appId: string,
    body: CreateBackendAPIRequest,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/api", { pathParams: { appId }, body, ...options });
  }

  createBackendAuth(
    appId: string,
    body: CreateBackendAuthRequest,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/auth", { pathParams: { appId }, body, ...options });
  }

  createBackendConfig(
    appId: string,
    body: CreateBackendConfigRequest = {},
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/config", {
      pathParams: { appId },
      body,
      ...options,
    });
  }

  createBackendStorage(
    appId: string,
    body: CreateBackendStorageRequest,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/storage", {
      pathParams: { appId },
      body,
      ...options,
    });
  }

  createToken(appId: string, options?: RequestOptions): Promise<TokenResponse> {
    return this.request("POST", "/backend/{appId}/challenge", { pathParams: { appId }, ...options });
  }

  deleteBackend(
    appId: string,
    backendEnvironmentName: string,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/environments/{backendEnvironmentName}/remove", {
      pathParams: { appId, backendEnvironmentName },
      ...options,
    });
  }

  deleteBackendAPI(
    appId: string,
    backendEnvironmentName: string,
    body: DeleteBackendAPIRequest,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/api/{backendEnvironmentName}/remove", {
      pathParams: { appId, backendEnvironmentName },
      body,
      ...options,
    });
  }

  deleteBackendAuth(
    appId: string,
    backendEnvironmentName: string,
    body: DeleteBackendAuthRequest,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/auth/{backendEnvironmentName}/remove", {
      pathParams: { appId, backendEnvironmentName },
      body,
      ...options,
    });
  }

  deleteBackendStorage(
    appId: string,
    backendEnvironmentName: string,
    body: DeleteBackendStorageRequest,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/storage/{backendEnvironmentName}/remove", {
      pathParams: { appId, backendEnvironmentName },
      body,
      ...options,
    });
  }

  deleteToken(appId: string, sessionId: string, options?: RequestOptions): Promise<DeleteTokenResponse> {
    return this.request("POST", "/backend/{appId}/challenge/{sessionId}/remove", {
      pathParams: { appId, sessionId },
      ...options,
    });
  }

  generateBackendAPIModels(
    appId: string,
    backendEnvironmentName: string,
    body: ResourceNameRequest,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/api/{backendEnvironmentName}/generateModels", {
      pathParams: { appId, backendEnvironmentName },
      body,
      ...options,
    });
  }

  getBackend(
    appId: string,
    body: GetBackendRequest = {},
    options?: RequestOptions
  ): Promise<BackendDetailsResponse> {
    return this.request("POST", "/backend/{appId}/details", {
      pathParams: { appId },
      body,
      ...options,
    });
  }

  getBackendAPI(
    appId: string,
    backendEnvironmentName: string,
    body: BackendAPIResourceRequest,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/api/{backendEnvironmentName}/details", {
      pathParams: { appId, backendEnvironmentName },
      body,
      ...options,
    });
  }

  getBackendAPIModels(
    appId: string,
    backendEnvironmentName: string,
    body: ResourceNameRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "/backend/{appId}/api/{backendEnvironmentName}/getModels", {
      pathParams: { appId, backendEnvironmentName },
      body,
      ...options,
    });
  }

  getBackendAuth(
    appId: string,
    backendEnvironmentName: string,
    body: ResourceNameRequest,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/auth/{backendEnvironmentName}/details", {
      pathParams: { appId, backendEnvironmentName },
      body,
      ...options,
    });
  }

  getBackendJob(
    appId: string,
    backendEnvironmentName: string,
    jobId: string,
    options?: RequestOptions
  ): Promise<BackendJob> {
    return this.request("GET", "/backend/{appId}/job/{backendEnvironmentName}/{jobId}", {
      pathParams: { appId, backendEnvironmentName, jobId },
      ...options,
    });
  }

  updateBackendJob(
    appId: string,
    backendEnvironmentName: string,
    jobId: string,
    body: UpdateBackendJobRequest = {},
    options?: RequestOptions
  ): Promise<BackendJob> {
    return this.request("POST", "/backend/{appId}/job/{backendEnvironmentName}/{jobId}", {
      pathParams: { appId, backendEnvironmentName, jobId },
      body,
      ...options,
    });
  }

  getBackendStorage(
    appId: string,
    backendEnvironmentName: string,
    body: GetBackendStorageRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "/backend/{appId}/storage/{backendEnvironmentName}/details", {
      pathParams: { appId, backendEnvironmentName },
      body,
      ...options,
    });
  }

  getToken(appId: string, sessionId: string, options?: RequestOptions): Promise<TokenResponse> {
    return this.request("GET", "/backend/{appId}/challenge/{sessionId}", {
      pathParams: { appId, sessionId },
      ...options,
    });
  }

  importBackendAuth(
    appId: string,
    backendEnvironmentName: string,
    body: ImportBackendAuthRequest,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/auth/{backendEnvironmentName}/import", {
      pathParams: { appId, backendEnvironmentName },
      body,
      ...options,
    });
  }

  importBackendStorage(
    appId: string,
    backendEnvironmentName: string,
    body: ImportBackendStorageRequest,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/storage/{backendEnvironmentName}/import", {
      pathParams: { appId, backendEnvironmentName },
      body,
      ...options,
    });
  }

  listBackendJobs(
    appId: string,
    backendEnvironmentName: string,
    body: ListBackendJobsRequest = {},
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<ListBackendJobsResponse> {
    return this.request("POST", "/backend/{appId}/job/{backendEnvironmentName}", {
      pathParams: { appId, backendEnvironmentName },
      query: { MaxResults: query.MaxResults, NextToken: query.NextToken },
      body,
      ...options,
    });
  }

  listS3Buckets(
    body: ListS3BucketsRequest = {},
    options?: RequestOptions
  ): Promise<ListS3BucketsResponse> {
    return this.request("POST", "/s3Buckets", { body, ...options });
  }

  removeAllBackends(
    appId: string,
    body: RemoveAllBackendsRequest = {},
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/remove", {
      pathParams: { appId },
      body,
      ...options,
    });
  }

  removeBackendConfig(appId: string, options?: RequestOptions): Promise<RemoveBackendConfigResponse> {
    return this.request("POST", "/backend/{appId}/config/remove", {
      pathParams: { appId },
      ...options,
    });
  }

  updateBackendAPI(
    appId: string,
    backendEnvironmentName: string,
    body: BackendAPIResourceRequest,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/api/{backendEnvironmentName}", {
      pathParams: { appId, backendEnvironmentName },
      body,
      ...options,
    });
  }

  updateBackendAuth(
    appId: string,
    backendEnvironmentName: string,
    body: UpdateBackendAuthRequest,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/auth/{backendEnvironmentName}", {
      pathParams: { appId, backendEnvironmentName },
      body,
      ...options,
    });
  }

  updateBackendConfig(
    appId: string,
    body: UpdateBackendConfigRequest = {},
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/config/update", {
      pathParams: { appId },
      body,
      ...options,
    });
  }

  updateBackendStorage(
    appId: string,
    backendEnvironmentName: string,
    body: UpdateBackendStorageRequest,
    options?: RequestOptions
  ): Promise<BackendOperationResponse> {
    return this.request("POST", "/backend/{appId}/storage/{backendEnvironmentName}", {
      pathParams: { appId, backendEnvironmentName },
      body,
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AmplifyBackendClientConfig = {}): AmplifyBackendClient {
  return new AmplifyBackendClient(config);
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/backend/{appId}/environments/{backendEnvironmentName}/clone",
    operationId: "CloneBackend",
  },
  { method: "POST", path: "/backend", operationId: "CreateBackend" },
  { method: "POST", path: "/backend/{appId}/api", operationId: "CreateBackendAPI" },
  { method: "POST", path: "/backend/{appId}/auth", operationId: "CreateBackendAuth" },
  { method: "POST", path: "/backend/{appId}/config", operationId: "CreateBackendConfig" },
  { method: "POST", path: "/backend/{appId}/storage", operationId: "CreateBackendStorage" },
  { method: "POST", path: "/backend/{appId}/challenge", operationId: "CreateToken" },
  {
    method: "POST",
    path: "/backend/{appId}/environments/{backendEnvironmentName}/remove",
    operationId: "DeleteBackend",
  },
  { method: "POST", path: "/backend/{appId}/api/{backendEnvironmentName}/remove", operationId: "DeleteBackendAPI" },
  { method: "POST", path: "/backend/{appId}/auth/{backendEnvironmentName}/remove", operationId: "DeleteBackendAuth" },
  {
    method: "POST",
    path: "/backend/{appId}/storage/{backendEnvironmentName}/remove",
    operationId: "DeleteBackendStorage",
  },
  { method: "POST", path: "/backend/{appId}/challenge/{sessionId}/remove", operationId: "DeleteToken" },
  {
    method: "POST",
    path: "/backend/{appId}/api/{backendEnvironmentName}/generateModels",
    operationId: "GenerateBackendAPIModels",
  },
  { method: "POST", path: "/backend/{appId}/details", operationId: "GetBackend" },
  { method: "POST", path: "/backend/{appId}/api/{backendEnvironmentName}/details", operationId: "GetBackendAPI" },
  { method: "POST", path: "/backend/{appId}/api/{backendEnvironmentName}/getModels", operationId: "GetBackendAPIModels" },
  { method: "POST", path: "/backend/{appId}/auth/{backendEnvironmentName}/details", operationId: "GetBackendAuth" },
  { method: "GET", path: "/backend/{appId}/job/{backendEnvironmentName}/{jobId}", operationId: "GetBackendJob" },
  { method: "POST", path: "/backend/{appId}/job/{backendEnvironmentName}/{jobId}", operationId: "UpdateBackendJob" },
  {
    method: "POST",
    path: "/backend/{appId}/storage/{backendEnvironmentName}/details",
    operationId: "GetBackendStorage",
  },
  { method: "GET", path: "/backend/{appId}/challenge/{sessionId}", operationId: "GetToken" },
  { method: "POST", path: "/backend/{appId}/auth/{backendEnvironmentName}/import", operationId: "ImportBackendAuth" },
  {
    method: "POST",
    path: "/backend/{appId}/storage/{backendEnvironmentName}/import",
    operationId: "ImportBackendStorage",
  },
  { method: "POST", path: "/backend/{appId}/job/{backendEnvironmentName}", operationId: "ListBackendJobs" },
  { method: "POST", path: "/s3Buckets", operationId: "ListS3Buckets" },
  { method: "POST", path: "/backend/{appId}/remove", operationId: "RemoveAllBackends" },
  { method: "POST", path: "/backend/{appId}/config/remove", operationId: "RemoveBackendConfig" },
  { method: "POST", path: "/backend/{appId}/api/{backendEnvironmentName}", operationId: "UpdateBackendAPI" },
  { method: "POST", path: "/backend/{appId}/auth/{backendEnvironmentName}", operationId: "UpdateBackendAuth" },
  { method: "POST", path: "/backend/{appId}/config/update", operationId: "UpdateBackendConfig" },
  { method: "POST", path: "/backend/{appId}/storage/{backendEnvironmentName}", operationId: "UpdateBackendStorage" },
];
