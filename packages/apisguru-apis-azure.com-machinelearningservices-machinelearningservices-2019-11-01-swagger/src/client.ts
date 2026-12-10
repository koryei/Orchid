/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Workspaces
 * resource-manager REST API (api-version 2019-11-01).
 * Built only on Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  identity?: Identity;
  location?: string;
  name?: string;
  sku?: Sku;
  tags?: Record<string, string>;
  type?: string;
}

export interface Identity {
  principalId?: string;
  tenantId?: string;
  type?: "SystemAssigned";
}

export interface Sku {
  name?: string;
  tier?: string;
}

export interface ResourceName {
  localizedValue?: string;
  value?: string;
}

export interface WorkspaceProperties {
  applicationInsights?: string;
  containerRegistry?: string;
  creationTime?: string;
  description?: string;
  discoveryUrl?: string;
  friendlyName?: string;
  keyVault?: string;
  provisioningState?: ProvisioningState;
  storageAccount?: string;
  workspaceId?: string;
}

export type ProvisioningState =
  | "Unknown"
  | "Updating"
  | "Creating"
  | "Deleting"
  | "Succeeded"
  | "Failed"
  | "Canceled";

export interface Workspace extends Resource {
  properties?: WorkspaceProperties;
}

export interface WorkspacePropertiesUpdateParameters {
  description?: string;
  friendlyName?: string;
}

export interface WorkspaceUpdateParameters {
  properties?: WorkspacePropertiesUpdateParameters;
  sku?: Sku;
  tags?: Record<string, string>;
}

export interface WorkspaceListResult {
  nextLink?: string;
  value?: Workspace[];
}

export interface SKUCapability {
  name?: string;
  value?: string;
}

export interface ResourceSkuZoneDetails {
  capabilities?: SKUCapability[];
  name?: string[];
}

export interface ResourceSkuLocationInfo {
  location?: string;
  zoneDetails?: ResourceSkuZoneDetails[];
  zones?: string[];
}

export interface Restriction {
  reasonCode?: "NotSpecified" | "NotAvailableForRegion" | "NotAvailableForSubscription";
  type?: string;
  values?: string[];
}

export interface WorkspaceSku {
  capabilities?: SKUCapability[];
  locationInfo?: ResourceSkuLocationInfo[];
  locations?: string[];
  name?: string;
  resourceType?: string;
  restrictions?: Restriction[];
  tier?: string;
}

