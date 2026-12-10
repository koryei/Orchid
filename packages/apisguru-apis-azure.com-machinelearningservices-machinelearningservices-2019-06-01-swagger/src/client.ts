/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Workspaces API
 * (`2019-06-01`), generated from
 * `specs/valid/apisguru-apis-azure.com-machinelearningservices-machinelearningservices-2019-06-01-swagger.json`.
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
    method: "GET",
    path: "/providers/Microsoft.MachineLearningServices/operations",
    operationId: "Operations_List",
  },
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A JSON object payload or response body. */
export type JsonObject = Record<string, unknown>;

/** ARM envelope shared by every resource returned by this API. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** A page of results with an optional continuation link. */
export interface Page<T> {
  readonly value?: T[];
  readonly nextLink?: string;
}

/** Properties of an Azure Machine Learning workspace. */
export interface WorkspaceProperties {
  readonly applicationInsights?: string;
  readonly containerRegistry?: string;
  readonly creationTime?: string;
  readonly description?: string;
  readonly discoveryUrl?: string;
  readonly friendlyName?: string;
  readonly keyVault?: string;
  readonly provisioningState?: string;
  readonly storageAccount?: string;
  readonly workspaceId?: string;
}

/** An Azure Machine Learning workspace. */
export interface Workspace extends Resource {
  readonly properties?: WorkspaceProperties;
}

/** Parameters for updating a workspace. */
export interface WorkspaceUpdateParameters {
  readonly properties?: { description?: string; friendlyName?: string };
  readonly tags?: Record<string, string>;
}

/** Machine Learning compute object wrapped in an ARM resource envelope. */
export interface ComputeResource extends Resource {
  readonly properties?: {
    readonly computeType?: string;
    readonly computeLocation?: string;
    readonly createdOn?: string;
    readonly modifiedOn?: string;
    readonly description?: string;
    readonly provisioningState?: string;
    readonly resourceId?: string;
    readonly properties?: JsonObject;
  };
}

/** Scale settings for an AML compute. */
export interface ScaleSettings {
  readonly maxNodeCount: number;
  readonly minNodeCount?: number;
  readonly nodeIdleTimeBeforeScaleDown?: string;
}

/** Update payload for a compute. */
export interface ClusterUpdateParameters {
  readonly properties?: { scaleSettings?: ScaleSettings };
}

/** A quota assigned to a resource. */
export interface ResourceQuota {
  readonly id?: string;
  readonly limit?: number;
  readonly type?: string;
  readonly unit?: string;
  readonly name?: { value?: string; localizedValue?: string };
}

/** A resource usage record. */
export interface Usage {
  readonly currentValue?: number;
  readonly id?: string;
  readonly limit?: number;
  readonly type?: string;
  readonly unit?: string;
  readonly name?: { value?: string; localizedValue?: string };
}

/** A VM size supported by AmlCompute. */
export interface VirtualMachineSize {
  readonly name?: string;
  readonly family?: string;
  readonly vCPUs?: number;
  readonly gpus?: number;
  readonly memoryGB?: number;
  readonly maxResourceVolumeMB?: number;
  readonly osVhdSizeMB?: number;
  readonly premiumIO?: boolean;
  readonly lowPriorityCapable?: boolean;
}

/** Quota update payload. */
export interface QuotaUpdateParameters {
  readonly value?: readonly {
    id?: string;
    limit?: number;
    type?: string;
    unit?: string;
  }[];
}

/** Result of a quota update. */
export interface UpdateWorkspaceQuotas {
  readonly id?: string;
  readonly limit?: number;
  readonly status?: string;
  readonly type?: string;
  readonly unit?: string;
}

/** Secrets associated with a compute. */
export interface ComputeSecrets extends JsonObject {
  readonly computeType?: string;
}

