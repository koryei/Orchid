/**
 * Zero-dependency TypeScript SDK for the Google Cloud Functions API (v1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Cloud Functions OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/operations", operationId: "cloudfunctions.operations.list" },
  {
    method: "POST",
    path: "/v1/{location}/functions",
    operationId: "cloudfunctions.projects.locations.functions.create",
  },
  {
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "cloudfunctions.projects.locations.functions.delete",
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "cloudfunctions.projects.locations.functions.get",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "cloudfunctions.projects.locations.functions.patch",
  },
  {
    method: "GET",
    path: "/v1/{name}/locations",
    operationId: "cloudfunctions.projects.locations.list",
  },
  {
    method: "POST",
    path: "/v1/{name}:call",
    operationId: "cloudfunctions.projects.locations.functions.call",
  },
  {
    method: "POST",
    path: "/v1/{name}:generateDownloadUrl",
    operationId: "cloudfunctions.projects.locations.functions.generateDownloadUrl",
  },
  {
    method: "GET",
    path: "/v1/{parent}/functions",
    operationId: "cloudfunctions.projects.locations.functions.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/functions:generateUploadUrl",
    operationId: "cloudfunctions.projects.locations.functions.generateUploadUrl",
  },
  {
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "cloudfunctions.projects.locations.functions.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "cloudfunctions.projects.locations.functions.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "cloudfunctions.projects.locations.functions.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object, as used by Google API metadata fields. */
export type JsonObject = Record<string, unknown>;

/** A Google Cloud location. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: JsonObject;
}

/** The `Status` error model used by long-running operations. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A long-running operation returned by mutating calls. */
export interface Operation {
  readonly name?: string;
  readonly metadata?: JsonObject;
  readonly done?: boolean;
  readonly error?: Status;
  readonly response?: JsonObject;
}

/** Describes an HTTPS trigger of a function. */
export interface HttpsTrigger {
  readonly url?: string;
  readonly securityLevel?: "SECURITY_LEVEL_UNSPECIFIED" | "SECURE_ALWAYS" | "SECURE_OPTIONAL";
}

/** Describes the retry policy of a function. */
export interface Retry {
  readonly [key: string]: unknown;
}

/** Describes the policy applied on failed executions. */
export interface FailurePolicy {
  readonly retry?: Retry;
}

/** Describes an event trigger of a function. */
export interface EventTrigger {
  readonly eventType?: string;
  readonly resource?: string;
  readonly service?: string;
  readonly failurePolicy?: FailurePolicy;
}

/** Secret-backed environment variable configuration. */
export interface SecretEnvVar {
  readonly key?: string;
  readonly projectId?: string;
  readonly secret?: string;
  readonly version?: string;
}

/** One version of a mounted secret. */
export interface SecretVersion {
  readonly path?: string;
  readonly version?: string;
}

/** Secret volume configuration. */
export interface SecretVolume {
  readonly mountPath?: string;
  readonly projectId?: string;
  readonly secret?: string;
  readonly versions?: readonly SecretVersion[];
}

/** A Cloud Function resource. */
export interface CloudFunction {
  readonly name?: string;
  readonly description?: string;
  readonly status?: string;
  readonly runtime?: string;
  readonly entryPoint?: string;
  readonly availableMemoryMb?: number;
  readonly maxInstances?: number;
  readonly minInstances?: number;
  readonly timeout?: string;
  readonly serviceAccountEmail?: string;
  readonly buildId?: string;
  readonly buildName?: string;
  readonly buildServiceAccount?: string;
  readonly buildWorkerPool?: string;
  readonly sourceArchiveUrl?: string;
  readonly sourceUploadUrl?: string;
  readonly sourceToken?: string;
  readonly dockerRegistry?: "DOCKER_REGISTRY_UNSPECIFIED" | "CONTAINER_REGISTRY" | "ARTIFACT_REGISTRY";
  readonly dockerRepository?: string;
  readonly ingressSettings?: string;
  readonly kmsKeyName?: string;
  readonly network?: string;
  readonly vpcConnector?: string;
  readonly vpcConnectorEgressSettings?: string;
  readonly environmentVariables?: Record<string, string>;
  readonly buildEnvironmentVariables?: Record<string, string>;
  readonly labels?: Record<string, string>;
  readonly secretEnvironmentVariables?: readonly SecretEnvVar[];
  readonly secretVolumes?: readonly SecretVolume[];
  readonly httpsTrigger?: HttpsTrigger;
  readonly eventTrigger?: EventTrigger;
  readonly updateTime?: string;
  readonly versionId?: string;
  readonly [key: string]: unknown;
}

/** An Identity and Access Management binding. */
export interface Binding {
  readonly role?: string;
  readonly members?: readonly string[];
  readonly condition?: Expr;
}

