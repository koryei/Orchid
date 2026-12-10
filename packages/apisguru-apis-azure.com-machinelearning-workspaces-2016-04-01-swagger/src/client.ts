/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning Workspaces
 * management API (`2016-04-01`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS_PATH = "/providers/Microsoft.MachineLearning/operations";
const WORKSPACES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearning/workspaces";
const RESOURCE_GROUP_WORKSPACES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/workspaces";
const WORKSPACE_PATH = `${RESOURCE_GROUP_WORKSPACES_PATH}/{workspaceName}`;
const LIST_WORKSPACE_KEYS_PATH = `${WORKSPACE_PATH}/listWorkspaceKeys`;
const RESYNC_STORAGE_KEYS_PATH = `${WORKSPACE_PATH}/resyncStorageKeys`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
  { method: "GET", path: WORKSPACES_PATH, operationId: "Workspaces_List" },
  {
    method: "GET",
    path: RESOURCE_GROUP_WORKSPACES_PATH,
    operationId: "Workspaces_ListByResourceGroup",
  },
  { method: "DELETE", path: WORKSPACE_PATH, operationId: "Workspaces_Delete" },
  { method: "GET", path: WORKSPACE_PATH, operationId: "Workspaces_Get" },
  { method: "PATCH", path: WORKSPACE_PATH, operationId: "Workspaces_Update" },
  { method: "PUT", path: WORKSPACE_PATH, operationId: "Workspaces_CreateOrUpdate" },
  { method: "POST", path: LIST_WORKSPACE_KEYS_PATH, operationId: "Workspaces_ListWorkspaceKeys" },
  { method: "POST", path: RESYNC_STORAGE_KEYS_PATH, operationId: "Workspaces_ResyncStorageKeys" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The current state of a workspace resource. */
export type WorkspaceState =
  | "Deleted"
  | "Enabled"
  | "Disabled"
  | "Migrated"
  | "Updated"
  | "Registered"
  | "Unregistered";

/** The type of a workspace. */
export type WorkspaceType = "Production" | "Free" | "Anonymous" | "PaidStandard" | "PaidPremium";

/** The error response sent when an operation fails. */
export interface ErrorResponse {
  /** Error code. */
  readonly code?: string;
  /** Error message. */
  readonly message?: string;
}

/** Display metadata of an Azure Machine Learning Studio operation. */
export interface OperationDisplay {
  /** The description for the operation. */
  readonly description?: string;
  /** The operation that users can perform. */
  readonly operation?: string;
  /** The resource provider name: Microsoft.MachineLearning. */
  readonly provider?: string;
  /** The resource on which the operation is performed. */
  readonly resource?: string;
}

/** Azure Machine Learning Studio REST API operation. */
export interface Operation {
  /** Display name of the operation. */
  readonly display?: OperationDisplay;
  /** Operation name: {provider}/{resource}/{operation}. */
  readonly name?: string;
}

/** An array of operations supported by the resource provider. */
export interface OperationListResult {
  /** List of AML Studio operations supported by the AML Studio resource provider. */
  readonly value?: readonly Operation[];
}

/** A base Azure resource. */
export interface Resource {
  /** The resource ID. */
  readonly id?: string;
  /** The location of the resource. */
  readonly location: string;
  /** The name of the resource. */
  readonly name?: string;
  /** The tags of the resource. */
  readonly tags?: Record<string, string>;
  /** The type of the resource. */
  readonly type?: string;
}

/** The properties of a machine learning workspace. */
export interface WorkspaceProperties {
  /** The creation time for this workspace resource. */
  readonly creationTime?: string;
  /** The key vault identifier used for encrypted workspaces. */
  readonly keyVaultIdentifierId?: string;
  /** The email id of the owner for this workspace. */
  readonly ownerEmail?: string;
  /** The regional endpoint for the machine learning studio service hosting this workspace. */
  readonly studioEndpoint?: string;
  /** The fully qualified arm id of the storage account associated with this workspace. */
  readonly userStorageAccountId?: string;
  /** The immutable id associated with this workspace. */
  readonly workspaceId?: string;
  /** The current state of the workspace resource. */
  readonly workspaceState?: WorkspaceState;
  /** The type of this workspace. */
  readonly workspaceType?: WorkspaceType;
}

/** An object that represents a machine learning workspace. */
export interface Workspace extends Resource {
  /** The properties of the workspace. */
  readonly properties?: WorkspaceProperties;
}

/** The properties for updating a machine learning workspace. */
export interface WorkspacePropertiesUpdateParameters {
  /** The key vault identifier used for encrypted workspaces. */
  readonly keyVaultIdentifierId?: string;
  /** The current state of the workspace resource. */
  readonly workspaceState?: WorkspaceState;
}

/** The parameters for updating a machine learning workspace. */
export interface WorkspaceUpdateParameters {
  /** The updated properties. */
  readonly properties?: WorkspacePropertiesUpdateParameters;
  /** The resource tags for the machine learning workspace. */
  readonly tags?: Record<string, string>;
}

/** The result of a workspace list request. */
export interface WorkspaceListResult {
  /** The URI to request the next list of machine learning workspaces. */
  readonly nextLink?: string;
  /** The list of machine learning workspaces. */
  readonly value?: readonly Workspace[];
}

/** Workspace authorization keys for a workspace. */
export interface WorkspaceKeysResponse {
  /** Primary authorization key for this workspace. */
  readonly primaryToken?: string;
  /** Secondary authorization key for this workspace. */
  readonly secondaryToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to `2016-04-01`). */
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters of subscription-scoped operations. */
export interface SubscriptionParams extends CommonParams {
  /** The Microsoft Azure subscription ID. */
  subscriptionId: string;
}

/** Parameters of resource-group-scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  /** The name of the resource group the workspace belongs to. */
  resourceGroupName: string;
}

/** Parameters of workspace-scoped operations. */
export interface WorkspaceParams extends ResourceGroupParams {
  /** The name of the machine learning workspace. */
  workspaceName: string;
}

/** Parameters of `Workspaces_CreateOrUpdate`. */
export interface WorkspaceCreateParams extends WorkspaceParams {
  /** The parameters for creating or updating the workspace. */
  body: Workspace;
}

/** Parameters of `Workspaces_Update`. */
export interface WorkspaceUpdateParams extends WorkspaceParams {
  /** The parameters for updating the workspace. */
  body: WorkspaceUpdateParameters;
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
const DEFAULT_API_VERSION = "2016-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function decode<T>(text: string): T {
  if (text.trim().length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure Machine Learning Workspaces management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const { value } = await client.listWorkspaces({ subscriptionId });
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

  /** `GET /providers/Microsoft.MachineLearning/operations` — lists the available operations. */
  async listOperations(params: CommonParams = {}): Promise<OperationListResult> {
    return this.json<OperationListResult>("GET", OPERATIONS_PATH, params, undefined);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearning/workspaces` — lists workspaces in a subscription. */
  async listWorkspaces(params: SubscriptionParams): Promise<WorkspaceListResult> {
    return this.json<WorkspaceListResult>(
      "GET",
      this.subscriptionWorkspacesPath(params.subscriptionId),
      params,
      undefined
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/workspaces` — lists workspaces in a resource group. */
  async listWorkspacesByResourceGroup(params: ResourceGroupParams): Promise<WorkspaceListResult> {
    return this.json<WorkspaceListResult>(
      "GET",
      this.resourceGroupWorkspacesPath(params.subscriptionId, params.resourceGroupName),
      params,
      undefined
    );
  }

  /** `GET .../workspaces/{workspaceName}` — gets the properties of a workspace. */
  async getWorkspace(params: WorkspaceParams): Promise<Workspace> {
    return this.json<Workspace>("GET", this.workspacePath(params), params, undefined);
  }

  /** `PUT .../workspaces/{workspaceName}` — creates or updates a workspace. */
  async createOrUpdateWorkspace(params: WorkspaceCreateParams): Promise<Workspace> {
    return this.json<Workspace>("PUT", this.workspacePath(params), params, params.body);
  }

  /** `PATCH .../workspaces/{workspaceName}` — updates a workspace. */
  async updateWorkspace(params: WorkspaceUpdateParams): Promise<Workspace> {
    return this.json<Workspace>("PATCH", this.workspacePath(params), params, params.body);
  }

  /** `DELETE .../workspaces/{workspaceName}` — deletes a workspace. */
  async deleteWorkspace(params: WorkspaceParams): Promise<void> {
    return this.json<void>("DELETE", this.workspacePath(params), params, undefined);
  }

  /** `POST .../workspaces/{workspaceName}/listWorkspaceKeys` — lists the workspace authorization keys. */
  async listWorkspaceKeys(params: WorkspaceParams): Promise<WorkspaceKeysResponse> {
    return this.json<WorkspaceKeysResponse>(
      "POST",
      `${this.workspacePath(params)}/listWorkspaceKeys`,
      params,
      undefined
    );
  }

  /** `POST .../workspaces/{workspaceName}/resyncStorageKeys` — resyncs the workspace storage keys. */
  async resyncStorageKeys(params: WorkspaceParams): Promise<void> {
    return this.json<void>("POST", `${this.workspacePath(params)}/resyncStorageKeys`, params, undefined);
  }

  private subscriptionWorkspacesPath(subscriptionId: string): string {
    const segment = encodeSegment(subscriptionId, "subscriptionId");
    return `/subscriptions/${segment}/providers/Microsoft.MachineLearning/workspaces`;
  }

  private resourceGroupWorkspacesPath(subscriptionId: string, resourceGroupName: string): string {
    const subscription = encodeSegment(subscriptionId, "subscriptionId");
    const group = encodeSegment(resourceGroupName, "resourceGroupName");
    return `/subscriptions/${subscription}/resourceGroups/${group}/providers/Microsoft.MachineLearning/workspaces`;
  }

  private workspacePath(params: WorkspaceParams): string {
    const name = encodeSegment(params.workspaceName, "workspaceName");
    return `${this.resourceGroupWorkspacesPath(params.subscriptionId, params.resourceGroupName)}/${name}`;
  }

  private async json<T>(
    method: string,
    path: string,
    params: CommonParams,
    body: unknown
  ): Promise<T> {
    const response = await this.send(method, path, params, body);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    params: CommonParams,
    body: unknown
  ): Promise<Response> {
    const url = this.buildUrl(path, { "api-version": params.apiVersion ?? this.apiVersion });
    const signal = params.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
