/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Workspaces
 * Resource Provider
 * (`apisguru-apis-azure.com-machinelearningservices-machinelearningservices-2018-11-19-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

import {
  assertSafePath,
  assertSafeQueryKey,
  encodePathSegment,
  redactBearerTokens,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJsonValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const WORKSPACES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces";
const WORKSPACE_PATH = `${WORKSPACES_PATH}/{workspaceName}`;
const COMPUTES_PATH = `${WORKSPACE_PATH}/computes`;
const COMPUTE_PATH = `${COMPUTES_PATH}/{computeName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.MachineLearningServices/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/usages",
    operationId: "Usages_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/vmSizes",
    operationId: "VirtualMachineSizes_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces",
    operationId: "Workspaces_ListBySubscription",
  },
  { method: "GET", path: WORKSPACES_PATH, operationId: "Workspaces_ListByResourceGroup" },
  { method: "DELETE", path: WORKSPACE_PATH, operationId: "Workspaces_Delete" },
  { method: "GET", path: WORKSPACE_PATH, operationId: "Workspaces_Get" },
  { method: "PATCH", path: WORKSPACE_PATH, operationId: "Workspaces_Update" },
  { method: "PUT", path: WORKSPACE_PATH, operationId: "Workspaces_CreateOrUpdate" },
  { method: "GET", path: COMPUTES_PATH, operationId: "MachineLearningCompute_ListByWorkspace" },
  { method: "DELETE", path: COMPUTE_PATH, operationId: "MachineLearningCompute_Delete" },
  { method: "GET", path: COMPUTE_PATH, operationId: "MachineLearningCompute_Get" },
  { method: "PATCH", path: COMPUTE_PATH, operationId: "MachineLearningCompute_Update" },
  { method: "PUT", path: COMPUTE_PATH, operationId: "MachineLearningCompute_CreateOrUpdate" },
  { method: "POST", path: `${COMPUTE_PATH}/listKeys`, operationId: "MachineLearningCompute_ListKeys" },
  { method: "POST", path: `${COMPUTE_PATH}/listNodes`, operationId: "MachineLearningCompute_ListNodes" },
  { method: "POST", path: `${WORKSPACE_PATH}/listKeys`, operationId: "Workspaces_ListKeys" },
  { method: "POST", path: `${WORKSPACE_PATH}/resyncKeys`, operationId: "Workspaces_ResyncKeys" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state shared by workspaces and computes. */
export type ProvisioningState =
  | "Unknown"
  | "Updating"
  | "Creating"
  | "Deleting"
  | "Succeeded"
  | "Failed"
  | "Canceled";

/** The type of compute. */
export type ComputeType =
  | "AKS"
  | "AmlCompute"
  | "DataFactory"
  | "VirtualMachine"
  | "HDInsight"
  | "Databricks"
  | "DataLakeAnalytics";

/** Whether to delete or detach the underlying compute. */
export type UnderlyingResourceAction = "Delete" | "Detach";

/** Azure Resource Manager resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly identity?: Identity;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Identity for the resource. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned";
}

/** The properties of a machine learning workspace. */
export interface WorkspaceProperties {
  readonly applicationInsights?: string;
  readonly containerRegistry?: string;
  readonly creationTime?: string;
  readonly description?: string;
  readonly discoveryUrl?: string;
  readonly friendlyName?: string;
  readonly keyVault?: string;
  readonly provisioningState?: ProvisioningState;
  readonly storageAccount?: string;
  readonly workspaceId?: string;
}

/** An object that represents a machine learning workspace. */
export interface Workspace extends Resource {
  readonly properties?: WorkspaceProperties;
}

/** The properties that can be updated on a workspace. */
export interface WorkspacePropertiesUpdateParameters {
  readonly description?: string;
  readonly friendlyName?: string;
}

/** The parameters for updating a machine learning workspace. */
export interface WorkspaceUpdateParameters {
  readonly properties?: WorkspacePropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** The result of a request to list machine learning workspaces. */
export interface WorkspaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly Workspace[];
}

/** Credentials of one container registry password. */
export interface Password {
  readonly name?: string;
  readonly value?: string;
}

/** Container registry credentials returned by the list-keys call. */
export interface RegistryListCredentialsResult {
  readonly location?: string;
  readonly passwords?: readonly Password[];
  readonly username?: string;
}

/** Keys associated with a machine learning workspace. */
export interface ListWorkspaceKeysResult {
  readonly appInsightsInstrumentationKey?: string;
  readonly containerRegistryCredentials?: RegistryListCredentialsResult;
  readonly userStorageKey?: string;
  readonly userStorageResourceId?: string;
}

/** One AML resource usage entry. */
export interface UsageName {
  readonly localizedValue?: string;
  readonly value?: string;
}

/** Describes AML resource usage. */
export interface Usage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: UsageName;
  readonly unit?: "Count";
}

/** The List Usages operation response. */
export interface ListUsagesResult {
  readonly nextLink?: string;
  readonly value?: readonly Usage[];
}

/** Describes the properties of a VM size. */
export interface VirtualMachineSize {
  readonly family?: string;
  readonly lowPriorityCapable?: boolean;
  readonly maxResourceVolumeMB?: number;
  readonly memoryGB?: number;
  readonly name?: string;
  readonly osVhdSizeMB?: number;
  readonly premiumIO?: boolean;
  readonly vCPUs?: number;
}

/** The List Virtual Machine size operation response. */
export interface VirtualMachineSizeListResult {
  readonly amlCompute?: readonly VirtualMachineSize[];
}

/** Display metadata of one Machine Learning operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Azure Machine Learning workspace REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** An array of operations supported by the resource provider. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** Machine Learning compute object. */
export interface Compute {
  readonly computeLocation?: string;
  readonly computeType?: ComputeType;
  readonly createdOn?: string;
  readonly description?: string;
  readonly isAttachedCompute?: boolean;
  readonly modifiedOn?: string;
  readonly provisioningState?: ProvisioningState;
  readonly resourceId?: string;
}

/** Machine Learning compute object wrapped into an ARM resource envelope. */
export interface ComputeResource extends Resource {
  readonly properties?: Compute;
}

/** Paginated list of compute resources. */
export interface PaginatedComputeResourcesList {
  readonly nextLink?: string;
  readonly value?: readonly ComputeResource[];
}

/** Scale settings for AML compute. */
export interface ScaleSettings {
  readonly maxNodeCount: number;
  readonly minNodeCount?: number;
  readonly nodeIdleTimeBeforeScaleDown?: string;
}

/** The properties of a compute that need to be updated. */
export interface ClusterUpdateProperties {
  readonly scaleSettings?: ScaleSettings;
}

/** Update parameters for a compute. */
export interface ClusterUpdateParameters {
  readonly properties?: ClusterUpdateProperties;
}

/** Compute node information related to an AmlCompute. */
export interface AmlComputeNodeInformation {
  readonly ipAddress?: string;
  readonly nodeId?: string;
  readonly port?: number;
}

/** Compute node information for a compute. */
export interface ComputeNodesInformation {
  readonly computeType: ComputeType;
  readonly nextLink?: string;
}

/** Compute node information related to an AmlCompute. */
export interface AmlComputeNodesInformation extends ComputeNodesInformation {
  readonly nodes?: readonly AmlComputeNodeInformation[];
}

/** Secrets related to a Machine Learning compute. */
export interface ComputeSecrets {
  readonly computeType: ComputeType;
  readonly adminKubeConfig?: string;
  readonly imagePullSecretName?: string;
  readonly userKubeConfig?: string;
  readonly databricksAccessToken?: string;
  readonly administratorAccount?: VirtualMachineSshCredentials;
}

/** Admin credentials for a virtual machine. */
export interface VirtualMachineSshCredentials {
  readonly password?: string;
  readonly privateKeyData?: string;
  readonly publicKeyData?: string;
  readonly username?: string;
}

/** Error detail information. */
export interface ErrorDetail {
  readonly code: string;
  readonly message: string;
}

/** Error response information. */
export interface ErrorResponse {
  readonly code?: string;
  readonly details?: readonly ErrorDetail[];
  readonly message?: string;
}

/** Wrapper for error response to follow ARM guidelines. */
export interface MachineLearningServiceError {
  readonly error?: ErrorResponse;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /**
   * Async token source (for example an OAuth refresh callback). Concurrent
   * requests share one in-flight refresh, so a token is never refreshed twice
   * at the same time.
   */
  getAccessToken?: () => Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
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

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
}

/** Options accepted by `Usages_List` and `VirtualMachineSizes_List`. */
export interface LocationListParams {
  subscriptionId: string;
  location: string;
  apiVersion?: string;
}

/** Options accepted by `Workspaces_ListBySubscription`. */
export interface WorkspacesListBySubscriptionParams {
  subscriptionId: string;
  skipToken?: string;
  apiVersion?: string;
}

/** Options accepted by `Workspaces_ListByResourceGroup`. */
export interface WorkspacesListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  skipToken?: string;
  apiVersion?: string;
}

