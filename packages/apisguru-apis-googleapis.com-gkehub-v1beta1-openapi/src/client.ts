/**
 * Zero-dependency TypeScript SDK for the GKE Hub API (v1beta1).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON-over-HTTP call against
 * https://gkehub.googleapis.com.
 */
import { fillPath } from "./path";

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

/** Configuration for {@link GkeHubClient}. */
export interface GkeHubClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class GkeHubApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "GkeHubApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://gkehub.googleapis.com";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Common Google API query parameters accepted by every request. */
export interface CommonParams {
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
}

/** Parameters for list-style collection calls. */
export interface OperationParams extends CommonParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters for a single long-running operation deletion. */
export interface OperationDeleteParams extends CommonParams {
  force?: boolean;
  requestId?: string;
}

/** Membership update parameters. */
export interface MembershipPatchParams extends CommonParams {
  requestId?: string;
  updateMask?: string;
}

/** Parameters for connect-agent manifest generation. */
export interface GenerateConnectManifestParams extends CommonParams {
  "connectAgent.name"?: string;
  "connectAgent.namespace"?: string;
  "connectAgent.proxy"?: string;
  imagePullSecretContent?: string;
  isUpgrade?: boolean;
  registry?: string;
  version?: string;
}

/** Parameters for exclusivity manifest generation. */
export interface GenerateExclusivityManifestParams extends CommonParams {
  crManifest?: string;
  crdManifest?: string;
}

/** Parameters for membership creation. */
export interface MembershipCreateParams extends CommonParams {
  membershipId?: string;
  requestId?: string;
}

/** Parameters for exclusivity validation. */
export interface ValidateExclusivityParams extends CommonParams {
  crManifest?: string;
  intendedMembership?: string;
}

/** Parameters for the IAM policy read call. */
export interface GetIamPolicyParams extends CommonParams {
  "options.requestedPolicyVersion"?: number;
}

