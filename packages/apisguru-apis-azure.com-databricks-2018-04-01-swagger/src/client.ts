/**
 * Zero-dependency TypeScript SDK for the Azure Databricks resource provider
 * (`apisguru-apis-azure.com-databricks-2018-04-01-swagger`).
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
    path: "/providers/Microsoft.Databricks/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Databricks/workspaces",
    operationId: "Workspaces_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces",
    operationId: "Workspaces_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}",
    operationId: "Workspaces_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}",
    operationId: "Workspaces_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}",
    operationId: "Workspaces_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}",
    operationId: "Workspaces_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning status of a workspace. */
export type ProvisioningState =
  | "Accepted"
  | "Running"
  | "Ready"
  | "Creating"
  | "Created"
  | "Deleting"
  | "Deleted"
  | "Canceled"
  | "Failed"
  | "Succeeded"
  | "Updating";

/** Parameter value kind accepted by a workspace custom parameter. */
export type WorkspaceCustomParameterType = "Bool" | "Object" | "String";

/** The object that represents an ARM operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** REST API operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: OperationDisplay;
}

/** Result of the request to list resource provider operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** The core properties of ARM resources. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** SKU for the workspace resource. */
export interface Sku {
  readonly name: string;
  readonly tier?: string;
}

/** The workspace provider authorization. */
export interface WorkspaceProviderAuthorization {
  readonly principalId: string;
  readonly roleDefinitionId: string;
}

/** A custom string parameter used for cluster creation. */
export interface WorkspaceCustomStringParameter {
  readonly type?: WorkspaceCustomParameterType;
  readonly value: string;
}

/** A custom boolean parameter used for cluster creation. */
export interface WorkspaceCustomBooleanParameter {
  readonly type?: WorkspaceCustomParameterType;
  readonly value: boolean;
}

/** A custom object parameter used for cluster creation. */
export interface WorkspaceCustomObjectParameter {
  readonly type?: WorkspaceCustomParameterType;
  readonly value: Record<string, unknown>;
}

/** Custom parameters used for cluster creation. */
export interface WorkspaceCustomParameters {
  readonly amlWorkspaceId?: WorkspaceCustomStringParameter;
  readonly customPrivateSubnetName?: WorkspaceCustomStringParameter;
  readonly customPublicSubnetName?: WorkspaceCustomStringParameter;
  readonly customVirtualNetworkId?: WorkspaceCustomStringParameter;
  readonly enableNoPublicIp?: WorkspaceCustomBooleanParameter;
  readonly loadBalancerBackendPoolName?: WorkspaceCustomStringParameter;
  readonly loadBalancerId?: WorkspaceCustomStringParameter;
  readonly relayNamespaceName?: WorkspaceCustomStringParameter;
  readonly resourceTags?: WorkspaceCustomObjectParameter;
  readonly storageAccountName?: WorkspaceCustomStringParameter;
  readonly storageAccountSkuName?: WorkspaceCustomStringParameter;
  readonly vnetAddressPrefix?: WorkspaceCustomStringParameter;
}

/** The workspace properties. */
export interface WorkspaceProperties {
  readonly managedResourceGroupId: string;
  readonly authorizations?: readonly WorkspaceProviderAuthorization[];
  readonly parameters?: WorkspaceCustomParameters;
  readonly provisioningState?: ProvisioningState;
  readonly uiDefinitionUri?: string;
}

/** Information about a Databricks workspace. */
export interface Workspace {
  readonly location: string;
  readonly tags?: Record<string, string>;
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties: WorkspaceProperties;
  readonly sku?: Sku;
}

/** An update to a workspace. */
export interface WorkspaceUpdate {
  readonly tags?: Record<string, string>;
}

/** List of workspaces. */
export interface WorkspaceListResult {
  readonly value?: readonly Workspace[];
  readonly nextLink?: string;
}

/** Error details returned by the resource provider. */
export interface ErrorDetail {
  readonly code: string;
  readonly message: string;
  readonly target?: string;
}