/** A Common Expression Language expression. */
export interface Expr {
  readonly expression?: string;
  readonly title?: string;
  readonly description?: string;
  readonly location?: string;
}

/** Audit logging configuration attached to a policy. */
export interface AuditLogConfig {
  readonly logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
  readonly exemptedMembers?: readonly string[];
}

/** Audit configuration for a service. */
export interface AuditConfig {
  readonly service?: string;
  readonly auditLogConfigs?: readonly AuditLogConfig[];
}

/** An IAM policy. */
export interface Policy {
  readonly version?: number;
  readonly bindings?: readonly Binding[];
  readonly auditConfigs?: readonly AuditConfig[];
  readonly etag?: string;
}

/** Request body of `setIamPolicy`. */
export interface SetIamPolicyRequest {
  readonly policy?: Policy;
  readonly updateMask?: string;
}

/** Request body of `testIamPermissions`. */
export interface TestIamPermissionsRequest {
  readonly permissions?: readonly string[];
}

/** Response body of `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** Request body of `call`. */
export interface CallFunctionRequest {
  readonly data?: string;
}

/** Response body of `call`. */
export interface CallFunctionResponse {
  readonly executionId?: string;
  readonly result?: string;
  readonly error?: string;
}

/** Request body of `generateDownloadUrl`. */
export interface GenerateDownloadUrlRequest {
  readonly versionId?: string;
}

/** Response body of `generateDownloadUrl`. */
export interface GenerateDownloadUrlResponse {
  readonly downloadUrl?: string;
}

/** Request body of `generateUploadUrl`. */
export interface GenerateUploadUrlRequest {
  readonly kmsKeyName?: string;
}

/** Response body of `generateUploadUrl`. */
export interface GenerateUploadUrlResponse {
  readonly uploadUrl?: string;
}

/** Response body of `operations.list`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** Response body of `locations.list`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** Response body of `functions.list`. */
export interface ListFunctionsResponse {
  readonly functions?: readonly CloudFunction[];
  readonly unreachable?: readonly string[];
  readonly nextPageToken?: string;
}

/** Query parameters shared by every operation of the API. */
export interface CommonParams {
  /** V1 error format ("1" or "2"). Serialized as `$.xgafv`. */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: "json" | "media" | "proto";
  /** JSON-P callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Return the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Opaque quota identifier. */
  quotaUser?: string;
  /** Upload protocol ("raw", "multipart"). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
}

/** Parameters of `operations.list`. */
export interface ListOperationsParams extends CommonParams {
  /** The standard list filter. */
  filter?: string;
  /** The name of the operation's parent resource. */
  name?: string;
  /** The standard list page size. */
  pageSize?: number;
  /** The standard list page token. */
  pageToken?: string;
}

/** Parameters of `functions.create`. */
export type CreateFunctionParams = CommonParams;

/** Parameters of `functions.delete`. */
export type DeleteFunctionParams = CommonParams;

/** Parameters of `functions.get`. */
export interface GetFunctionParams extends CommonParams {
  /** Optional historical configuration version of the function. */
  versionId?: string;
}

/** Parameters of `functions.patch`. */
export interface PatchFunctionParams extends CommonParams {
  /** The list of fields of `CloudFunction` that have to be updated. */
  updateMask?: string;
}

/** Parameters of `locations.list`. */
export interface ListLocationsParams extends CommonParams {
  /** A filter narrowing the results to a preferred subset. */
  filter?: string;
  /** The maximum number of results to return. */
  pageSize?: number;
  /** A page token from a previous response. */
  pageToken?: string;
}

/** Parameters of `functions.call`. */
export type CallFunctionParams = CommonParams;

/** Parameters of `functions.generateDownloadUrl`. */
export type GenerateDownloadUrlParams = CommonParams;

/** Parameters of `functions.list`. */
export interface ListFunctionsParams extends CommonParams {
  /** Maximum number of functions to return per call. */
  pageSize?: number;
  /** Continuation token from a previous `ListFunctionsResponse`. */
  pageToken?: string;
}

/** Parameters of `functions.generateUploadUrl`. */
export type GenerateUploadUrlParams = CommonParams;

/** Parameters of `functions.getIamPolicy`. */
export interface GetIamPolicyParams extends CommonParams {
  /** The maximum policy version used to format the policy. Serialized as `options.requestedPolicyVersion`. */
  requestedPolicyVersion?: number;
}

/** Parameters of `functions.setIamPolicy`. */
export type SetIamPolicyParams = CommonParams;

/** Parameters of `functions.testIamPermissions`. */
export type TestIamPermissionsParams = CommonParams;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx and network failures (default 2). */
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

const DEFAULT_BASE_URL = "https://cloudfunctions.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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

function commonQuery(params: CommonParams): Record<string, QueryValue> {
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
 * Typed client for the Google Cloud Functions API (v1).
 *
 * @example
 * const client = new OrchidClient();
 * const locations = await client.listLocations("projects/my-project");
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
    this.fetchFn = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  }