/** Parameters for the membership listing call. */
export interface MembershipListParams extends CommonParams {
  filter?: string;
  orderBy?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Authority configuration of a membership. */
export interface Authority extends JsonObject {
  identityProvider?: string;
  issuer?: string;
  oidcJwks?: string;
  workloadIdentityPool?: string;
}

/** An IAM audit logging configuration. */
export interface AuditConfig extends JsonObject {
  auditLogConfigs?: AuditLogConfig[];
  service?: string;
}

/** Logging configuration for one permission type. */
export interface AuditLogConfig extends JsonObject {
  exemptedMembers?: string[];
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
}

/** Associates principals with a role. */
export interface Binding extends JsonObject {
  condition?: Expr;
  members?: string[];
  role?: string;
}

/** A common expression language expression. */
export interface Expr extends JsonObject {
  description?: string;
  expression?: string;
  location?: string;
  title?: string;
}

/** A membership resource. */
export interface Membership extends JsonObject {
  authority?: Authority;
  createTime?: string;
  deleteTime?: string;
  description?: string;
  endpoint?: MembershipEndpoint;
  externalId?: string;
  infrastructureType?: "INFRASTRUCTURE_TYPE_UNSPECIFIED" | "ON_PREM" | "MULTI_CLOUD";
  labels?: Record<string, string>;
  lastConnectionTime?: string;
  monitoringConfig?: MonitoringConfig;
  name?: string;
  state?: MembershipState;
  uniqueId?: string;
  updateTime?: string;
}

/** Endpoint information of a member cluster. */
export interface MembershipEndpoint extends JsonObject {
  applianceCluster?: JsonObject;
  edgeCluster?: JsonObject;
  gkeCluster?: JsonObject;
  kubernetesMetadata?: KubernetesMetadata;
  kubernetesResource?: KubernetesResource;
  multiCloudCluster?: JsonObject;
  onPremCluster?: JsonObject;
}

/** Kubernetes metadata reported by a member cluster. */
export interface KubernetesMetadata extends JsonObject {
  kubernetesApiServerVersion?: string;
  memoryMb?: number;
  nodeCount?: number;
  nodeProviderId?: string;
  updateTime?: string;
  vcpuCount?: number;
}

/** Kubernetes manifests for a membership. */
export interface KubernetesResource extends JsonObject {
  connectResources?: ResourceManifest[];
  membershipCrManifest?: string;
  membershipResources?: ResourceManifest[];
  resourceOptions?: ResourceOptions;
}

/** One Kubernetes resource manifest. */
export interface ResourceManifest extends JsonObject {
  clusterScoped?: boolean;
  manifest?: string;
}

/** Options for Kubernetes resource generation. */
export interface ResourceOptions extends JsonObject {
  connectVersion?: string;
  k8sVersion?: string;
  v1beta1Crd?: boolean;
}

/** Monitoring configuration of a membership. */
export interface MonitoringConfig extends JsonObject {
  cluster?: string;
  clusterHash?: string;
  kubernetesMetricsPrefix?: string;
  location?: string;
  projectId?: string;
}

/** State of a membership resource. */
export interface MembershipState extends JsonObject {
  code?: "CODE_UNSPECIFIED" | "CREATING" | "READY" | "DELETING" | "UPDATING" | "SERVICE_UPDATING";
  description?: string;
  updateTime?: string;
}

/** A long-running operation. */
export interface Operation extends JsonObject {
  done?: boolean;
  error?: GoogleRpcStatus;
  metadata?: Record<string, unknown>;
  name?: string;
  response?: Record<string, unknown>;
}

/** A logical error model. */
export interface GoogleRpcStatus extends JsonObject {
  code?: number;
  details?: Record<string, unknown>[];
  message?: string;
}

/** An IAM policy. */
export interface Policy extends JsonObject {
  auditConfigs?: AuditConfig[];
  bindings?: Binding[];
  etag?: string;
  version?: number;
}

/** Request message for the `SetIamPolicy` call. */
export interface SetIamPolicyRequest extends JsonObject {
  policy?: Policy;
  updateMask?: string;
}

/** Request message for the `TestIamPermissions` call. */
export interface TestIamPermissionsRequest extends JsonObject {
  permissions?: string[];
}

/** Response message for the `TestIamPermissions` call. */
export interface TestIamPermissionsResponse extends JsonObject {
  permissions?: string[];
}

/** Response of a manifest generation call. */
export interface GenerateConnectManifestResponse extends JsonObject {
  manifest?: JsonObject[];
}

/** Response of an exclusivity manifest generation call. */
export interface GenerateExclusivityManifestResponse extends JsonObject {
  crManifest?: string;
  crdManifest?: string;
}

/** Response of an exclusivity validation call. */
export interface ValidateExclusivityResponse extends JsonObject {
  status?: GoogleRpcStatus;
}

/** Response of a location listing call. */
export interface ListLocationsResponse extends JsonObject {
  locations?: JsonObject[];
  nextPageToken?: string;
}

/** Response of an operation listing call. */
export interface ListOperationsResponse extends JsonObject {
  nextPageToken?: string;
  operations?: Operation[];
}

/** Response of a membership listing call. */
export interface ListMembershipsResponse extends JsonObject {
  nextPageToken?: string;
  resources?: Membership[];
  unreachable?: string[];
}

/** Result of an operation whose OpenAPI response carries no body. */
export type EmptyResult = JsonObject;

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS = [
  "gkehub.projects.locations.operations.delete",
  "gkehub.projects.locations.operations.get",
  "gkehub.projects.locations.memberships.patch",
  "gkehub.projects.locations.list",
  "gkehub.projects.locations.operations.list",
  "gkehub.projects.locations.operations.cancel",
  "gkehub.projects.locations.memberships.generateConnectManifest",
  "gkehub.projects.locations.memberships.generateExclusivityManifest",
  "gkehub.projects.locations.memberships.list",
  "gkehub.projects.locations.memberships.create",
  "gkehub.projects.locations.memberships.validateExclusivity",
  "gkehub.projects.locations.memberships.getIamPolicy",
  "gkehub.projects.locations.memberships.setIamPolicy",
  "gkehub.projects.locations.memberships.testIamPermissions",
] as const;

/** Identifier of one operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

const ENDPOINT_TABLE: ReadonlyArray<readonly [OperationId, string, string]> = [
  ["gkehub.projects.locations.operations.delete", "DELETE", "/v1beta1/{name}"],
  ["gkehub.projects.locations.operations.get", "GET", "/v1beta1/{name}"],
  ["gkehub.projects.locations.memberships.patch", "PATCH", "/v1beta1/{name}"],
  ["gkehub.projects.locations.list", "GET", "/v1beta1/{name}/locations"],
  ["gkehub.projects.locations.operations.list", "GET", "/v1beta1/{name}/operations"],
  ["gkehub.projects.locations.operations.cancel", "POST", "/v1beta1/{name}:cancel"],
  [
    "gkehub.projects.locations.memberships.generateConnectManifest",
    "GET",
    "/v1beta1/{name}:generateConnectManifest",
  ],
  [
    "gkehub.projects.locations.memberships.generateExclusivityManifest",
    "GET",
    "/v1beta1/{name}:generateExclusivityManifest",
  ],
  ["gkehub.projects.locations.memberships.list", "GET", "/v1beta1/{parent}/memberships"],
  ["gkehub.projects.locations.memberships.create", "POST", "/v1beta1/{parent}/memberships"],
  [
    "gkehub.projects.locations.memberships.validateExclusivity",
    "GET",
    "/v1beta1/{parent}/memberships:validateExclusivity",
  ],
  ["gkehub.projects.locations.memberships.getIamPolicy", "GET", "/v1beta1/{resource}:getIamPolicy"],
  ["gkehub.projects.locations.memberships.setIamPolicy", "POST", "/v1beta1/{resource}:setIamPolicy"],
  [
    "gkehub.projects.locations.memberships.testIamPermissions",
    "POST",
    "/v1beta1/{resource}:testIamPermissions",
  ],
];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = ENDPOINT_TABLE.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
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

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

function queryEntries(params: object): Array<[string, string]> {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    entries.push([key, String(value)]);
  }
  return entries;
}

/**
 * Client for the GKE Hub API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class GkeHubClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: GkeHubClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query: object = {}): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//") || relative.includes("\\")) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    const url = new URL(`${base.origin}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    for (const [key, value] of queryEntries(query)) {
      url.searchParams.append(key, value);
    }
    return url.toString();
  }

  private async invoke<T>(
    template: string,
    pathParams: Record<string, string>,
    query: object,
    body: JsonObject | undefined,
    options?: RequestOptions,
    method = "GET"
  ): Promise<T> {
    const url = this.buildUrl(fillPath(template, pathParams), query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.has(response.status) &&
          attempt < this.maxRetries
        ) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new GkeHubApiError(
          `HTTP ${response.status} for ${method} ${template}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof GkeHubApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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

  /** Deletes a long-running operation. */
  deleteOperation(
    name: string,
    params: OperationDeleteParams = {},
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("/v1beta1/{name}", { name }, params, undefined, options, "DELETE");
  }