/** Workspace keys (storage, app insights, container registry). */
export interface ListWorkspaceKeysResult {
  readonly appInsightsInstrumentationKey?: string;
  readonly containerRegistryCredentials?: {
    readonly location?: string;
    readonly username?: string;
    readonly passwords?: readonly { name?: string; value?: string }[];
  };
  readonly userStorageKey?: string;
  readonly userStorageResourceId?: string;
}

/** Compute node details of an AmlCompute. */
export interface AmlComputeNodesInformation {
  readonly computeType?: string;
  readonly nextLink?: string;
  readonly nodes?: readonly {
    nodeId?: string;
    nodeState?: string;
    port?: number;
    privateIpAddress?: string;
    publicIpAddress?: string;
    runId?: string;
  }[];
}

/** A single operation supported by the resource provider. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
}

/** Subscription-scoped parameters. */
export interface ScopeParams {
  /** Overrides the client-level subscription id. */
  subscriptionId?: string;
  /** Overrides the client-level `api-version`. */
  apiVersion?: string;
}

/** Location-scoped parameters. */
export interface LocationParams extends ScopeParams {
  location: string;
}

/** Workspace-scoped parameters. */
export interface WorkspaceParams extends ScopeParams {
  resourceGroupName: string;
  workspaceName: string;
}

/** Compute-scoped parameters. */
export interface ComputeParams extends WorkspaceParams {
  computeName: string;
}

/** Parameters for the workspace list operations. */
export interface ListWorkspacesParams extends ScopeParams {
  /** Continuation token (`$skiptoken`). */
  skipToken?: string;
}

/** Parameters for `Usages_List`. */
export interface ListUsagesParams extends LocationParams {
  expandChildren?: string;
}

/** Parameters for `MachineLearningCompute_Delete`. */
export interface DeleteComputeParams extends ComputeParams {
  underlyingResourceAction: "Delete" | "Detach";
}

