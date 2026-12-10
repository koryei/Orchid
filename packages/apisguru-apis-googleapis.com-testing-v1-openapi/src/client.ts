/**
 * Zero-dependency TypeScript SDK for the Google Cloud Testing API
 * (`apisguru-apis-googleapis.com-testing-v1-openapi`).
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
    method: "POST",
    path: "/v1/applicationDetailService/getApkDetails",
    operationId: "testing.applicationDetailService.getApkDetails",
  },
  {
    method: "POST",
    path: "/v1/projects/{projectId}/testMatrices",
    operationId: "testing.projects.testMatrices.create",
  },
  {
    method: "GET",
    path: "/v1/projects/{projectId}/testMatrices/{testMatrixId}",
    operationId: "testing.projects.testMatrices.get",
  },
  {
    method: "POST",
    path: "/v1/projects/{projectId}/testMatrices/{testMatrixId}:cancel",
    operationId: "testing.projects.testMatrices.cancel",
  },
  {
    method: "GET",
    path: "/v1/testEnvironmentCatalog/{environmentType}",
    operationId: "testing.testEnvironmentCatalog.get",
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "testing.projects.deviceSessions.get",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "testing.projects.deviceSessions.patch",
  },
  {
    method: "POST",
    path: "/v1/{name}:cancel",
    operationId: "testing.projects.deviceSessions.cancel",
  },
  {
    method: "GET",
    path: "/v1/{parent}/deviceSessions",
    operationId: "testing.projects.deviceSessions.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/deviceSessions",
    operationId: "testing.projects.deviceSessions.create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON value exchanged with the API. */
export type JsonValue = string | number | boolean | null | JsonObject | JsonValue[];

/** JSON object exchanged with the API. */
export interface JsonObject {
  [key: string]: JsonValue;
}

/** A reference to a file stored in Google Cloud Storage. */
export interface FileReference {
  gcsPath?: string;
}

/** An Android application manifest. */
export interface ApkManifest {
  applicationLabel?: string;
  packageName?: string;
  minSdkVersion?: number;
  targetSdkVersion?: number;
  maxSdkVersion?: number;
  versionCode?: string;
  versionName?: string;
  usesPermission?: string[];
}

/** Android application details derived from the manifest and archive contents. */
export interface ApkDetail {
  apkManifest?: ApkManifest;
}

/** Response of `POST /v1/applicationDetailService/getApkDetails`. */
export interface GetApkDetailsResponse {
  apkDetail?: ApkDetail;
}

/** One historical device-session state transition. */
export interface SessionStateEvent {
  eventTime?: string;
  sessionState?: string;
  stateMessage?: string;
}

/** A device session owned by a cloud project. */
export interface DeviceSession {
  name?: string;
  displayName?: string;
  state?: string;
  createTime?: string;
  activeStartTime?: string;
  expireTime?: string;
  ttl?: string;
  inactivityTimeout?: string;
  androidDevice?: JsonObject;
  stateHistories?: JsonObject[];
}

/** Response of `GET /v1/{parent}/deviceSessions`. */
export interface ListDeviceSessionsResponse {
  deviceSessions?: DeviceSession[];
  nextPageToken?: string;
}

/** One error reported for an invalid test matrix. */
export interface MatrixErrorDetail {
  message?: string;
  reason?: string;
}

/** A test matrix: environments, specification, executions and state. */
export interface TestMatrix {
  testMatrixId?: string;
  projectId?: string;
  timestamp?: string;
  state?: string;
  outcomeSummary?: string;
  invalidMatrixDetails?: string;
  extendedInvalidMatrixDetails?: MatrixErrorDetail[];
  failFast?: boolean;
  flakyTestAttempts?: number;
  clientInfo?: JsonObject;
  environmentMatrix?: JsonObject;
  testSpecification?: JsonObject;
  resultStorage?: JsonObject;
  testExecutions?: JsonObject[];
}