  /** Gets the latest state of a long-running operation. */
  getOperation(
    name: string,
    params: CommonParams = {},
    options?: RequestOptions
  ): Promise<Operation> {
    return this.invoke<Operation>("/v1beta1/{name}", { name }, params, undefined, options);
  }

  /** Updates an existing Membership. */
  patchMembership(
    name: string,
    body: Membership,
    params: MembershipPatchParams = {},
    options?: RequestOptions
  ): Promise<Operation> {
    return this.invoke<Operation>("/v1beta1/{name}", { name }, params, body, options, "PATCH");
  }

  /** Lists information about the supported locations for this service. */
  listLocations(
    name: string,
    params: OperationParams = {},
    options?: RequestOptions
  ): Promise<ListLocationsResponse> {
    return this.invoke<ListLocationsResponse>(
      "/v1beta1/{name}/locations",
      { name },
      params,
      undefined,
      options
    );
  }

  /** Lists operations that match the specified filter in the request. */
  listOperations(
    name: string,
    params: OperationParams = {},
    options?: RequestOptions
  ): Promise<ListOperationsResponse> {
    return this.invoke<ListOperationsResponse>(
      "/v1beta1/{name}/operations",
      { name },
      params,
      undefined,
      options
    );
  }

  /** Starts asynchronous cancellation on a long-running operation. */
  cancelOperation(
    name: string,
    body: JsonObject = {},
    params: CommonParams = {},
    options?: RequestOptions
  ): Promise<EmptyResult> {
    return this.invoke<EmptyResult>("/v1beta1/{name}:cancel", { name }, params, body, options, "POST");
  }

