/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Workspaces
 * Resource Provider (`apisguru-apis-azure.com-machinelearningservices-machinelearningservices-2018-03-01-preview`).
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
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}",
    operationId: "MachineLearningCompute_SystemUpdate",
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

/** Provisioning state of a workspace or compute. */
export type ProvisioningState =
  | "Unknown"
  | "Updating"
  | "Creating"
  | "Deleting"
  | "Succeeded"
  | "Failed"
  | "Canceled";

/** The type of compute. */
export type ComputeType = "AKS" | "BatchAI" | "DataFactory" | "VirtualMachine" | "HDInsight";

/** Identity for the resource. */
export interface Identity {
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly type?: "SystemAssigned";
}

/** Azure Resource Manager resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly identity?: Identity;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** The properties of a machine learning workspace. */
export interface WorkspaceProperties {
  readonly applicationInsights?: string;
  readonly batchaiWorkspace?: string;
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

/** The parameters for updating the properties of a machine learning workspace. */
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

/** Machine Learning compute object. */
export interface Compute {
  readonly computeLocation?: string;
  readonly computeType?: ComputeType;
  readonly createdOn?: string;
  readonly description?: string;
  readonly modifiedOn?: string;
  readonly provisioningErrors?: readonly MachineLearningServiceError[];
  readonly provisioningState?: ProvisioningState;
  readonly resourceId?: string;
}

/** Machine Learning compute object wrapped into ARM resource envelope. */
export interface ComputeResource extends Resource {
  readonly properties?: Compute;
}

/** Paginated list of Machine Learning compute objects wrapped in ARM resource envelope. */
export interface PaginatedComputeResourcesList {
  readonly nextLink?: string;
  readonly value?: readonly ComputeResource[];
}

/** Secrets related to a Machine Learning compute. */
export interface ComputeSecrets {
  readonly computeType: ComputeType;
}

/** Secrets related to a Machine Learning compute based on AKS. */
export interface AksComputeSecrets extends ComputeSecrets {
  readonly adminKubeConfig?: string;
  readonly imagePullSecretName?: string;
  readonly userKubeConfig?: string;
}

/** Admin credentials for virtual machine. */
export interface VirtualMachineSshCredentials {
  readonly password?: string;
  readonly privateKeyData?: string;
  readonly publicKeyData?: string;
  readonly username?: string;
}

/** Secrets related to a Machine Learning compute based on Virtual Machines. */
export interface VirtualMachineSecrets extends ComputeSecrets {
  readonly administratorAccount?: VirtualMachineSshCredentials;
}

/** Password entry of the container registry credentials. */
export interface Password {
  readonly name?: string;
  readonly value?: string;
}

/** Container registry credentials of a workspace. */
export interface RegistryListCredentialsResult {
  readonly location?: string;
  readonly passwords?: readonly Password[];
  readonly username?: string;
}

/** The keys of a machine learning workspace. */
export interface ListWorkspaceKeysResult {
  readonly appInsightsInstrumentationKey?: string;
  readonly containerRegistryCredentials?: RegistryListCredentialsResult;
  readonly userStorageKey?: string;
  readonly userStorageResourceId?: string;
}

/** Error detail information. */
export interface ErrorDetail {
  readonly code: string;
  readonly message: string;
}

/** Error response information. */
export interface ErrorResponse {
  readonly code: string;
  readonly details?: readonly ErrorDetail[];
  readonly message: string;
}

/** Wrapper for error response to follow ARM guidelines. */
export interface MachineLearningServiceError {
  readonly error?: ErrorResponse;
}

/** Azure Machine Learning workspace REST API operation. */
export interface Operation {
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** An array of operations supported by the resource provider. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Options accepted by subscription-scoped workspace listing. */
export interface WorkspacesListBySubscriptionParams {
  subscriptionId: string;
  skiptoken?: string;
  apiVersion?: string;
}

/** Options accepted by resource-group-scoped workspace listing. */
export interface WorkspacesListByResourceGroupParams {
  subscriptionId: string;
  resourceGroupName: string;
  skiptoken?: string;
  apiVersion?: string;
}

/** Options identifying one workspace. */
export interface WorkspaceParams {
  subscriptionId: string;
  resourceGroupName: string;
  workspaceName: string;
  apiVersion?: string;
}

/** Options accepted by `MachineLearningCompute_ListByWorkspace`. */
export interface ComputesListParams extends WorkspaceParams {
  skiptoken?: string;
}

/** Options identifying one compute. */
export interface ComputeParams extends WorkspaceParams {
  computeName: string;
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
const DEFAULT_API_VERSION = "2018-03-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const WORKSPACES_SEGMENT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * const workspaces = await client.workspacesListBySubscription({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.MachineLearningServices/operations` — list all available operations. */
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