/** The code and message for an error. */
export interface ErrorInfo {
  readonly code: string;
  readonly message: string;
  readonly details?: readonly ErrorDetail[];
  readonly innererror?: string;
}

/** Contains details when the response code indicates an error. */
export interface ErrorResponse {
  readonly error: ErrorInfo;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Common path/query parameters shared by every operation. */
export interface CommonParams {
  /** The API version to use for this operation (default `2018-04-01`). */
  readonly apiVersion?: string;
}

/** Parameters identifying a subscription. */
export interface SubscriptionParams extends CommonParams {
  /** The ID of the target subscription. */
  readonly subscriptionId: string;
}

/** Parameters identifying a resource group within a subscription. */
export interface ResourceGroupParams extends SubscriptionParams {
  /** The name of the resource group. The name is case insensitive. */
  readonly resourceGroupName: string;
}

/** Parameters identifying a single Databricks workspace. */
export interface WorkspaceParams extends ResourceGroupParams {
  /** The name of the workspace. */
  readonly workspaceName: string;
}

/** Constructor options for {@link DatabricksClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  readonly baseUrl?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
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
const DEFAULT_API_VERSION = "2018-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const WORKSPACE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces/{workspaceName}";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeURIComponent(value);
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
 * Typed client for the Azure Databricks resource provider API.
 *
 * @example
 * const client = new DatabricksClient();
 * const operations = await client.listOperations();
 */
export class DatabricksClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /providers/Microsoft.Databricks/operations` — list resource provider operations. */
  async listOperations(
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Databricks/operations",
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Databricks/workspaces`. */
  async listWorkspacesBySubscription(
    params: SubscriptionParams,
    options: RequestOptions = {}
  ): Promise<WorkspaceListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Databricks/workspaces", {
      subscriptionId: params.subscriptionId,
    });
    return this.request<WorkspaceListResult>(
      "GET",
      path,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces`. */
  async listWorkspacesByResourceGroup(
    params: ResourceGroupParams,
    options: RequestOptions = {}
  ): Promise<WorkspaceListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Databricks/workspaces",
      { subscriptionId: params.subscriptionId, resourceGroupName: params.resourceGroupName }
    );
    return this.request<WorkspaceListResult>(
      "GET",
      path,
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `GET .../workspaces/{workspaceName}` — get one workspace. */
  async getWorkspace(params: WorkspaceParams, options: RequestOptions = {}): Promise<Workspace> {
    return this.request<Workspace>(
      "GET",
      this.workspacePath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  /** `PUT .../workspaces/{workspaceName}` — create or update a workspace. */
  async createOrUpdateWorkspace(
    params: WorkspaceParams,
    body: Workspace,
    options: RequestOptions = {}
  ): Promise<Workspace> {
    return this.request<Workspace>(
      "PUT",
      this.workspacePath(params),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `PATCH .../workspaces/{workspaceName}` — update workspace tags. */
  async updateWorkspace(
    params: WorkspaceParams,
    body: WorkspaceUpdate,
    options: RequestOptions = {}
  ): Promise<Workspace> {
    return this.request<Workspace>(
      "PATCH",
      this.workspacePath(params),
      this.versionQuery(params.apiVersion),
      body,
      options
    );
  }

  /** `DELETE .../workspaces/{workspaceName}` — delete a workspace. */
  async deleteWorkspace(params: WorkspaceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<void>(
      "DELETE",
      this.workspacePath(params),
      this.versionQuery(params.apiVersion),
      undefined,
      options
    );
  }

  private versionQuery(apiVersion?: string): Record<string, QueryValue> {
    return { "api-version": apiVersion ?? DEFAULT_API_VERSION };
  }

  private workspacePath(params: WorkspaceParams): string {
    return fillPath(WORKSPACE_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      workspaceName: params.workspaceName,
    });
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

/** Convenience factory mirroring `new DatabricksClient(options)`. */
export function createClient(options: ClientOptions = {}): DatabricksClient {
  return new DatabricksClient(options);
}
