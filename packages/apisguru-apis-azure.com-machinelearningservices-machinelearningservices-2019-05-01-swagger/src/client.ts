/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Workspaces
 * REST API (2019-05-01). Uses only Web Standards: fetch, URL, Headers,
 * AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ResourceId {
  id: string;
}

export interface Identity {
  principalId?: string;
  tenantId?: string;
  type?: "SystemAssigned";
}

export interface Resource {
  id?: string;
  identity?: Identity;
  location?: string;
  name?: string;
  tags?: Record<string, string>;
  type?: string;
}

export interface WorkspaceProperties {
  applicationInsights?: string;
  containerRegistry?: string;
  creationTime?: string;
  description?: string;
  discoveryUrl?: string;
  friendlyName?: string;
  keyVault?: string;
  provisioningState?: string;
  storageAccount?: string;
  workspaceId?: string;
}

export interface Workspace extends Resource {
  properties?: WorkspaceProperties;
}

export interface WorkspacePropertiesUpdateParameters {
  description?: string;
  friendlyName?: string;
}

export interface WorkspaceUpdateParameters {
  properties?: WorkspacePropertiesUpdateParameters;
  tags?: Record<string, string>;
}

export interface WorkspaceListResult {
  nextLink?: string;
  value?: Workspace[];
}

export interface ScaleSettings {
  maxNodeCount: number;
  minNodeCount?: number;
  nodeIdleTimeBeforeScaleDown?: string;
}

export interface ClusterUpdateProperties {
  scaleSettings?: ScaleSettings;
}

export interface ClusterUpdateParameters {
  properties?: ClusterUpdateProperties;
}

export interface Compute {
  computeLocation?: string;
  computeType?: string;
  createdOn?: string;
  description?: string;
  isAttachedCompute?: boolean;
  modifiedOn?: string;
  provisioningState?: string;
  resourceId?: string;
}

export interface ComputeResource extends Resource {
  properties?: Compute;
}

export interface PaginatedComputeResourcesList {
  nextLink?: string;
  value?: ComputeResource[];
}

export interface ComputeSecrets {
  computeType?: string;
}

export interface AmlComputeNodeInformation {
  ipAddress?: string;
  nodeId?: string;
  port?: number;
}

export interface AmlComputeNodesInformation {
  computeType?: string;
  nextLink?: string;
  nodes?: AmlComputeNodeInformation[];
}

export interface UsageName {
  localizedValue?: string;
  value?: string;
}

export interface Usage {
  currentValue?: number;
  id?: string;
  limit?: number;
  name?: UsageName;
  type?: string;
  unit?: string;
}

export interface ListUsagesResult {
  nextLink?: string;
  value?: Usage[];
}

export interface VirtualMachineSize {
  family?: string;
  lowPriorityCapable?: boolean;
  maxResourceVolumeMB?: number;
  memoryGB?: number;
  name?: string;
  osVhdSizeMB?: number;
  premiumIO?: boolean;
  vCPUs?: number;
}

export interface VirtualMachineSizeListResult {
  amlCompute?: VirtualMachineSize[];
}

export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

export interface OperationListResult {
  value?: Operation[];
}

export interface Password {
  name?: string;
  value?: string;
}

export interface RegistryListCredentialsResult {
  location?: string;
  passwords?: Password[];
  username?: string;
}

export interface ListWorkspaceKeysResult {
  appInsightsInstrumentationKey?: string;
  containerRegistryCredentials?: RegistryListCredentialsResult;
  userStorageKey?: string;
  userStorageResourceId?: string;
}

export interface ErrorDetail {
  code: string;
  message: string;
}

export interface ErrorResponse {
  code?: string;
  details?: ErrorDetail[];
  message?: string;
}

export interface MachineLearningServiceError {
  error?: ErrorResponse;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
}

export interface PageParams {
  skipToken?: string;
}

export interface LocationScope {
  subscriptionId: string;
  location: string;
}

