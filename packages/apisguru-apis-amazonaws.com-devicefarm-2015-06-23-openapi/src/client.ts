/**
 * Zero-dependency TypeScript SDK for AWS Device Farm (2015-06-23).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers, AbortController.
 * The AWS JSON 1.1 protocol addresses every operation through the root path
 * plus the `X-Amz-Target` header, so each endpoint in {@link SDK_ENDPOINTS}
 * keeps the exact `(method, path)` pair declared by the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-devicefarm-2015-06-23-openapi.json`.
 */

/** Loose JSON object shape used for free-form request and response payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Additional headers merged over the client defaults. */
  headers?: Record<string, string>;
  /** Query parameters appended to the resolved URL. */
  query?: Record<string, unknown>;
  /** Cancels this individual call. */
  signal?: AbortSignal;
}

/** Configuration for {@link DeviceFarmClient}. */
export interface DeviceFarmClientConfig {
  /** Full endpoint origin, e.g. `https://devicefarm.us-east-1.amazonaws.com`. */
  baseUrl?: string;
  /** AWS region used to derive `baseUrl` when it is not given. */
  region?: string;
  /** Headers sent with every request (auth, content type, ...). */
  headers?: Record<string, string>;
  /** Fetch implementation, defaults to `globalThis.fetch`. */
  fetch?: typeof globalThis.fetch;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Cancels every call made through the client. */
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response or exhausted retry. */
export class DeviceFarmApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly operationId: string;

