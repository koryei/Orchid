/**
 * Zero-dependency TypeScript SDK for the Google Cloud Data Fusion API v1beta1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-datafusion-v1beta1-openapi.json`.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link DataFusionClient}. */
export interface DataFusionClientOptions {
  /** API root, defaults to `https://datafusion.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth bearer token. Prefer {@link DataFusionClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** API key appended as the `key` query parameter when no bearer token is available. */
  apiKey?: string;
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
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class DataFusionApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DataFusionApiError";
    this.status = status;
    this.body = body;
  }
}

/** A Data Fusion instance resource. */
export interface Instance {
  readonly name?: string;
  readonly displayName?: string;
  readonly description?: string;
  readonly type?: string;
  readonly state?: string;
  readonly stateMessage?: string;
  readonly version?: string;
  readonly serviceEndpoint?: string;
  readonly apiEndpoint?: string;
  readonly gcsBucket?: string;
  readonly zone?: string;
  readonly privateInstance?: boolean;
  readonly enableStackdriverLogging?: boolean;
  readonly enableStackdriverMonitoring?: boolean;
  readonly enableZoneSeparation?: boolean;
  readonly enableRbac?: boolean;
  readonly dataplexDataLineageIntegrationEnabled?: boolean;
  readonly labels?: Record<string, string>;
  readonly options?: Record<string, string>;
  readonly tenantProjectId?: string;
  readonly p4ServiceAccount?: string;
  readonly dataprocServiceAccount?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly patchRevision?: string;
  readonly availableVersion?: readonly Version[];
  readonly accelerators?: readonly Accelerator[];
  readonly disabledReason?: readonly string[];
  readonly satisfiesPzs?: boolean;
  readonly workforceIdentityServiceEndpoint?: string;
  readonly cryptoKeyConfig?: CryptoKeyConfig;
  readonly networkConfig?: NetworkConfig;
  readonly eventPublishConfig?: EventPublishConfig;
}

/** A Data Fusion version descriptor. */
export interface Version {
  readonly versionNumber?: string;
  readonly defaultVersion?: boolean;
  readonly type?: string;
  readonly availableFeatures?: readonly string[];
}

/** Accelerator descriptor for an instance. */
export interface Accelerator {
  readonly acceleratorType?: string;
  readonly state?: string;
}

/** CMEK configuration. */
export interface CryptoKeyConfig {
  readonly keyReference?: string;
}

/** Private networking configuration. */
export interface NetworkConfig {
  readonly network?: string;
  readonly ipAllocation?: string;
  readonly connectionType?: string;
  readonly privateServiceConnectConfig?: PrivateServiceConnectConfig;
}

/** Private Service Connect configuration. */
export interface PrivateServiceConnectConfig {
  readonly networkAttachment?: string;
  readonly unreachableCidrBlock?: string;
  readonly effectiveUnreachableCidrBlock?: string;
}

/** Pub/Sub event publishing configuration. */
export interface EventPublishConfig {
  readonly enabled?: boolean;
  readonly topic?: string;
}

/** DNS peering configuration. */
export interface DnsPeering {
  readonly name?: string;
  readonly domain?: string;
  readonly description?: string;
  readonly targetProject?: string;
  readonly targetNetwork?: string;
}

/** A long-running operation. */
export interface Operation {
  readonly name?: string;
  readonly metadata?: Record<string, unknown>;
  readonly done?: boolean;
  readonly error?: Status;
  readonly response?: Record<string, unknown>;
}

/** google.rpc.Status error payload. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** A Google Cloud location. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: Record<string, unknown>;
}

/** A namespace of a Data Fusion instance. */
export interface Namespace {
  readonly name?: string;
  readonly iamPolicy?: IAMPolicy;
}

/** IAM policy wrapper carrying fetch status. */
export interface IAMPolicy {
  readonly policy?: Policy;
  readonly status?: Status;
}

/** An IAM policy document. */
export interface Policy {
  readonly version?: number;
  readonly bindings?: readonly Binding[];
  readonly auditConfigs?: readonly AuditConfig[];
  readonly etag?: string;
}

/** A single IAM role binding. */
export interface Binding {
  readonly role?: string;
  readonly members?: readonly string[];
  readonly condition?: Expr;
}

/** Audit logging configuration. */
export interface AuditConfig {
  readonly service?: string;
  readonly auditLogConfigs?: readonly AuditLogConfig[];
}

/** Per-permission-type audit logging configuration. */
export interface AuditLogConfig {
  readonly logType?: string;
  readonly exemptedMembers?: readonly string[];
}

/** CEL expression used by IAM conditions. */
export interface Expr {
  readonly expression?: string;
  readonly title?: string;
  readonly description?: string;
  readonly location?: string;
}

/** Request body for `setIamPolicy`. */
export interface SetIamPolicyRequest {
  readonly policy: Policy;
  readonly updateMask?: string;
}