  /** `GET /subscriptions/{subscriptionId}/providers/.../workspaces` — list workspaces in a subscription. */
  async workspacesListBySubscription(
    params: WorkspacesListBySubscriptionParams,
    options: RequestOptions = {}
  ): Promise<WorkspaceListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      "/providers/Microsoft.MachineLearningServices/workspaces";
    return this.request<WorkspaceListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $skiptoken: params.skiptoken },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/.../workspaces`. */
  async workspacesListByResourceGroup(
    params: WorkspacesListByResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<WorkspaceListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.MachineLearningServices/workspaces";
    return this.request<WorkspaceListResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $skiptoken: params.skiptoken },
      undefined,
      options
    );
  }

  /** `DELETE .../workspaces/{workspaceName}` — delete a machine learning workspace. */
  async workspacesDelete(params: WorkspaceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.workspacePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../workspaces/{workspaceName}` — get the properties of a workspace. */
  async workspacesGet(params: WorkspaceParams, options: RequestOptions = {}): Promise<Workspace> {
    return this.request<Workspace>(
      "GET",
      this.workspacePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PATCH .../workspaces/{workspaceName}` — update a workspace with the given parameters. */
  async workspacesUpdate(
    params: WorkspaceParams & { body: WorkspaceUpdateParameters },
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

  /** `PUT .../workspaces/{workspaceName}` — create or update a workspace. */
  async workspacesCreateOrUpdate(
    params: WorkspaceParams & { body: Workspace },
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

  /** `GET .../workspaces/{workspaceName}/computes` — list computes in a workspace. */
  async machineLearningComputeListByWorkspace(
    params: ComputesListParams,
    options: RequestOptions = {}
  ): Promise<PaginatedComputeResourcesList> {
    return this.request<PaginatedComputeResourcesList>(
      "GET",
      `${this.workspacePath(params)}/computes`,
      { "api-version": params.apiVersion ?? this.apiVersion, $skiptoken: params.skiptoken },
      undefined,
      options
    );
  }

  /** `DELETE .../computes/{computeName}` — delete the specified compute. */
  async machineLearningComputeDelete(params: ComputeParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      this.computePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../computes/{computeName}` — get a compute definition by name. */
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

  /** `POST .../computes/{computeName}` — system update on a machine learning compute. */
  async machineLearningComputeSystemUpdate(
    params: ComputeParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "POST",
      this.computePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../computes/{computeName}` — create or update a compute. */
  async machineLearningComputeCreateOrUpdate(
    params: ComputeParams & { body: ComputeResource },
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

  /** `POST .../computes/{computeName}/listKeys` — list the secrets of a compute. */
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

  /** `POST .../workspaces/{workspaceName}/listKeys` — list the keys of a workspace. */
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

  /** `POST .../workspaces/{workspaceName}/resyncKeys` — resync the keys of a workspace. */
  async workspacesResyncKeys(params: WorkspaceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "POST",
      `${this.workspacePath(params)}/resyncKeys`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private workspacePath(params: WorkspaceParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.MachineLearningServices/workspaces/${encodeSegment(params.workspaceName, "workspaceName")}`;
  }

  private computePath(params: ComputeParams): string {
    return `${this.workspacePath(params)}/computes/${encodeSegment(params.computeName, "computeName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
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