/** Options accepted by the operations on a single workspace. */
export interface WorkspaceParams {
  subscriptionId: string;
  resourceGroupName: string;
  workspaceName: string;
  apiVersion?: string;
}

/** Options accepted by `Workspaces_Update`. */
export interface WorkspacesUpdateParams extends WorkspaceParams {
  body: WorkspaceUpdateParameters;
}

/** Options accepted by `Workspaces_CreateOrUpdate`. */
export interface WorkspacesCreateOrUpdateParams extends WorkspaceParams {
  body: Workspace;
}

/** Options accepted by `MachineLearningCompute_ListByWorkspace`. */
export interface ComputesListParams {
  subscriptionId: string;
  resourceGroupName: string;
  workspaceName: string;
  skipToken?: string;
  apiVersion?: string;
}

/** Options accepted by the operations on a single compute. */
export interface ComputeParams {
  subscriptionId: string;
  resourceGroupName: string;
  workspaceName: string;
  computeName: string;
  apiVersion?: string;
}

/** Options accepted by `MachineLearningCompute_Delete`. */
export interface ComputeDeleteParams extends ComputeParams {
  underlyingResourceAction: UnderlyingResourceAction;
}

/** Options accepted by `MachineLearningCompute_Update`. */
export interface ComputeUpdateParams extends ComputeParams {
  body: ClusterUpdateParameters;
}