/** Response of `POST /v1/projects/{projectId}/testMatrices/{testMatrixId}:cancel`. */
export interface CancelTestMatrixResponse {
  testState?: string;
}

/** Catalog of supported test environments. */
export interface TestEnvironmentCatalog {
  androidDeviceCatalog?: JsonObject;
  iosDeviceCatalog?: JsonObject;
  networkConfigurationCatalog?: JsonObject;
  softwareCatalog?: JsonObject;
  deviceIpBlockCatalog?: JsonObject;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token sent in the `Authorization` header. */
  token?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Extra query parameters merged into every request. */
  commonQuery?: Record<string, QueryValue>;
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

/** Parameters accepted by `getApkDetails`. */
export interface GetApkDetailsParams {
  /** A path to a file in Google Cloud Storage, e.g. gs://bucket/app.apk. */
  gcsPath?: string;
  /** FileReference payload describing the APK under inspection. */
  body?: FileReference;
  /** Extra query parameters (fields, alt, quotaUser, ...). */
  query?: Record<string, QueryValue>;
}

/** Parameters accepted by `createTestMatrix`. */
export interface CreateTestMatrixParams {
  /** A string id used to detect duplicated requests. */
  requestId?: string;
  body: TestMatrix;
}

/** Parameters accepted by `getTestEnvironmentCatalog`. */
export interface GetTestEnvironmentCatalogParams {
  /** For authorization, the cloud project requesting the catalog. */
  projectId?: string;
}

/** Parameters accepted by `updateDeviceSession`. */
export interface UpdateDeviceSessionParams {
  /** Required. The list of fields to update. */
  updateMask?: string;
  /** DeviceSession resource fields to write. */
  body: JsonObject;
}

/** Parameters accepted by `cancelDeviceSession`. */
export interface CancelDeviceSessionParams {
  /** CancelDeviceSessionRequest payload. */
  body?: JsonObject;
}

/** Parameters accepted by `listDeviceSessions`. */
export interface ListDeviceSessionsParams {
  /** Optional filter, allowed field: session_state. */
  filter?: string;
  /** Optional maximum number of sessions to return. */
  pageSize?: number;
  /** Optional continuation token for paging. */
  pageToken?: string;
}

/** Parameters accepted by `createDeviceSession`. */
export interface CreateDeviceSessionParams {
  /** DeviceSession resource to create. */
  body: JsonObject;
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

const DEFAULT_BASE_URL = "https://testing.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const TEMPLATE_RE = /\{([^{}]+)\}/g;

function sanitize(value: string, what: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${what}`);
  }
  return value;
}

function fillPath(path: string, params: Record<string, string | number>): string {
  return path.replace(TEMPLATE_RE, (_match, rawName: string) => {
    const value = params[rawName];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${rawName}`);
    }
    const text = sanitize(String(value), `path parameter ${rawName}`);
    if (text.split("/").includes("..")) {
      throw new Error(`Invalid path traversal in path parameter: ${rawName}`);
    }
    return encodeURIComponent(text).replace(/%2F/gi, "/");
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function decodeBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return {};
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

function prune(query: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Google Cloud Testing API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.GOOGLE_TOKEN });
 * const matrix = await client.getTestMatrix("my-project", "matrix-1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly commonQuery: Readonly<Record<string, QueryValue>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.commonQuery = options.commonQuery ?? {};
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
    for (const [key, value] of Object.entries(prune(query ?? {}))) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `POST /v1/applicationDetailService/getApkDetails` — details of an Android APK. */
  async getApkDetails(
    params: GetApkDetailsParams = {},
    options: RequestOptions = {}
  ): Promise<GetApkDetailsResponse> {
    return this.request<GetApkDetailsResponse>(
      "POST",
      "/v1/applicationDetailService/getApkDetails",
      { "bundleLocation.gcsPath": params.gcsPath, ...params.query },
      params.body,
      options
    );
  }

  /** `POST /v1/projects/{projectId}/testMatrices` — creates and runs a test matrix. */
  async createTestMatrix(
    projectId: string,
    params: CreateTestMatrixParams,
    options: RequestOptions = {}
  ): Promise<TestMatrix> {
    return this.request<TestMatrix>(
      "POST",
      fillPath("/v1/projects/{projectId}/testMatrices", { projectId }),
      { requestId: params.requestId },
      params.body,
      options
    );
  }

  /** `GET /v1/projects/{projectId}/testMatrices/{testMatrixId}` — checks matrix status. */
  async getTestMatrix(
    projectId: string,
    testMatrixId: string,
    options: RequestOptions = {}
  ): Promise<TestMatrix> {
    return this.request<TestMatrix>(
      "GET",
      fillPath("/v1/projects/{projectId}/testMatrices/{testMatrixId}", { projectId, testMatrixId }),
      {},
      undefined,
      options
    );
  }

  /** `POST /v1/projects/{projectId}/testMatrices/{testMatrixId}:cancel` — cancels unfinished executions. */
  async cancelTestMatrix(
    projectId: string,
    testMatrixId: string,
    options: RequestOptions = {}
  ): Promise<CancelTestMatrixResponse> {
    return this.request<CancelTestMatrixResponse>(
      "POST",
      fillPath("/v1/projects/{projectId}/testMatrices/{testMatrixId}:cancel", {
        projectId,
        testMatrixId,
      }),
      {},
      undefined,
      options
    );
  }

  /** `GET /v1/testEnvironmentCatalog/{environmentType}` — catalog of supported environments. */
  async getTestEnvironmentCatalog(
    environmentType: string,
    params: GetTestEnvironmentCatalogParams = {},
    options: RequestOptions = {}
  ): Promise<TestEnvironmentCatalog> {
    return this.request<TestEnvironmentCatalog>(
      "GET",
      fillPath("/v1/testEnvironmentCatalog/{environmentType}", { environmentType }),
      { projectId: params.projectId },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}` — returns a device session. */
  async getDeviceSession(name: string, options: RequestOptions = {}): Promise<DeviceSession> {
    return this.request<DeviceSession>("GET", fillPath("/v1/{name}", { name }), {}, undefined, options);
  }

  /** `PATCH /v1/{name}` — updates a device session according to the update mask. */
  async updateDeviceSession(
    name: string,
    params: UpdateDeviceSessionParams,
    options: RequestOptions = {}
  ): Promise<DeviceSession> {
    return this.request<DeviceSession>(
      "PATCH",
      fillPath("/v1/{name}", { name }),
      { updateMask: params.updateMask },
      params.body,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — finishes a device session and terminates its connections. */
  async cancelDeviceSession(
    name: string,
    params: CancelDeviceSessionParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", fillPath("/v1/{name}:cancel", { name }), {}, params.body, options);
  }

  /** `GET /v1/{parent}/deviceSessions` — lists device sessions owned by a project user. */
  async listDeviceSessions(
    parent: string,
    params: ListDeviceSessionsParams = {},
    options: RequestOptions = {}
  ): Promise<ListDeviceSessionsResponse> {
    return this.request<ListDeviceSessionsResponse>(
      "GET",
      fillPath("/v1/{parent}/deviceSessions", { parent }),
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/deviceSessions` — creates a device session. */
  async createDeviceSession(
    parent: string,
    params: CreateDeviceSessionParams,
    options: RequestOptions = {}
  ): Promise<DeviceSession> {
    return this.request<DeviceSession>(
      "POST",
      fillPath("/v1/{parent}/deviceSessions", { parent }),
      {},
      params.body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...this.commonQuery, ...query, key: this.apiKey });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitize(value, `header ${key}`));
        }
        headers.set("Accept", "application/json");
        if (this.token !== undefined && this.token !== "") {
          headers.set("Authorization", `Bearer ${sanitize(this.token, "token")}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = decodeBody(text, response.ok);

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
