/**
 * Zero-dependency TypeScript SDK for the Azure ML Team Account Management API
 * (`apisguru-apis-azure.com-machinelearningexperimentation-machinelearningexperimentation-2017`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const OPERATIONS_PATH = "/providers/Microsoft.MachineLearningExperimentation/operations";
const ACCOUNTS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningExperimentation/accounts";
const RG_ACCOUNTS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts";
const ACCOUNT_PATH = `${RG_ACCOUNTS_PATH}/{accountName}`;
const WORKSPACES_PATH = `${ACCOUNT_PATH}/workspaces`;
const WORKSPACE_PATH = `${WORKSPACES_PATH}/{workspaceName}`;
const PROJECTS_PATH = `${WORKSPACE_PATH}/projects`;
const PROJECT_PATH = `${PROJECTS_PATH}/{projectName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPERATIONS_PATH, operationId: "Operations_List" },
  { method: "GET", path: ACCOUNTS_PATH, operationId: "Accounts_List" },
  { method: "GET", path: RG_ACCOUNTS_PATH, operationId: "Accounts_ListByResourceGroup" },
  { method: "DELETE", path: ACCOUNT_PATH, operationId: "Accounts_Delete" },
  { method: "GET", path: ACCOUNT_PATH, operationId: "Accounts_Get" },
  { method: "PATCH", path: ACCOUNT_PATH, operationId: "Accounts_Update" },
  { method: "PUT", path: ACCOUNT_PATH, operationId: "Accounts_CreateOrUpdate" },
  { method: "GET", path: WORKSPACES_PATH, operationId: "Workspaces_ListByAccounts" },
  { method: "DELETE", path: WORKSPACE_PATH, operationId: "Workspaces_Delete" },
  { method: "GET", path: WORKSPACE_PATH, operationId: "Workspaces_Get" },
  { method: "PATCH", path: WORKSPACE_PATH, operationId: "Workspaces_Update" },
  { method: "PUT", path: WORKSPACE_PATH, operationId: "Workspaces_CreateOrUpdate" },
  { method: "GET", path: `${WORKSPACES_PATH}{workspaceName}/projects`, operationId: "Projects_ListByWorkspace" },
  { method: "DELETE", path: PROJECT_PATH, operationId: "Projects_Delete" },
  { method: "GET", path: PROJECT_PATH, operationId: "Projects_Get" },
  { method: "PATCH", path: PROJECT_PATH, operationId: "Projects_Update" },
  { method: "PUT", path: PROJECT_PATH, operationId: "Projects_CreateOrUpdate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** State of a resource being provisioned. */
export type ProvisioningState = "Creating" | "Succeeded" | "Updating" | "Deleting" | "Failed";

/** An Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Properties of a storage account used by a team account. */
export interface StorageAccountProperties {
  readonly storageAccountId: string;
  readonly accessKey: string;
}

/** Properties of a machine learning team account. */
export interface AccountProperties {
  readonly accountId?: string;
  readonly creationDate?: string;
  readonly description?: string;
  readonly discoveryUri?: string;
  readonly friendlyName?: string;
  readonly keyVaultId: string;
  readonly provisioningState?: ProvisioningState;
  readonly seats?: string;
  readonly storageAccount: StorageAccountProperties;
  readonly vsoAccountId: string;
}

/** An object that represents a machine learning team account. */
export interface Account extends Resource {
  readonly properties?: AccountProperties;
}

/** The result of a request to list machine learning team accounts. */
export interface AccountListResult {
  readonly nextLink?: string;
  readonly value?: readonly Account[];
}

/** The parameters for updating the properties of a machine learning team account. */
export interface AccountPropertiesUpdateParameters {
  readonly description?: string;
  readonly friendlyName?: string;
  readonly seats?: string;
  readonly storageAccountKey?: string;
}