export interface SkuListResult {
  nextLink?: string;
  value?: WorkspaceSku[];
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

export interface ResourceQuota {
  id?: string;
  limit?: number;
  name?: ResourceName;
  type?: string;
  unit?: "Count";
}

export interface ListWorkspaceQuotas {
  nextLink?: string;
  value?: ResourceQuota[];
}

export interface QuotaBaseProperties {
  id?: string;
  limit?: number;
  type?: string;
  unit?: "Count";
}

export interface QuotaUpdateParameters {
  value?: QuotaBaseProperties[];
}

export type UpdateQuotaStatus =
  | "Undefined"
  | "Success"
  | "Failure"
  | "InvalidQuotaBelowClusterMinimum"
  | "InvalidQuotaExceedsSubscriptionLimit"
  | "InvalidVMFamilyName"
  | "OperationNotSupportedForSku"
  | "OperationNotEnabledForRegion";

export interface UpdateWorkspaceQuotas {
  id?: string;
  limit?: number;
  status?: UpdateQuotaStatus;
  type?: string;
  unit?: "Count";
}

export interface UpdateWorkspaceQuotasResult {
  nextLink?: string;
  value?: UpdateWorkspaceQuotas[];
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
  unit?: "Count";
}

export interface ListUsagesResult {
  nextLink?: string;
  value?: Usage[];
}

export interface VirtualMachineSize {
  family?: string;
  gpus?: number;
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

export type ComputeType =
  | "AKS"
  | "AmlCompute"
  | "DataFactory"
  | "VirtualMachine"
  | "HDInsight"
  | "Databricks"
  | "DataLakeAnalytics";

export interface MachineLearningServiceError {
  error?: ErrorResponse;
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

export interface Compute {
  computeLocation?: string;
  computeType?: ComputeType;
  createdOn?: string;
  description?: string;
  isAttachedCompute?: boolean;
  modifiedOn?: string;
  provisioningErrors?: MachineLearningServiceError[];
  provisioningState?: ProvisioningState;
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
  computeType?: ComputeType;
}

export interface AmlComputeNodeInformation {
  nodeId?: string;
  nodeState?: "idle" | "running" | "preparing" | "unusable" | "leaving" | "preempted";
  port?: number;
  privateIpAddress?: string;
  publicIpAddress?: string;
  runId?: string;
}

export interface AmlComputeNodesInformation {
  computeType?: ComputeType;
  nextLink?: string;
  nodes?: AmlComputeNodeInformation[];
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

export interface AmlUserFeature {
  description?: string;
  displayName?: string;
  id?: string;
}

export interface ListAmlUserFeatureResult {
  nextLink?: string;
  value?: AmlUserFeature[];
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

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  apiVersion?: string;
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface LocationScope extends SubscriptionScope {
  location: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface WorkspaceScope extends ResourceGroupScope {
  workspaceName: string;
}

export interface ComputeScope extends WorkspaceScope {
  computeName: string;
}

export interface PagedSubscriptionParams extends SubscriptionScope {
  skipToken?: string;
}

export interface PagedResourceGroupParams extends ResourceGroupScope {
  skipToken?: string;
}

export interface PagedWorkspaceParams extends WorkspaceScope {
  skipToken?: string;
}

export interface UpdateQuotasParams extends LocationScope {
  body: QuotaUpdateParameters;
}

export interface DeleteComputeParams extends ComputeScope {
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-11-01";

const WORKSPACE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";

const COMPUTE_PATH = `${WORKSPACE_PATH}/computes/{computeName}`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/providers/Microsoft.MachineLearningServices/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/Quotas",
    operationId: "Quotas_List",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/updateQuotas",
    operationId: "Quotas_Update",
  },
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces/skus",
    operationId: "ListSkus",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces",
    operationId: "Workspaces_ListByResourceGroup",
  },
  { method: "DELETE", path: WORKSPACE_PATH, operationId: "Workspaces_Delete" },
  { method: "GET", path: WORKSPACE_PATH, operationId: "Workspaces_Get" },
  { method: "PATCH", path: WORKSPACE_PATH, operationId: "Workspaces_Update" },
  { method: "PUT", path: WORKSPACE_PATH, operationId: "Workspaces_CreateOrUpdate" },
  { method: "GET", path: `${WORKSPACE_PATH}/computes`, operationId: "MachineLearningCompute_ListByWorkspace" },
  { method: "DELETE", path: COMPUTE_PATH, operationId: "MachineLearningCompute_Delete" },
  { method: "GET", path: COMPUTE_PATH, operationId: "MachineLearningCompute_Get" },
  { method: "PATCH", path: COMPUTE_PATH, operationId: "MachineLearningCompute_Update" },
  { method: "PUT", path: COMPUTE_PATH, operationId: "MachineLearningCompute_CreateOrUpdate" },
  { method: "POST", path: `${COMPUTE_PATH}/listKeys`, operationId: "MachineLearningCompute_ListKeys" },
  { method: "POST", path: `${COMPUTE_PATH}/listNodes`, operationId: "MachineLearningCompute_ListNodes" },
  { method: "GET", path: `${WORKSPACE_PATH}/features`, operationId: "WorkspaceFeatures_List" },
  { method: "POST", path: `${WORKSPACE_PATH}/listKeys`, operationId: "Workspaces_ListKeys" },
  { method: "POST", path: `${WORKSPACE_PATH}/resyncKeys`, operationId: "Workspaces_ResyncKeys" },
];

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

type Query = Record<string, string | number | undefined>;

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

  private buildUrl(path: string, query: Query): string {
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

  private async request<T>(method: string, path: string, query: Query, body?: unknown): Promise<T> {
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

  private workspacePath(scope: WorkspaceScope): string {
    return buildPath(WORKSPACE_PATH, {
      subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
      workspaceName: requireValue("workspaceName", scope.workspaceName),
    });
  }

  private computePath(scope: ComputeScope): string {
    return buildPath(COMPUTE_PATH, {
      subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
      resourceGroupName: requireValue("resourceGroupName", scope.resourceGroupName),
      workspaceName: requireValue("workspaceName", scope.workspaceName),
      computeName: requireValue("computeName", scope.computeName),
    });
  }

  private locationPath(scope: LocationScope, suffix: string): string {
    return buildPath(
      `/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/${suffix}`,
      {
        subscriptionId: requireValue("subscriptionId", scope.subscriptionId),
        location: requireValue("location", scope.location),
      }
    );
  }

  /** Lists all of the available Azure Machine Learning Workspaces REST API operations. */
  async listOperations(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>(
      "GET",
      "/providers/Microsoft.MachineLearningServices/operations",
      {}
    );
  }

  /** Gets the currently assigned Workspace Quotas based on VMFamily. */
  async listQuotas(params: LocationScope): Promise<ListWorkspaceQuotas | undefined> {
    return this.request<ListWorkspaceQuotas | undefined>("GET", this.locationPath(params, "Quotas"), {});
  }

  /** Updates the quota for each VM family in the workspace. */
  async updateQuotas(params: UpdateQuotasParams): Promise<UpdateWorkspaceQuotasResult | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<UpdateWorkspaceQuotasResult | undefined>(
      "POST",
      this.locationPath(params, "updateQuotas"),
      {},
      params.body
    );
  }

  /** Gets the current usage information as well as limits for AML resources. */
  async listUsages(params: LocationScope): Promise<ListUsagesResult | undefined> {
    return this.request<ListUsagesResult | undefined>("GET", this.locationPath(params, "usages"), {});
  }

  /** Returns supported VM Sizes in a location. */
  async listVmSizes(params: LocationScope): Promise<VirtualMachineSizeListResult | undefined> {
    return this.request<VirtualMachineSizeListResult | undefined>("GET", this.locationPath(params, "vmSizes"), {});
  }

  /** Lists all machine learning workspaces under the specified subscription. */
  async listWorkspacesBySubscription(params: PagedSubscriptionParams): Promise<WorkspaceListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<WorkspaceListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces", {
        subscriptionId,
      }),
      { $skiptoken: params.skipToken }
    );
  }