/** Parameters for `MachineLearningCompute_ListByWorkspace`. */
export interface ListComputesParams extends WorkspaceParams {
  skipToken?: string;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Default Azure subscription id used when a call omits it. */
  subscriptionId?: string;
  /** Default `api-version` (defaults to `2019-06-01`). */
  apiVersion?: string;
  /** Bearer token for the `azure_auth` OAuth2 security scheme. */
  token?: string;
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
const DEFAULT_API_VERSION = "2019-06-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

function encode(value: string): string {
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure Machine Learning Workspaces API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, token });
 * const page = await client.workspacesListBySubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  // ------------------------------------------------------------------ paths

  /** Resolve the subscription-scoped location path template. */
  private locationPath(subscriptionId: string, location: string, suffix: string): string {
    return `/subscriptions/${encode(subscriptionId)}/providers/Microsoft.MachineLearningServices/locations/${encode(location)}${suffix}`;
  }

  /** Resolve the subscription-scoped workspaces collection path template. */
  private subscriptionWorkspacesPath(subscriptionId: string): string {
    return `/subscriptions/${encode(subscriptionId)}/providers/Microsoft.MachineLearningServices/workspaces`;
  }

  /** Resolve the resource-group-scoped workspaces collection path template. */
  private workspacesPath(subscriptionId: string, resourceGroupName: string): string {
    return `/subscriptions/${encode(subscriptionId)}/resourceGroups/${encode(resourceGroupName)}/providers/Microsoft.MachineLearningServices/workspaces`;
  }

  /** Resolve the single workspace path template. */
  private workspacePath(params: WorkspaceParams): string {
    const base = this.workspacesPath(this.sub(params.subscriptionId), params.resourceGroupName);
    return `${base}/${encode(params.workspaceName)}`;
  }

  /** Resolve the single compute path template. */
  private computePath(params: ComputeParams): string {
    return `${this.workspacePath(params)}/computes/${encode(params.computeName)}`;
  }

  // ------------------------------------------------------------- operations

  /** `GET /providers/Microsoft.MachineLearningServices/operations` */
  operationsList(params: ScopeParams = {}, options: RequestOptions = {}): Promise<Page<Operation>> {
    return this.request("GET", "/providers/Microsoft.MachineLearningServices/operations", {
      query: { "api-version": this.version(params.apiVersion) },
      options,
    });
  }

  /** `GET .../locations/{location}/Quotas` */
  quotasList(params: LocationParams, options: RequestOptions = {}): Promise<Page<ResourceQuota>> {
    const path = this.locationPath(this.sub(params.subscriptionId), params.location, "/Quotas");
    return this.request("GET", path, {
      query: { "api-version": this.version(params.apiVersion) },
      options,
    });
  }

  /** `POST .../locations/{location}/updateQuotas` */
  quotasUpdate(
    params: LocationParams,
    body: QuotaUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Page<UpdateWorkspaceQuotas>> {
    const path = this.locationPath(this.sub(params.subscriptionId), params.location, "/updateQuotas");
    return this.request("POST", path, {
      query: { "api-version": this.version(params.apiVersion) },
      body,
      options,
    });
  }

  /** `GET .../locations/{location}/usages` */
  usagesList(params: ListUsagesParams, options: RequestOptions = {}): Promise<Page<Usage>> {
    const path = this.locationPath(this.sub(params.subscriptionId), params.location, "/usages");
    return this.request("GET", path, {
      query: { "api-version": this.version(params.apiVersion), expandChildren: params.expandChildren },
      options,
    });
  }

  /** `GET .../locations/{location}/vmSizes` */
  virtualMachineSizesList(
    params: LocationParams,
    options: RequestOptions = {}
  ): Promise<{ amlCompute?: VirtualMachineSize[] }> {
    const path = this.locationPath(this.sub(params.subscriptionId), params.location, "/vmSizes");
    return this.request("GET", path, {
      query: { "api-version": this.version(params.apiVersion) },
      options,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../workspaces` */
  workspacesListBySubscription(
    params: ListWorkspacesParams = {},
    options: RequestOptions = {}
  ): Promise<Page<Workspace>> {
    const path = this.subscriptionWorkspacesPath(this.sub(params.subscriptionId));
    return this.request("GET", path, {
      query: { "api-version": this.version(params.apiVersion), $skiptoken: params.skipToken },
      options,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/.../workspaces` */
  workspacesListByResourceGroup(
    params: ListWorkspacesParams & { resourceGroupName: string },
    options: RequestOptions = {}
  ): Promise<Page<Workspace>> {
    const path = this.workspacesPath(this.sub(params.subscriptionId), params.resourceGroupName);
    return this.request("GET", path, {
      query: { "api-version": this.version(params.apiVersion), $skiptoken: params.skipToken },
      options,
    });
  }

  /** `DELETE .../workspaces/{workspaceName}` */
  workspacesDelete(params: WorkspaceParams, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", this.workspacePath(params), {
      query: { "api-version": this.version(params.apiVersion) },
      options,
    });
  }

  /** `GET .../workspaces/{workspaceName}` */
  workspacesGet(params: WorkspaceParams, options: RequestOptions = {}): Promise<Workspace> {
    return this.request("GET", this.workspacePath(params), {
      query: { "api-version": this.version(params.apiVersion) },
      options,
    });
  }

  /** `PATCH .../workspaces/{workspaceName}` */
  workspacesUpdate(
    params: WorkspaceParams,
    body: WorkspaceUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Workspace> {
    return this.request("PATCH", this.workspacePath(params), {
      query: { "api-version": this.version(params.apiVersion) },
      body,
      options,
    });
  }

  /** `PUT .../workspaces/{workspaceName}` */
  workspacesCreateOrUpdate(
    params: WorkspaceParams,
    body: Workspace,
    options: RequestOptions = {}
  ): Promise<Workspace> {
    return this.request("PUT", this.workspacePath(params), {
      query: { "api-version": this.version(params.apiVersion) },
      body,
      options,
    });
  }

  /** `GET .../workspaces/{workspaceName}/computes` */
  machineLearningComputeListByWorkspace(
    params: ListComputesParams,
    options: RequestOptions = {}
  ): Promise<Page<ComputeResource>> {
    return this.request("GET", `${this.workspacePath(params)}/computes`, {
      query: { "api-version": this.version(params.apiVersion), $skiptoken: params.skipToken },
      options,
    });
  }

  /** `DELETE .../computes/{computeName}` */
  machineLearningComputeDelete(params: DeleteComputeParams, options: RequestOptions = {}): Promise<void> {
    return this.request("DELETE", this.computePath(params), {
      query: {
        "api-version": this.version(params.apiVersion),
        underlyingResourceAction: params.underlyingResourceAction,
      },
      options,
    });
  }

  /** `GET .../computes/{computeName}` */
  machineLearningComputeGet(params: ComputeParams, options: RequestOptions = {}): Promise<ComputeResource> {
    return this.request("GET", this.computePath(params), {
      query: { "api-version": this.version(params.apiVersion) },
      options,
    });
  }

  /** `PATCH .../computes/{computeName}` */
  machineLearningComputeUpdate(
    params: ComputeParams,
    body: ClusterUpdateParameters,
    options: RequestOptions = {}
  ): Promise<ComputeResource> {
    return this.request("PATCH", this.computePath(params), {
      query: { "api-version": this.version(params.apiVersion) },
      body,
      options,
    });
  }

  /** `PUT .../computes/{computeName}` */
  machineLearningComputeCreateOrUpdate(
    params: ComputeParams,
    body: ComputeResource,
    options: RequestOptions = {}
  ): Promise<ComputeResource> {
    return this.request("PUT", this.computePath(params), {
      query: { "api-version": this.version(params.apiVersion) },
      body,
      options,
    });
  }

  /** `POST .../computes/{computeName}/listKeys` */
  machineLearningComputeListKeys(params: ComputeParams, options: RequestOptions = {}): Promise<ComputeSecrets> {
    return this.request("POST", `${this.computePath(params)}/listKeys`, {
      query: { "api-version": this.version(params.apiVersion) },
      options,
    });
  }

  /** `POST .../computes/{computeName}/listNodes` */
  machineLearningComputeListNodes(
    params: ComputeParams,
    options: RequestOptions = {}
  ): Promise<AmlComputeNodesInformation> {
    return this.request("POST", `${this.computePath(params)}/listNodes`, {
      query: { "api-version": this.version(params.apiVersion) },
      options,
    });
  }

  /** `POST .../workspaces/{workspaceName}/listKeys` */
  workspacesListKeys(params: WorkspaceParams, options: RequestOptions = {}): Promise<ListWorkspaceKeysResult> {
    return this.request("POST", `${this.workspacePath(params)}/listKeys`, {
      query: { "api-version": this.version(params.apiVersion) },
      options,
    });
  }

  /** `POST .../workspaces/{workspaceName}/resyncKeys` */
  workspacesResyncKeys(params: WorkspaceParams, options: RequestOptions = {}): Promise<void> {
    return this.request("POST", `${this.workspacePath(params)}/resyncKeys`, {
      query: { "api-version": this.version(params.apiVersion) },
      options,
    });
  }

  // ---------------------------------------------------------------- helpers

  private version(override?: string): string {
    return override ?? this.apiVersion;
  }

  private sub(override?: string): string {
    const value = override ?? this.subscriptionId;
    if (!value) {
      throw new Error("Missing subscriptionId (pass it to the constructor or the call)");
    }
    return value;
  }

  /** Build a same-origin URL for a resolved endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/^[a-z][a-z0-9+.-]*:/i.test(path) || path.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  private async request<T>(
    method: string,
    path: string,
    init: { query: Record<string, QueryValue>; body?: unknown; options: RequestOptions }
  ): Promise<T> {
    const url = this.buildUrl(path, init.query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        let payload: string | undefined;
        if (init.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(init.body);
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
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        init.options.signal?.removeEventListener("abort", forwardAbort);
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