/** Options accepted by `MachineLearningCompute_CreateOrUpdate`. */
export interface ComputeCreateOrUpdateParams extends ComputeParams {
  body: ComputeResource;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-11-19";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set(["https:", "http:"]);

/**
 * Validate a base URL: only http(s) is allowed, and embedded credentials or a
 * fragment are refused so the origin cannot be spoofed.
 */
export function parseBaseUrl(baseUrl: string): URL {
  const parsed = new URL(baseUrl);
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Base URL must not contain credentials");
  }
  if (parsed.hash.length > 0) {
    throw new Error("Base URL must not contain a fragment");
  }
  return parsed;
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

/**
 * Typed client for the Azure Machine Learning Workspaces Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const workspace = await client.workspacesGet({
 *   subscriptionId: sub,
 *   resourceGroupName: rg,
 *   workspaceName: name,
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly getAccessToken: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.getAccessToken = options.getAccessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The base URL and the path are validated before parsing, and the parsed
   * result must keep the base origin and must not have been normalised into a
   * different path (which is how `../` or encoded dot segments would escape).
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const trimmed = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const base = parseBaseUrl(trimmed);
    assertSafePath(path);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.toString().replace(/\/+$/, "")}${relative}`);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.pathname !== relative) {
      throw new Error("Path traversal blocked");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeQueryKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.MachineLearningServices/operations` — list available operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.MachineLearningServices/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/usages` — usage information and limits for AML resources. */
  async usagesList(
    params: LocationListParams,
    options: RequestOptions = {}
  ): Promise<ListUsagesResult> {
    return this.request<ListUsagesResult>(
      "GET",
      `/subscriptions/${encodePathSegment(params.subscriptionId, "subscriptionId")}` +
        `/providers/Microsoft.MachineLearningServices/locations/${encodePathSegment(params.location, "location")}/usages`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../locations/{location}/vmSizes` — supported VM sizes in a location. */
  async virtualMachineSizesList(
    params: LocationListParams,
    options: RequestOptions = {}
  ): Promise<VirtualMachineSizeListResult> {
    return this.request<VirtualMachineSizeListResult>(
      "GET",
      `/subscriptions/${encodePathSegment(params.subscriptionId, "subscriptionId")}` +
        `/providers/Microsoft.MachineLearningServices/locations/${encodePathSegment(params.location, "location")}/vmSizes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/.../workspaces` — workspaces in the subscription. */
  async workspacesListBySubscription(
    params: WorkspacesListBySubscriptionParams,
    options: RequestOptions = {}
  ): Promise<WorkspaceListResult> {
    return this.request<WorkspaceListResult>(
      "GET",
      `/subscriptions/${encodePathSegment(params.subscriptionId, "subscriptionId")}` +
        "/providers/Microsoft.MachineLearningServices/workspaces",
      { "api-version": params.apiVersion ?? this.apiVersion, $skiptoken: params.skipToken },
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../workspaces` — workspaces in a resource group. */
  async workspacesListByResourceGroup(
    params: WorkspacesListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<WorkspaceListResult> {
    return this.request<WorkspaceListResult>(
      "GET",
      `/subscriptions/${encodePathSegment(params.subscriptionId, "subscriptionId")}` +
        `/resourceGroups/${encodePathSegment(params.resourceGroupName, "resourceGroupName")}` +
        "/providers/Microsoft.MachineLearningServices/workspaces",
      { "api-version": params.apiVersion ?? this.apiVersion, $skiptoken: params.skipToken },
      undefined,
      options
    );
  }

  /** `DELETE .../workspaces/{workspaceName}` — deletes a machine learning workspace. */
  async workspacesDelete(params: WorkspaceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.workspacePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../workspaces/{workspaceName}` — gets a machine learning workspace. */
  async workspacesGet(params: WorkspaceParams, options: RequestOptions = {}): Promise<Workspace> {
    return this.request<Workspace>(
      "GET",
      this.workspacePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../workspaces/{workspaceName}` — updates a machine learning workspace. */
  async workspacesUpdate(
    params: WorkspacesUpdateParams,
    options: RequestOptions = {}
  ): Promise<Workspace> {
    return this.request<Workspace>(
      "PATCH",
      this.workspacePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../workspaces/{workspaceName}` — creates or updates a workspace. */
  async workspacesCreateOrUpdate(
    params: WorkspacesCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<Workspace> {
    return this.request<Workspace>(
      "PUT",
      this.workspacePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `GET .../workspaces/{workspaceName}/computes` — computes in the workspace. */
  async machineLearningComputeListByWorkspace(
    params: ComputesListParams,
    options: RequestOptions = {}
  ): Promise<PaginatedComputeResourcesList> {
    return this.request<PaginatedComputeResourcesList>(
      "GET",
      `${this.workspacePath(params)}/computes`,
      { "api-version": params.apiVersion ?? this.apiVersion, $skiptoken: params.skipToken },
      undefined,
      options
    );
  }

  /** `DELETE .../computes/{computeName}` — deletes a Machine Learning compute. */
  async machineLearningComputeDelete(
    params: ComputeDeleteParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.computePath(params),
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        underlyingResourceAction: params.underlyingResourceAction,
      },
      undefined,
      options
    );
  }

  /** `GET .../computes/{computeName}` — gets a compute definition by name. */
  async machineLearningComputeGet(
    params: ComputeParams,
    options: RequestOptions = {}
  ): Promise<ComputeResource> {
    return this.request<ComputeResource>(
      "GET",
      this.computePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../computes/{computeName}` — updates the properties of a compute. */
  async machineLearningComputeUpdate(
    params: ComputeUpdateParams,
    options: RequestOptions = {}
  ): Promise<ComputeResource> {
    return this.request<ComputeResource>(
      "PATCH",
      this.computePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PUT .../computes/{computeName}` — creates or updates a compute. */
  async machineLearningComputeCreateOrUpdate(
    params: ComputeCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<ComputeResource> {
    return this.request<ComputeResource>(
      "PUT",
      this.computePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `POST .../computes/{computeName}/listKeys` — gets secrets related to a compute. */
  async machineLearningComputeListKeys(
    params: ComputeParams,
    options: RequestOptions = {}
  ): Promise<ComputeSecrets> {
    return this.request<ComputeSecrets>(
      "POST",
      `${this.computePath(params)}/listKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../computes/{computeName}/listNodes` — details of all compute nodes. */
  async machineLearningComputeListNodes(
    params: ComputeParams,
    options: RequestOptions = {}
  ): Promise<AmlComputeNodesInformation> {
    return this.request<AmlComputeNodesInformation>(
      "POST",
      `${this.computePath(params)}/listNodes`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../workspaces/{workspaceName}/listKeys` — lists all keys of the workspace. */
  async workspacesListKeys(
    params: WorkspaceParams,
    options: RequestOptions = {}
  ): Promise<ListWorkspaceKeysResult> {
    return this.request<ListWorkspaceKeysResult>(
      "POST",
      `${this.workspacePath(params)}/listKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../workspaces/{workspaceName}/resyncKeys` — resyncs all workspace keys. */
  async workspacesResyncKeys(params: WorkspaceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.workspacePath(params)}/resyncKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private workspacePath(params: WorkspaceParams): string {
    return (
      `/subscriptions/${encodePathSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodePathSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.MachineLearningServices/workspaces/" +
      encodePathSegment(params.workspaceName, "workspaceName")
    );
  }

  private computePath(params: ComputeParams): string {
    return `${this.workspacePath(params)}/computes/${encodePathSegment(params.computeName, "computeName")}`;
  }

  /**
   * Resolve the bearer token, sharing one in-flight refresh between all
   * concurrent callers so a refresh race cannot mint or use stale tokens.
   * A failed refresh is never cached, and its reason is not forwarded because
   * a token provider may include the token in its error text.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (this.getAccessToken === undefined) {
      return this.accessToken;
    }
    if (this.pendingToken === null) {
      const pending: Promise<string> = this.getAccessToken().then(
        (token) => {
          this.pendingToken = null;
          return sanitizeHeaderValue(token);
        },
        () => {
          this.pendingToken = null;
          throw new Error("Access token refresh failed");
        }
      );
      this.pendingToken = pending;
    }
    return this.pendingToken;
  }

  private buildHeaders(token: string | undefined, hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
    }
    headers.set("Accept", "application/json");
    if (token !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
    }
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private redact(text: string): string {
    return redactBearerTokens(redactSecrets(text, [this.accessToken]));
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJsonValue(body));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      if (options.signal?.aborted === true) {
        controller.abort();
      }
      try {
        const token = await this.resolveToken();
        const headers = this.buildHeaders(token, payload !== undefined);
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          this.redact(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(this.redact(error.message));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.redact(lastError.message));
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