/** Request body for `testIamPermissions`. */
export interface TestIamPermissionsRequest {
  readonly permissions?: readonly string[];
}

/** Response body for `testIamPermissions`. */
export interface TestIamPermissionsResponse {
  readonly permissions?: readonly string[];
}

/** Request body for `removeIamPolicy`. */
export interface RemoveIamPolicyRequest {
  readonly force?: boolean;
}

/** Response body for `removeIamPolicy`. */
export interface RemoveIamPolicyResponse {
  readonly success?: boolean;
  readonly message?: string;
}

/** Request body for cancelling an operation. */
export interface CancelOperationRequest {
  readonly requestId?: string;
}

/** Request body for restarting an instance. */
export interface RestartInstanceRequest {
  readonly requestId?: string;
}

/** Request body for upgrading an instance. */
export interface UpgradeInstanceRequest {
  readonly requestId?: string;
}

/** Response for listing locations. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** Response for listing operations. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** Response for listing instances. */
export interface ListInstancesResponse {
  readonly instances?: readonly Instance[];
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

/** Response for listing available versions. */
export interface ListAvailableVersionsResponse {
  readonly availableVersions?: readonly Version[];
  readonly nextPageToken?: string;
}

/** Response for listing DNS peerings. */
export interface ListDnsPeeringsResponse {
  readonly dnsPeerings?: readonly DnsPeering[];
  readonly nextPageToken?: string;
}

/** Response for listing namespaces. */
export interface ListNamespacesResponse {
  readonly namespaces?: readonly Namespace[];
  readonly nextPageToken?: string;
}

/** Generic empty message. */
export type EmptyResponse = Record<string, never>;

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://datafusion.googleapis.com";

/** Rejects header values containing CR or LF (header injection). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Validates and percent-encodes a single path parameter, rejecting values that
 * could escape the configured origin (path traversal / SSRF).
 */
export function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw.split("/").map((segment) => encodeURIComponent(segment)).join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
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
  if (err instanceof DataFusionApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud Data Fusion API v1beta1. */
export class DataFusionClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: DataFusionClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.apiKey = options.apiKey;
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
        const hinted =
          err instanceof DataFusionApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${bearer}`));
    } else if (this.apiKey) {
      const withKey = new URL(url);
      withKey.searchParams.set("key", this.apiKey);
      url = withKey.toString();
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
      const error = new DataFusionApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- projects.locations ------------------------------------------------

  /** `GET /v1beta1/{name}/locations` - Lists information about the supported locations for this service. */
  listLocations(
    name: string,
    params: { filter?: string; includeUnrevealedLocations?: boolean; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1beta1/{name}/locations", { pathParams: { name }, query: params });
  }

  /** `POST /v1beta1/{resource}:removeIamPolicy` - Remove IAM policy that is currently set on the given resource. */
  removeIamPolicy(resource: string, body: RemoveIamPolicyRequest = {}): Promise<RemoveIamPolicyResponse> {
    return this.request<RemoveIamPolicyResponse>("POST", "/v1beta1/{resource}:removeIamPolicy", {
      pathParams: { resource },
      body,
    });
  }

  // ---- projects.locations.operations -------------------------------------

  /** `DELETE /v1beta1/{name}` - Deletes a long-running operation. */
  deleteOperation(name: string): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DELETE", "/v1beta1/{name}", { pathParams: { name } });
  }

  /** `GET /v1beta1/{name}` - Gets the latest state of a long-running operation. */
  getOperation(name: string): Promise<Operation> {
    return this.request<Operation>("GET", "/v1beta1/{name}", { pathParams: { name } });
  }

  /** `GET /v1beta1/{name}/operations` - Lists operations that match the specified filter in the request. */
  listOperations(
    name: string,
    params: { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1beta1/{name}/operations", {
      pathParams: { name },
      query: params,
    });
  }

  /** `POST /v1beta1/{name}:cancel` - Starts asynchronous cancellation on a long-running operation. */
  cancelOperation(name: string, body: CancelOperationRequest = {}): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("POST", "/v1beta1/{name}:cancel", { pathParams: { name }, body });
  }

  // ---- projects.locations.instances --------------------------------------

  /** `GET /v1beta1/{parent}/instances` - Lists Data Fusion instances in the specified project and location. */
  listInstances(
    parent: string,
    params: { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListInstancesResponse> {
    return this.request<ListInstancesResponse>("GET", "/v1beta1/{parent}/instances", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1beta1/{parent}/instances` - Creates a new Data Fusion instance in the specified project and location. */
  createInstance(parent: string, body: Instance, params: { instanceId?: string } = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{parent}/instances", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  /** `PATCH /v1beta1/{name}` - Updates a single Data Fusion instance. */
  updateInstance(name: string, body: Instance, params: { updateMask?: string } = {}): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1beta1/{name}", {
      pathParams: { name },
      query: params,
      body,
    });
  }

  /** `POST /v1beta1/{name}:restart` - Restart a single Data Fusion instance. */
  restartInstance(name: string, body: RestartInstanceRequest = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{name}:restart", { pathParams: { name }, body });
  }

  /** `POST /v1beta1/{name}:upgrade` - Upgrade a single Data Fusion instance. */
  upgradeInstance(name: string, body: UpgradeInstanceRequest = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1beta1/{name}:upgrade", { pathParams: { name }, body });
  }

  // ---- projects.locations.instances.dnsPeerings --------------------------

  /** `GET /v1beta1/{parent}/dnsPeerings` - Lists DNS peerings for a given resource. */
  listDnsPeerings(
    parent: string,
    params: { pageSize?: number; pageToken?: string } = {}
  ): Promise<ListDnsPeeringsResponse> {
    return this.request<ListDnsPeeringsResponse>("GET", "/v1beta1/{parent}/dnsPeerings", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `POST /v1beta1/{parent}/dnsPeerings` - Creates DNS peering on the given resource. */
  createDnsPeering(parent: string, body: DnsPeering, params: { dnsPeeringId?: string } = {}): Promise<DnsPeering> {
    return this.request<DnsPeering>("POST", "/v1beta1/{parent}/dnsPeerings", {
      pathParams: { parent },
      query: params,
      body,
    });
  }

  // ---- projects.locations.instances.namespaces ---------------------------

  /** `GET /v1beta1/{parent}/namespaces` - List namespaces in a given instance. */
  listNamespaces(
    parent: string,
    params: { pageSize?: number; pageToken?: string; view?: string } = {}
  ): Promise<ListNamespacesResponse> {
    return this.request<ListNamespacesResponse>("GET", "/v1beta1/{parent}/namespaces", {
      pathParams: { parent },
      query: params,
    });
  }

  /** `GET /v1beta1/{resource}:getIamPolicy` - Gets the access control policy for a resource. */
  getIamPolicy(resource: string, params: { "options.requestedPolicyVersion"?: number } = {}): Promise<Policy> {
    return this.request<Policy>("GET", "/v1beta1/{resource}:getIamPolicy", {
      pathParams: { resource },
      query: params,
    });
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` - Sets the access control policy on the specified resource. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest): Promise<Policy> {
    return this.request<Policy>("POST", "/v1beta1/{resource}:setIamPolicy", { pathParams: { resource }, body });
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` - Returns permissions that a caller has on the specified resource. */
  testIamPermissions(resource: string, body: TestIamPermissionsRequest): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1beta1/{resource}:testIamPermissions", {
      pathParams: { resource },
      body,
    });
  }

  // ---- projects.locations.versions ---------------------------------------

  /** `GET /v1beta1/{parent}/versions` - Lists possible versions for Data Fusion instances. */
  listAvailableVersions(
    parent: string,
    params: { latestPatchOnly?: boolean; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListAvailableVersionsResponse> {
    return this.request<ListAvailableVersionsResponse>("GET", "/v1beta1/{parent}/versions", {
      pathParams: { parent },
      query: params,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "datafusion.projects.locations.operations.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "datafusion.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "datafusion.projects.locations.instances.patch" },
  { method: "GET", path: "/v1beta1/{name}/locations", operationId: "datafusion.projects.locations.list" },
  { method: "GET", path: "/v1beta1/{name}/operations", operationId: "datafusion.projects.locations.operations.list" },
  { method: "POST", path: "/v1beta1/{name}:cancel", operationId: "datafusion.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1beta1/{name}:restart", operationId: "datafusion.projects.locations.instances.restart" },
  { method: "POST", path: "/v1beta1/{name}:upgrade", operationId: "datafusion.projects.locations.instances.upgrade" },
  { method: "GET", path: "/v1beta1/{parent}/dnsPeerings", operationId: "datafusion.projects.locations.instances.dnsPeerings.list" },
  { method: "POST", path: "/v1beta1/{parent}/dnsPeerings", operationId: "datafusion.projects.locations.instances.dnsPeerings.create" },
  { method: "GET", path: "/v1beta1/{parent}/instances", operationId: "datafusion.projects.locations.instances.list" },
  { method: "POST", path: "/v1beta1/{parent}/instances", operationId: "datafusion.projects.locations.instances.create" },
  { method: "GET", path: "/v1beta1/{parent}/namespaces", operationId: "datafusion.projects.locations.instances.namespaces.list" },
  { method: "GET", path: "/v1beta1/{parent}/versions", operationId: "datafusion.projects.locations.versions.list" },
  { method: "GET", path: "/v1beta1/{resource}:getIamPolicy", operationId: "datafusion.projects.locations.instances.namespaces.getIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:removeIamPolicy", operationId: "datafusion.projects.locations.removeIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:setIamPolicy", operationId: "datafusion.projects.locations.instances.namespaces.setIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:testIamPermissions", operationId: "datafusion.projects.locations.instances.namespaces.testIamPermissions" },
];