/** The parameters for updating a machine learning team account. */
export interface AccountUpdateParameters {
  readonly properties?: AccountPropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** Properties of a machine learning team account workspace. */
export interface WorkspaceProperties {
  readonly accountId?: string;
  readonly creationDate?: string;
  readonly description?: string;
  readonly friendlyName: string;
  readonly provisioningState?: ProvisioningState;
  readonly workspaceId?: string;
}

/** An object that represents a machine learning team account workspace. */
export interface Workspace extends Resource {
  readonly properties?: WorkspaceProperties;
}

/** The result of a request to list machine learning team account workspaces. */
export interface WorkspaceListResult {
  readonly nextLink?: string;
  readonly value?: readonly Workspace[];
}

/** The parameters for updating the properties of a machine learning team account workspace. */
export interface WorkspacePropertiesUpdateParameters {
  readonly description?: string;
  readonly friendlyName?: string;
}

/** The parameters for updating a machine learning team account workspace. */
export interface WorkspaceUpdateParameters {
  readonly properties?: WorkspacePropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** Properties of a machine learning project. */
export interface ProjectProperties {
  readonly accountId?: string;
  readonly creationDate?: string;
  readonly description?: string;
  readonly friendlyName: string;
  readonly gitrepo?: string;
  readonly projectId?: string;
  readonly provisioningState?: ProvisioningState;
  readonly workspaceId?: string;
}

/** An object that represents a machine learning project. */
export interface Project extends Resource {
  readonly properties?: ProjectProperties;
}

/** The result of a request to list projects. */
export interface ProjectListResult {
  readonly nextLink?: string;
  readonly value?: readonly Project[];
}

/** The parameters for updating the properties of a project. */
export interface ProjectPropertiesUpdateParameters {
  readonly description?: string;
  readonly friendlyName?: string;
  readonly gitrepo?: string;
}

/** The parameters for updating a machine learning project. */
export interface ProjectUpdateParameters {
  readonly properties?: ProjectPropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** One operation supported by the resource provider. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
    readonly description?: string;
  };
}

/** An array of operations supported by the resource provider. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** The error response send when an operation fails. */
export interface ErrorResponse {
  readonly code: string;
  readonly message: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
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
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying one machine learning team account. */
export interface AccountParams {
  readonly resourceGroupName: string;
  readonly accountName: string;
}

/** Parameters identifying one machine learning workspace. */
export interface WorkspaceParams extends AccountParams {
  readonly workspaceName: string;
}

/** Parameters identifying one machine learning project. */
export interface ProjectParams extends WorkspaceParams {
  readonly projectName: string;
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
const DEFAULT_API_VERSION = "2017-05-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure ML Team Account Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const accounts = await client.listAccounts();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.MachineLearningExperimentation/operations` */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", OPERATIONS_PATH, {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../accounts` */
  async listAccounts(options: RequestOptions = {}): Promise<AccountListResult> {
    return this.request<AccountListResult>("GET", ACCOUNTS_PATH, {}, undefined, options);
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/.../accounts` */
  async listAccountsByResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<AccountListResult> {
    return this.request<AccountListResult>("GET", RG_ACCOUNTS_PATH, { resourceGroupName }, undefined, options);
  }

  /** `GET .../accounts/{accountName}` */
  async getAccount(params: AccountParams, options: RequestOptions = {}): Promise<Account> {
    return this.request<Account>("GET", ACCOUNT_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../accounts/{accountName}` */
  async createOrUpdateAccount(
    params: AccountParams,
    body: Account,
    options: RequestOptions = {}
  ): Promise<Account> {
    return this.request<Account>("PUT", ACCOUNT_PATH, { ...params }, body, options);
  }

  /** `PATCH .../accounts/{accountName}` */
  async updateAccount(
    params: AccountParams,
    body: AccountUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Account> {
    return this.request<Account>("PATCH", ACCOUNT_PATH, { ...params }, body, options);
  }

  /** `DELETE .../accounts/{accountName}` */
  async deleteAccount(params: AccountParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", ACCOUNT_PATH, { ...params }, undefined, options);
  }

  /** `GET .../accounts/{accountName}/workspaces` */
  async listWorkspaces(params: AccountParams, options: RequestOptions = {}): Promise<WorkspaceListResult> {
    return this.request<WorkspaceListResult>("GET", WORKSPACES_PATH, { ...params }, undefined, options);
  }

  /** `GET .../workspaces/{workspaceName}` */
  async getWorkspace(params: WorkspaceParams, options: RequestOptions = {}): Promise<Workspace> {
    return this.request<Workspace>("GET", WORKSPACE_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../workspaces/{workspaceName}` */
  async createOrUpdateWorkspace(
    params: WorkspaceParams,
    body: Workspace,
    options: RequestOptions = {}
  ): Promise<Workspace> {
    return this.request<Workspace>("PUT", WORKSPACE_PATH, { ...params }, body, options);
  }

  /** `PATCH .../workspaces/{workspaceName}` */
  async updateWorkspace(
    params: WorkspaceParams,
    body: WorkspaceUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Workspace> {
    return this.request<Workspace>("PATCH", WORKSPACE_PATH, { ...params }, body, options);
  }

  /** `DELETE .../workspaces/{workspaceName}` */
  async deleteWorkspace(params: WorkspaceParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", WORKSPACE_PATH, { ...params }, undefined, options);
  }

  /** `GET .../workspaces{workspaceName}/projects` */
  async listProjects(
    params: { readonly resourceGroupName: string; readonly accountName: string; readonly workspaceName: string },
    options: RequestOptions = {}
  ): Promise<ProjectListResult> {
    return this.request<ProjectListResult>(
      "GET",
      `${WORKSPACES_PATH}{workspaceName}/projects`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../projects/{projectName}` */
  async getProject(params: ProjectParams, options: RequestOptions = {}): Promise<Project> {
    return this.request<Project>("GET", PROJECT_PATH, { ...params }, undefined, options);
  }

  /** `PUT .../projects/{projectName}` */
  async createOrUpdateProject(
    params: ProjectParams,
    body: Project,
    options: RequestOptions = {}
  ): Promise<Project> {
    return this.request<Project>("PUT", PROJECT_PATH, { ...params }, body, options);
  }

  /** `PATCH .../projects/{projectName}` */
  async updateProject(
    params: ProjectParams,
    body: ProjectUpdateParameters,
    options: RequestOptions = {}
  ): Promise<Project> {
    return this.request<Project>("PATCH", PROJECT_PATH, { ...params }, body, options);
  }

  /** `DELETE .../projects/{projectName}` */
  async deleteProject(params: ProjectParams, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", PROJECT_PATH, { ...params }, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