  /** Lists all skus with associated features. */
  async listSkus(params: SubscriptionScope): Promise<SkuListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<SkuListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces/skus", {
        subscriptionId,
      }),
      {}
    );
  }

  /** Lists all machine learning workspaces under the specified resource group. */
  async listWorkspacesByResourceGroup(params: PagedResourceGroupParams): Promise<WorkspaceListResult | undefined> {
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
    await this.request<undefined>("DELETE", this.workspacePath(params), {});
  }

  /** Gets the properties of the specified machine learning workspace. */
  async getWorkspace(params: WorkspaceScope): Promise<Workspace | undefined> {
    return this.request<Workspace | undefined>("GET", this.workspacePath(params), {});
  }

  /** Updates a machine learning workspace with the specified parameters. */
  async updateWorkspace(params: WorkspaceScope & { body: WorkspaceUpdateParameters }): Promise<Workspace | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Workspace | undefined>("PATCH", this.workspacePath(params), {}, params.body);
  }

  /** Creates or updates a workspace with the specified parameters. */
  async createOrUpdateWorkspace(params: WorkspaceScope & { body: Workspace }): Promise<Workspace | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<Workspace | undefined>("PUT", this.workspacePath(params), {}, params.body);
  }

  /** Gets computes in the specified workspace. */
  async listComputes(params: PagedWorkspaceParams): Promise<PaginatedComputeResourcesList | undefined> {
    return this.request<PaginatedComputeResourcesList | undefined>(
      "GET",
      `${this.workspacePath(params)}/computes`,
      { $skiptoken: params.skipToken }
    );
  }

  /** Deletes the specified Machine Learning compute. */
  async deleteCompute(params: DeleteComputeParams): Promise<void> {
    const action = requireValue("underlyingResourceAction", params.underlyingResourceAction);
    await this.request<undefined>("DELETE", this.computePath(params), { underlyingResourceAction: action });
  }

  /** Gets a compute definition by its name. */
  async getCompute(params: ComputeScope): Promise<ComputeResource | undefined> {
    return this.request<ComputeResource | undefined>("GET", this.computePath(params), {});
  }

  /** Updates properties of a compute. */
  async updateCompute(params: ComputeScope & { body: ClusterUpdateParameters }): Promise<ComputeResource | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ComputeResource | undefined>("PATCH", this.computePath(params), {}, params.body);
  }

  /** Creates or updates compute. This call overwrites a compute if it exists. */
  async createOrUpdateCompute(params: ComputeScope & { body: ComputeResource }): Promise<ComputeResource | undefined> {
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<ComputeResource | undefined>("PUT", this.computePath(params), {}, params.body);
  }

  /** Gets secrets related to Machine Learning compute. */
  async listComputeKeys(params: ComputeScope): Promise<ComputeSecrets | undefined> {
    return this.request<ComputeSecrets | undefined>("POST", `${this.computePath(params)}/listKeys`, {});
  }

  /** Gets the details of all compute nodes in the compute. */
  async listComputeNodes(params: ComputeScope): Promise<AmlComputeNodesInformation | undefined> {
    return this.request<AmlComputeNodesInformation | undefined>("POST", `${this.computePath(params)}/listNodes`, {});
  }

  /** Lists all enabled features for a workspace. */
  async listWorkspaceFeatures(params: WorkspaceScope): Promise<ListAmlUserFeatureResult | undefined> {
    return this.request<ListAmlUserFeatureResult | undefined>("GET", `${this.workspacePath(params)}/features`, {});
  }

  /** Lists all the keys associated with this workspace. */
  async listWorkspaceKeys(params: WorkspaceScope): Promise<ListWorkspaceKeysResult | undefined> {
    return this.request<ListWorkspaceKeysResult | undefined>("POST", `${this.workspacePath(params)}/listKeys`, {});
  }

  /** Resync all the keys associated with this workspace. */
  async resyncWorkspaceKeys(params: WorkspaceScope): Promise<void> {
    await this.request<undefined>("POST", `${this.workspacePath(params)}/resyncKeys`, {});
  }
}

export function createClient(options: ClientOptions = {}): MachineLearningClient {
  return new MachineLearningClient(options);
}