  /**
   * Build a same-origin URL for a known endpoint path, substituting `{param}`
   * placeholders and appending defined query parameters.
   */
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const filled = path.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
      const value = pathParams[rawKey];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${rawKey}`);
      }
      return encodePathValue(value);
    });
    if (filled.includes("{") || filled.includes("}")) {
      throw new Error("Unresolved path parameter");
    }
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1/operations` — list long-running operations. */
  async listOperations(
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/v1/operations",
      {},
      {
        ...commonQuery(params),
        filter: params.filter,
        name: params.name,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{location}/functions` — create a function. */
  async createFunction(
    location: string,
    body: CloudFunction = {},
    params: CreateFunctionParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{location}/functions",
      { location },
      commonQuery(params),
      body,
      options
    );
  }

  /** `DELETE /v1/{name}` — delete a function. */
  async deleteFunction(
    name: string,
    params: DeleteFunctionParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/{name}", { name }, commonQuery(params), undefined, options);
  }

  /** `GET /v1/{name}` — get a function. */
  async getFunction(
    name: string,
    params: GetFunctionParams = {},
    options: RequestOptions = {}
  ): Promise<CloudFunction> {
    return this.request<CloudFunction>(
      "GET",
      "/v1/{name}",
      { name },
      { ...commonQuery(params), versionId: params.versionId },
      undefined,
      options
    );
  }

  /** `PATCH /v1/{name}` — update a function. */
  async patchFunction(
    name: string,
    body: CloudFunction = {},
    params: PatchFunctionParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "PATCH",
      "/v1/{name}",
      { name },
      { ...commonQuery(params), updateMask: params.updateMask },
      body,
      options
    );
  }

  /** `GET /v1/{name}/locations` — list supported locations. */
  async listLocations(
    name: string,
    params: ListLocationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      "/v1/{name}/locations",
      { name },
      { ...commonQuery(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:call` — synchronously invoke a deployed function. */
  async callFunction(
    name: string,
    body: CallFunctionRequest = {},
    params: CallFunctionParams = {},
    options: RequestOptions = {}
  ): Promise<CallFunctionResponse> {
    return this.request<CallFunctionResponse>(
      "POST",
      "/v1/{name}:call",
      { name },
      commonQuery(params),
      body,
      options
    );
  }

  /** `POST /v1/{name}:generateDownloadUrl` — signed URL for source download. */
  async generateDownloadUrl(
    name: string,
    body: GenerateDownloadUrlRequest = {},
    params: GenerateDownloadUrlParams = {},
    options: RequestOptions = {}
  ): Promise<GenerateDownloadUrlResponse> {
    return this.request<GenerateDownloadUrlResponse>(
      "POST",
      "/v1/{name}:generateDownloadUrl",
      { name },
      commonQuery(params),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/functions` — list functions of a project and location. */
  async listFunctions(
    parent: string,
    params: ListFunctionsParams = {},
    options: RequestOptions = {}
  ): Promise<ListFunctionsResponse> {
    return this.request<ListFunctionsResponse>(
      "GET",
      "/v1/{parent}/functions",
      { parent },
      { ...commonQuery(params), pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/functions:generateUploadUrl` — signed URL for source upload. */
  async generateUploadUrl(
    parent: string,
    body: GenerateUploadUrlRequest = {},
    params: GenerateUploadUrlParams = {},
    options: RequestOptions = {}
  ): Promise<GenerateUploadUrlResponse> {
    return this.request<GenerateUploadUrlResponse>(
      "POST",
      "/v1/{parent}/functions:generateUploadUrl",
      { parent },
      commonQuery(params),
      body,
      options
    );
  }

  /** `GET /v1/{resource}:getIamPolicy` — read the IAM policy of a function. */
  async getIamPolicy(
    resource: string,
    params: GetIamPolicyParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "GET",
      "/v1/{resource}:getIamPolicy",
      { resource },
      { ...commonQuery(params), "options.requestedPolicyVersion": params.requestedPolicyVersion },
      undefined,
      options
    );
  }

  /** `POST /v1/{resource}:setIamPolicy` — replace the IAM policy of a function. */
  async setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest = {},
    params: SetIamPolicyParams = {},
    options: RequestOptions = {}
  ): Promise<Policy> {
    return this.request<Policy>(
      "POST",
      "/v1/{resource}:setIamPolicy",
      { resource },
      commonQuery(params),
      body,
      options
    );
  }

  /** `POST /v1/{resource}:testIamPermissions` — test IAM permissions of a function. */
  async testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest = {},
    params: TestIamPermissionsParams = {},
    options: RequestOptions = {}
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>(
      "POST",
      "/v1/{resource}:testIamPermissions",
      { resource },
      commonQuery(params),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted) {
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