  /** Generates the manifest for deployment of the GKE connect agent. */
  generateConnectManifest(
    name: string,
    params: GenerateConnectManifestParams = {},
    options?: RequestOptions
  ): Promise<GenerateConnectManifestResponse> {
    return this.invoke<GenerateConnectManifestResponse>(
      "/v1beta1/{name}:generateConnectManifest",
      { name },
      params,
      undefined,
      options
    );
  }

  /** Generates the manifests to update the exclusivity artifacts in the cluster. */
  generateExclusivityManifest(
    name: string,
    params: GenerateExclusivityManifestParams = {},
    options?: RequestOptions
  ): Promise<GenerateExclusivityManifestResponse> {
    return this.invoke<GenerateExclusivityManifestResponse>(
      "/v1beta1/{name}:generateExclusivityManifest",
      { name },
      params,
      undefined,
      options
    );
  }

  /** Lists Memberships in a given project and location. */
  listMemberships(
    parent: string,
    params: MembershipListParams = {},
    options?: RequestOptions
  ): Promise<ListMembershipsResponse> {
    return this.invoke<ListMembershipsResponse>(
      "/v1beta1/{parent}/memberships",
      { parent },
      params,
      undefined,
      options
    );
  }

  /** Creates a new Membership. */
  createMembership(
    parent: string,
    body: Membership,
    params: MembershipCreateParams = {},
    options?: RequestOptions
  ): Promise<Operation> {
    return this.invoke<Operation>(
      "/v1beta1/{parent}/memberships",
      { parent },
      params,
      body,
      options,
      "POST"
    );
  }

  /** Validates the state of exclusivity in the cluster. */
  validateExclusivity(
    parent: string,
    params: ValidateExclusivityParams = {},
    options?: RequestOptions
  ): Promise<ValidateExclusivityResponse> {
    return this.invoke<ValidateExclusivityResponse>(
      "/v1beta1/{parent}/memberships:validateExclusivity",
      { parent },
      params,
      undefined,
      options
    );
  }

  /** Gets the access control policy for a resource. */
  getIamPolicy(
    resource: string,
    params: GetIamPolicyParams = {},
    options?: RequestOptions
  ): Promise<Policy> {
    return this.invoke<Policy>(
      "/v1beta1/{resource}:getIamPolicy",
      { resource },
      params,
      undefined,
      options
    );
  }

  /** Sets the access control policy on the specified resource. */
  setIamPolicy(
    resource: string,
    body: SetIamPolicyRequest,
    params: CommonParams = {},
    options?: RequestOptions
  ): Promise<Policy> {
    return this.invoke<Policy>(
      "/v1beta1/{resource}:setIamPolicy",
      { resource },
      params,
      body,
      options,
      "POST"
    );
  }

  /** Returns permissions that a caller has on the specified resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    params: CommonParams = {},
    options?: RequestOptions
  ): Promise<TestIamPermissionsResponse> {
    return this.invoke<TestIamPermissionsResponse>(
      "/v1beta1/{resource}:testIamPermissions",
      { resource },
      params,
      body,
      options,
      "POST"
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: GkeHubClientConfig = {}): GkeHubClient {
  return new GkeHubClient(config);
}