  constructor(message: string, status: number, body: unknown, operationId: string) {
    super(message);
    this.name = "DeviceFarmApiError";
    this.status = status;
    this.body = body;
    this.operationId = operationId;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://devicefarm.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "DeviceFarm_20150623.";
export const CONTENT_TYPE = "application/x-amz-json-1.1";

/** Every operation id declared by the OpenAPI document. */
export const OPERATION_IDS = [
  "CreateDevicePool",
  "CreateInstanceProfile",
  "CreateNetworkProfile",
  "CreateProject",
  "CreateRemoteAccessSession",
  "CreateTestGridProject",
  "CreateTestGridUrl",
  "CreateUpload",
  "CreateVPCEConfiguration",
  "DeleteDevicePool",
  "DeleteInstanceProfile",
  "DeleteNetworkProfile",
  "DeleteProject",
  "DeleteRemoteAccessSession",
  "DeleteRun",
  "DeleteTestGridProject",
  "DeleteUpload",
  "DeleteVPCEConfiguration",
  "GetAccountSettings",
  "GetDevice",
  "GetDeviceInstance",
  "GetDevicePool",
  "GetDevicePoolCompatibility",
  "GetInstanceProfile",
  "GetJob",
  "GetNetworkProfile",
  "GetOfferingStatus",
  "GetProject",
  "GetRemoteAccessSession",
  "GetRun",
  "GetSuite",
  "GetTest",
  "GetTestGridProject",
  "GetTestGridSession",
  "GetUpload",
  "GetVPCEConfiguration",
  "InstallToRemoteAccessSession",
  "ListArtifacts",
  "ListDeviceInstances",
  "ListDevicePools",
  "ListDevices",
  "ListInstanceProfiles",
  "ListJobs",
  "ListNetworkProfiles",
  "ListOfferingPromotions",
  "ListOfferingTransactions",
  "ListOfferings",
  "ListProjects",
  "ListRemoteAccessSessions",
  "ListRuns",
  "ListSamples",
  "ListSuites",
  "ListTagsForResource",
  "ListTestGridProjects",
  "ListTestGridSessionActions",
  "ListTestGridSessionArtifacts",
  "ListTestGridSessions",
  "ListTests",
  "ListUniqueProblems",
  "ListUploads",
  "ListVPCEConfigurations",
  "PurchaseOffering",
  "RenewOffering",
  "ScheduleRun",
  "StopJob",
  "StopRemoteAccessSession",
  "StopRun",
  "TagResource",
  "UntagResource",
  "UpdateDeviceInstance",
  "UpdateDevicePool",
  "UpdateInstanceProfile",
  "UpdateNetworkProfile",
  "UpdateProject",
  "UpdateTestGridProject",
  "UpdateUpload",
  "UpdateVPCEConfiguration",
] as const;

/** Union of every supported operation id. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Path for one operation in the AWS JSON protocol. */
export function operationPath(operationId: OperationId): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const QUERY_KEYS = ["nextToken", "maxResult"] as const;

function assertSafe(value: string, what: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${what}`);
  }
  return value;
}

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
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Resolves a relative path against the base URL, refusing cross-origin targets. */
export function resolveSameOrigin(baseUrl: string, path: string): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (path.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(path)) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url;
}

/**
 * Client for AWS Device Farm.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each operation stays a thin, typed wrapper over {@link call}.
 */
export class DeviceFarmClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: DeviceFarmClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://devicefarm.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    this.signal = config.signal;
  }

  /** Resolves an operation path (or any relative path) against the base URL. */
  buildUrl(path: string, query?: Record<string, unknown>): string {
    const url = resolveSameOrigin(this.baseUrl, path);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, assertSafe(String(value), `query parameter ${key}`));
        }
      }
    }
    return url.toString();
  }

  private async request<T>(
    operationId: OperationId,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const query: Record<string, unknown> = { ...options?.query };
    for (const key of QUERY_KEYS) {
      if (body[key] !== undefined && query[key] === undefined) {
        query[key] = body[key];
      }
    }
    const url = this.buildUrl(operationPath(operationId), query);
    const payload = JSON.stringify(body);
    const extraHeaders = options?.headers ?? {};
    for (const [key, value] of Object.entries(extraHeaders)) {
      assertSafe(value, `header ${key}`);
    }
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("Content-Type", CONTENT_TYPE);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}${operationId}`);
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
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
          await sleep(backoffMs(attempt, this.baseDelayMs, response.headers.get("Retry-After")));
          continue;
        }
        throw new DeviceFarmApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          operationId
        );
      } catch (error) {
        lastError = error;
        if (error instanceof DeviceFarmApiError) {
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

  /**
   * Invokes one Device Farm operation.
   *
   * @param operationId Operation to call, constrained to the OpenAPI document.
   * @param body JSON request payload.
   * @param options Extra headers, query parameters or an abort signal.
   */
  call<T = JsonObject>(
    operationId: OperationId,
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.request<T>(operationId, body, options);
  }

  /** Creates a device pool. */
  createDevicePool<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("CreateDevicePool", body, options);
  }

  /** Creates a profile that can be applied to one or more private fleet device instances. */
  createInstanceProfile<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("CreateInstanceProfile", body, options);
  }

  /** Creates a network profile. */
  createNetworkProfile<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("CreateNetworkProfile", body, options);
  }

  /** Creates a project. */
  createProject<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("CreateProject", body, options);
  }

  /** Specifies and starts a remote access session. */
  createRemoteAccessSession<T = JsonObject>(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    return this.call<T>("CreateRemoteAccessSession", body, options);
  }

  /** Creates a Selenium testing project. */
  createTestGridProject<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("CreateTestGridProject", body, options);
  }

  /** Creates a signed, short-term URL for a Selenium RemoteWebDriver. */
  createTestGridUrl<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("CreateTestGridUrl", body, options);
  }

  /** Uploads an app or test scripts. */
  createUpload<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("CreateUpload", body, options);
  }

  /** Creates a VPC endpoint configuration record. */
  createVPCEConfiguration<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("CreateVPCEConfiguration", body, options);
  }

  /** Deletes a device pool. */
  deleteDevicePool<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("DeleteDevicePool", body, options);
  }

  /** Deletes an instance profile. */
  deleteInstanceProfile<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("DeleteInstanceProfile", body, options);
  }

  /** Deletes a network profile. */
  deleteNetworkProfile<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("DeleteNetworkProfile", body, options);
  }

  /** Deletes a project. */
  deleteProject<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("DeleteProject", body, options);
  }

  /** Deletes a completed remote access session and its results. */
  deleteRemoteAccessSession<T = JsonObject>(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    return this.call<T>("DeleteRemoteAccessSession", body, options);
  }

  /** Deletes a run. */
  deleteRun<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("DeleteRun", body, options);
  }

  /** Deletes a Selenium testing project and all content under it. */
  deleteTestGridProject<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("DeleteTestGridProject", body, options);
  }

  /** Deletes an upload. */
  deleteUpload<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("DeleteUpload", body, options);
  }

  /** Deletes a VPC endpoint configuration. */
  deleteVPCEConfiguration<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("DeleteVPCEConfiguration", body, options);
  }

  /** Returns account-level settings such as unmetered device counts. */
  getAccountSettings<T = JsonObject>(body: JsonObject = {}, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetAccountSettings", body, options);
  }

  /** Gets information about a unique device type. */
  getDevice<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetDevice", body, options);
  }

  /** Returns information about a private device instance. */
  getDeviceInstance<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetDeviceInstance", body, options);
  }

  /** Gets information about a device pool. */
  getDevicePool<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetDevicePool", body, options);
  }

  /** Gets information about compatibility with a device pool. */
  getDevicePoolCompatibility<T = JsonObject>(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    return this.call<T>("GetDevicePoolCompatibility", body, options);
  }

  /** Returns information about an instance profile. */
  getInstanceProfile<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetInstanceProfile", body, options);
  }

  /** Gets information about a job. */
  getJob<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetJob", body, options);
  }

  /** Returns information about a network profile. */
  getNetworkProfile<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetNetworkProfile", body, options);
  }

  /** Gets the current and next offering status for an account. */
  getOfferingStatus<T = JsonObject>(body: JsonObject = {}, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetOfferingStatus", body, options);
  }

  /** Gets information about a project. */
  getProject<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetProject", body, options);
  }

  /** Returns a link to a running remote access session. */
  getRemoteAccessSession<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetRemoteAccessSession", body, options);
  }

  /** Gets information about a run. */
  getRun<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetRun", body, options);
  }

  /** Gets information about a suite. */
  getSuite<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetSuite", body, options);
  }

  /** Gets information about a test. */
  getTest<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetTest", body, options);
  }

  /** Retrieves information about a Selenium testing project. */
  getTestGridProject<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetTestGridProject", body, options);
  }

  /** Retrieves information about a Selenium testing session. */
  getTestGridSession<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetTestGridSession", body, options);
  }

  /** Gets information about an upload. */
  getUpload<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetUpload", body, options);
  }

  /** Returns information about a VPC endpoint configuration. */
  getVPCEConfiguration<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("GetVPCEConfiguration", body, options);
  }

  /** Installs an application to the device in a remote access session. */
  installToRemoteAccessSession<T = JsonObject>(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    return this.call<T>("InstallToRemoteAccessSession", body, options);
  }

  /** Gets information about artifacts. */
  listArtifacts<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListArtifacts", body, options);
  }

  /** Returns information about the private device instances associated with the account. */
  listDeviceInstances<T = JsonObject>(body: JsonObject = {}, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListDeviceInstances", body, options);
  }

  /** Gets information about device pools. */
  listDevicePools<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListDevicePools", body, options);
  }

  /** Gets information about unique device types. */
  listDevices<T = JsonObject>(body: JsonObject = {}, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListDevices", body, options);
  }

  /** Returns information about all instance profiles in the account. */
  listInstanceProfiles<T = JsonObject>(body: JsonObject = {}, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListInstanceProfiles", body, options);
  }

  /** Gets information about jobs for a given test run. */
  listJobs<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListJobs", body, options);
  }

  /** Returns the list of available network profiles. */
  listNetworkProfiles<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListNetworkProfiles", body, options);
  }

  /** Returns a list of offering promotions. */
  listOfferingPromotions<T = JsonObject>(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.call<T>("ListOfferingPromotions", body, options);
  }

  /** Returns the transaction log of the offerings. */
  listOfferingTransactions<T = JsonObject>(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.call<T>("ListOfferingTransactions", body, options);
  }

  /** Returns the list of offerings available to the account. */
  listOfferings<T = JsonObject>(body: JsonObject = {}, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListOfferings", body, options);
  }

  /** Gets information about projects. */
  listProjects<T = JsonObject>(body: JsonObject = {}, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListProjects", body, options);
  }

  /** Returns all currently running remote access sessions. */
  listRemoteAccessSessions<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListRemoteAccessSessions", body, options);
  }

  /** Gets information about runs for a project. */
  listRuns<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListRuns", body, options);
  }

  /** Gets information about samples for a job. */
  listSamples<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListSamples", body, options);
  }

  /** Gets information about test suites for a job. */
  listSuites<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListSuites", body, options);
  }

  /** Lists the tags of a Device Farm resource. */
  listTagsForResource<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListTagsForResource", body, options);
  }

  /** Gets a list of all Selenium testing projects in the account. */
  listTestGridProjects<T = JsonObject>(body: JsonObject = {}, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListTestGridProjects", body, options);
  }

  /** Returns the actions taken in a TestGridSession. */
  listTestGridSessionActions<T = JsonObject>(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    return this.call<T>("ListTestGridSessionActions", body, options);
  }

  /** Retrieves the artifacts created during a session. */
  listTestGridSessionArtifacts<T = JsonObject>(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    return this.call<T>("ListTestGridSessionArtifacts", body, options);
  }

  /** Retrieves the sessions of a TestGridProject. */
  listTestGridSessions<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListTestGridSessions", body, options);
  }

  /** Gets information about tests in a test suite. */
  listTests<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListTests", body, options);
  }

  /** Gets information about unique problems. */
  listUniqueProblems<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListUniqueProblems", body, options);
  }

  /** Gets information about uploads for a project. */
  listUploads<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("ListUploads", body, options);
  }

  /** Returns information about all VPC endpoint configurations. */
  listVPCEConfigurations<T = JsonObject>(
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<T> {
    return this.call<T>("ListVPCEConfigurations", body, options);
  }

  /** Purchases offerings for the account. */
  purchaseOffering<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("PurchaseOffering", body, options);
  }

  /** Renews a quantity of devices for an offering. */
  renewOffering<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("RenewOffering", body, options);
  }

  /** Schedules a run. */
  scheduleRun<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("ScheduleRun", body, options);
  }

  /** Stops the current job. */
  stopJob<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("StopJob", body, options);
  }

  /** Ends a remote access session. */
  stopRemoteAccessSession<T = JsonObject>(
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    return this.call<T>("StopRemoteAccessSession", body, options);
  }

  /** Stops the current test run. */
  stopRun<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("StopRun", body, options);
  }

  /** Associates tags with a Device Farm resource. */
  tagResource<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("TagResource", body, options);
  }

  /** Deletes the specified tags from a resource. */
  untagResource<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("UntagResource", body, options);
  }

  /** Updates a private device instance. */
  updateDeviceInstance<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("UpdateDeviceInstance", body, options);
  }

  /** Modifies the name, description and rules of a device pool. */
  updateDevicePool<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("UpdateDevicePool", body, options);
  }

  /** Updates an existing private device instance profile. */
  updateInstanceProfile<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("UpdateInstanceProfile", body, options);
  }

  /** Updates a network profile. */
  updateNetworkProfile<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("UpdateNetworkProfile", body, options);
  }

  /** Modifies a project name. */
  updateProject<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("UpdateProject", body, options);
  }

  /** Changes details of a Selenium testing project. */
  updateTestGridProject<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("UpdateTestGridProject", body, options);
  }

  /** Updates an uploaded test spec. */
  updateUpload<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("UpdateUpload", body, options);
  }

  /** Updates a VPC endpoint configuration. */
  updateVPCEConfiguration<T = JsonObject>(body: JsonObject, options?: RequestOptions): Promise<T> {
    return this.call<T>("UpdateVPCEConfiguration", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: DeviceFarmClientConfig = {}): DeviceFarmClient {
  return new DeviceFarmClient(config);
}