export interface UsagesListParams extends LocationScope, PageParams {
  expandChildren?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface SubscriptionListParams extends SubscriptionScope, PageParams {}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface ResourceGroupListParams extends ResourceGroupScope, PageParams {}

export interface WorkspaceScope extends ResourceGroupScope {
  workspaceName: string;
}

export interface WorkspaceUpdateParams extends WorkspaceScope {
  body: WorkspaceUpdateParameters;
}

export interface WorkspaceCreateParams extends WorkspaceScope {
  body: Workspace;
}

export interface ComputeListParams extends WorkspaceScope, PageParams {}

export interface ComputeScope extends WorkspaceScope {
  computeName: string;
}

export interface ComputeUpdateParams extends ComputeScope {
  body: ClusterUpdateParameters;
}

export interface ComputeCreateParams extends ComputeScope {
  body: ComputeResource;
}

export interface ComputeDeleteParams extends ComputeScope {
  underlyingResourceAction: "Delete" | "Detach";
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces",
    operationId: "Workspaces_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}",
    operationId: "Workspaces_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}",
    operationId: "Workspaces_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}",
    operationId: "Workspaces_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}",
    operationId: "Workspaces_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes",
    operationId: "MachineLearningCompute_ListByWorkspace",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}",
    operationId: "MachineLearningCompute_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}",
    operationId: "MachineLearningCompute_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}",
    operationId: "MachineLearningCompute_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}",
    operationId: "MachineLearningCompute_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}/listKeys",
    operationId: "MachineLearningCompute_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}/listNodes",
    operationId: "MachineLearningCompute_ListNodes",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/listKeys",
    operationId: "Workspaces_ListKeys",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/resyncKeys",
    operationId: "Workspaces_ResyncKeys",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-05-01";
const WORKSPACES = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.includes("..") || raw.includes("\\") || /[\r\n\u0000]/.test(raw) || /%2e/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class MachineLearningClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiVersion: string;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
  }

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const basePath = base.pathname.replace(/\/+$/, "");
    const url = new URL(`${base.origin}${basePath}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown = undefined;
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
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Lists all of the available Azure Machine Learning Workspaces REST API operations. */
  async listOperations(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>(
      "GET",
      "/providers/Microsoft.MachineLearningServices/operations",
      {}
    );
  }

  /** Gets the current usage information as well as limits for AML resources. */
  async listUsages(params: UsagesListParams): Promise<ListUsagesResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const location = requireValue("location", params.location);
    return this.request<ListUsagesResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/usages",
        { subscriptionId, location }
      ),
      { expandChildren: params.expandChildren, $skiptoken: params.skipToken }
    );
  }

  /** Returns supported VM Sizes in a location. */
  async listVmSizes(params: LocationScope): Promise<VirtualMachineSizeListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const location = requireValue("location", params.location);
    return this.request<VirtualMachineSizeListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/vmSizes",
        { subscriptionId, location }
      ),
      {}
    );
  }

  /** Lists all the available machine learning workspaces under the specified subscription. */
  async listWorkspacesBySubscription(params: SubscriptionListParams): Promise<WorkspaceListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<WorkspaceListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces", {
        subscriptionId,
      }),
      { $skiptoken: params.skipToken }
    );
  }

  /** Lists all the available machine learning workspaces under the specified resource group. */
  async listWorkspacesByResourceGroup(params: ResourceGroupListParams): Promise<WorkspaceListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<WorkspaceListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces",
        { subscriptionId, resourceGroupName }
      ),
      { $skiptoken: params.skipToken }
    );
  }

  /** Deletes a machine learning workspace. */
  async deleteWorkspace(params: WorkspaceScope): Promise<void> {
    await this.request<undefined>("DELETE", buildPath(WORKSPACES, this.scopeParams(params)), {});
  }

  /** Gets the properties of the specified machine learning workspace. */
  async getWorkspace(params: WorkspaceScope): Promise<Workspace | undefined> {
    return this.request<Workspace | undefined>("GET", buildPath(WORKSPACES, this.scopeParams(params)), {});
  }

  /** Updates a machine learning workspace with the specified parameters. */
  async updateWorkspace(params: WorkspaceUpdateParams): Promise<Workspace | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Workspace | undefined>(
      "PATCH",
      buildPath(WORKSPACES, this.scopeParams(params)),
      {},
      params.body
    );
  }

  /** Creates or updates a workspace with the specified parameters. */
  async createOrUpdateWorkspace(params: WorkspaceCreateParams): Promise<Workspace | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Workspace | undefined>(
      "PUT",
      buildPath(WORKSPACES, this.scopeParams(params)),
      {},
      params.body
    );
  }

  /** Gets computes in specified workspace. */
  async listComputes(params: ComputeListParams): Promise<PaginatedComputeResourcesList | undefined> {
    return this.request<PaginatedComputeResourcesList | undefined>(
      "GET",
      buildPath(`${WORKSPACES}/computes`, this.scopeParams(params)),
      { $skiptoken: params.skipToken }
    );
  }

  /** Deletes specified Machine Learning compute. */
  async deleteCompute(params: ComputeDeleteParams): Promise<void> {
    const underlyingResourceAction = requireValue("underlyingResourceAction", params.underlyingResourceAction);
    await this.request<undefined>(
      "DELETE",
      buildPath(`${WORKSPACES}/computes/{computeName}`, this.computeParams(params)),
      { underlyingResourceAction }
    );
  }

  /** Gets compute definition by its name. */
  async getCompute(params: ComputeScope): Promise<ComputeResource | undefined> {
    return this.request<ComputeResource | undefined>(
      "GET",
      buildPath(`${WORKSPACES}/computes/{computeName}`, this.computeParams(params)),
      {}
    );
  }

  /** Updates properties of a compute. */
  async updateCompute(params: ComputeUpdateParams): Promise<ComputeResource | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ComputeResource | undefined>(
      "PATCH",
      buildPath(`${WORKSPACES}/computes/{computeName}`, this.computeParams(params)),
      {},
      params.body
    );
  }

  /** Creates or updates compute. */
  async createOrUpdateCompute(params: ComputeCreateParams): Promise<ComputeResource | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ComputeResource | undefined>(
      "PUT",
      buildPath(`${WORKSPACES}/computes/{computeName}`, this.computeParams(params)),
      {},
      params.body
    );
  }

  /** Gets secrets related to Machine Learning compute. */
  async listComputeKeys(params: ComputeScope): Promise<ComputeSecrets | undefined> {
    return this.request<ComputeSecrets | undefined>(
      "POST",
      buildPath(`${WORKSPACES}/computes/{computeName}/listKeys`, this.computeParams(params)),
      {}
    );
  }

  /** Gets the details of all the compute nodes in the compute. */
  async listComputeNodes(params: ComputeScope): Promise<AmlComputeNodesInformation | undefined> {
    return this.request<AmlComputeNodesInformation | undefined>(
      "POST",
      buildPath(`${WORKSPACES}/computes/{computeName}/listNodes`, this.computeParams(params)),
      {}
    );
  }

  /** Lists all the keys associated with this workspace. */
  async listWorkspaceKeys(params: WorkspaceScope): Promise<ListWorkspaceKeysResult | undefined> {
    return this.request<ListWorkspaceKeysResult | undefined>(
      "POST",
      buildPath(`${WORKSPACES}/listKeys`, this.scopeParams(params)),
      {}
    );
  }

  /** Resync all the keys associated with this workspace. */
  async resyncWorkspaceKeys(params: WorkspaceScope): Promise<void> {
    await this.request<undefined>("POST", buildPath(`${WORKSPACES}/resyncKeys`, this.scopeParams(params)), {});
  }

  private scopeParams(params: WorkspaceScope): Record<string, string> {
    return {
      subscriptionId: requireValue("subscriptionId", params.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
      workspaceName: requireValue("workspaceName", params.workspaceName),
    };
  }

  private computeParams(params: ComputeScope): Record<string, string> {
    return { ...this.scopeParams(params), computeName: requireValue("computeName", params.computeName) };
  }
}

export function createClient(options: ClientOptions = {}): MachineLearningClient {
  return new MachineLearningClient(options);
}
