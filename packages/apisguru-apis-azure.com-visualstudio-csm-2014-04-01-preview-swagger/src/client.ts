/**
 * Zero-dependency TypeScript SDK for the Visual Studio Team Services resource
 * provider (Azure Resource Manager, API version `2014-04-01-preview`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Visual Studio CSM OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/microsoft.visualstudio/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/microsoft.visualstudio/checkNameAvailability",
    operationId: "Accounts_CheckNameAvailability",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project",
    operationId: "Projects_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
    operationId: "Projects_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
    operationId: "Projects_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
    operationId: "Projects_Create",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}/subContainers/{subContainerName}/status",
    operationId: "Projects_GetJobStatus",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account",
    operationId: "Accounts_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension",
    operationId: "Extensions_ListByAccount",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
    operationId: "Extensions_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
    operationId: "Extensions_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
    operationId: "Extensions_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
    operationId: "Extensions_Create",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
    operationId: "Accounts_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
    operationId: "Accounts_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
    operationId: "Accounts_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
    operationId: "Accounts_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A generic Azure Resource Manager resource. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Properties of an operation supported by the resource provider. */
export interface OperationProperties {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** An operation supported by the resource provider. */
export interface Operation {
  readonly display?: OperationProperties;
  readonly name?: string;
}

/** Container for a list of operations supported by a resource provider. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
}

/** The body of a POST request to check name availability. */
export interface CheckNameAvailabilityParameter {
  readonly resourceName?: string;
  readonly resourceType?: string;
}

/** The response to a name availability request. */
export interface CheckNameAvailabilityResult {
  readonly message?: string;
  readonly nameAvailable?: boolean;
}

/** The response to an account resource GET request. */
export interface AccountResource extends Resource {
  readonly properties?: Readonly<Record<string, string>>;
}

/** The response to an account resource list GET request. */
export interface AccountResourceListResult {
  readonly value?: readonly AccountResource[];
}

/** The body of a PUT request to modify a Visual Studio account resource. */
export interface AccountResourceRequest {
  readonly accountName?: string;
  readonly location?: string;
  readonly operationType?: "unknown" | "create" | "update" | "link";
  readonly properties?: Readonly<Record<string, string>>;
  readonly tags?: Readonly<Record<string, string>>;
}

/** The body of a PATCH request to add tags to a Visual Studio account resource. */
export interface AccountTagRequest {
  readonly tags?: Readonly<Record<string, string>>;
}

/** A Visual Studio Team Services project resource. */
export interface ProjectResource extends Resource {
  readonly properties?: Readonly<Record<string, string>>;
}

/** The response to a request to list project resources in an account. */
export interface ProjectResourceListResult {
  readonly value?: readonly ProjectResource[];
}

/** Plan data for an extension resource. */
export interface ExtensionResourcePlan {
  readonly name?: string;
  readonly product?: string;
  readonly promotionCode?: string;
  readonly publisher?: string;
  readonly version?: string;
}

/** The response to an extension resource GET request. */
export interface ExtensionResource extends Resource {
  readonly plan?: ExtensionResourcePlan;
  readonly properties?: Readonly<Record<string, string>>;
}

/** The response to an extension resource list GET request. */
export interface ExtensionResourceListResult {
  readonly value?: readonly ExtensionResource[];
}

/** The body of an extension resource PUT request. */
export interface ExtensionResourceRequest {
  readonly location?: string;
  readonly plan?: ExtensionResourcePlan;
  readonly properties?: Readonly<Record<string, string>>;
  readonly tags?: Readonly<Record<string, string>>;
}

/** Constructor options for {@link VisualStudioClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2014-04-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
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

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2014-04-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Visual Studio Team Services resource provider.
 *
 * @example
 * const client = new VisualStudioClient({ token: process.env.AZURE_TOKEN });
 * const accounts = await client.listAccountsByResourceGroup(subscriptionId, "my-group");
 */
export class VisualStudioClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** `GET /providers/microsoft.visualstudio/operations` - all operations on the resource provider. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/microsoft.visualstudio/operations", {
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/microsoft.visualstudio/checkNameAvailability`. */
  async checkNameAvailability(
    subscriptionId: string,
    body: CheckNameAvailabilityParameter,
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/microsoft.visualstudio/checkNameAvailability",
      { subscriptionId }
    );
    return this.send<CheckNameAvailabilityResult>("POST", path, { body, signal: options.signal });
  }

  /** `GET .../account/{rootResourceName}/project` - projects in a Team Services account. */
  async listProjects(
    subscriptionId: string,
    resourceGroupName: string,
    rootResourceName: string,
    options: RequestOptions = {}
  ): Promise<ProjectResourceListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project",
      { subscriptionId, resourceGroupName, rootResourceName }
    );
    return this.send<ProjectResourceListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../project/{resourceName}` - details of a Team Services project resource. */
  async getProject(
    subscriptionId: string,
    resourceGroupName: string,
    rootResourceName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<ProjectResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
      { subscriptionId, resourceGroupName, rootResourceName, resourceName }
    );
    return this.send<ProjectResource>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../project/{resourceName}` - updates the tags of a project. */
  async updateProject(
    subscriptionId: string,
    resourceGroupName: string,
    rootResourceName: string,
    resourceName: string,
    body: ProjectResource,
    options: RequestOptions = {}
  ): Promise<ProjectResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
      { subscriptionId, resourceGroupName, rootResourceName, resourceName }
    );
    return this.send<ProjectResource>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../project/{resourceName}` - creates a Team Services project. */
  async createProject(
    subscriptionId: string,
    resourceGroupName: string,
    rootResourceName: string,
    resourceName: string,
    body: ProjectResource,
    params: { validating?: string } = {},
    options: RequestOptions = {}
  ): Promise<ProjectResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}",
      { subscriptionId, resourceGroupName, rootResourceName, resourceName }
    );
    return this.send<ProjectResource>("PUT", path, {
      query: { validating: params.validating },
      body,
      signal: options.signal,
    });
  }

  /** `GET .../project/{resourceName}/subContainers/{subContainerName}/status` - project creation job status. */
  async getProjectJobStatus(
    subscriptionId: string,
    resourceGroupName: string,
    rootResourceName: string,
    resourceName: string,
    subContainerName: string,
    params: { operation: string; jobId?: string },
    options: RequestOptions = {}
  ): Promise<ProjectResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{rootResourceName}/project/{resourceName}/subContainers/{subContainerName}/status",
      { subscriptionId, resourceGroupName, rootResourceName, resourceName, subContainerName }
    );
    return this.send<ProjectResource>("GET", path, {
      query: { operation: params.operation, jobId: params.jobId },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account`. */
  async listAccountsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<AccountResourceListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account",
      { subscriptionId, resourceGroupName }
    );
    return this.send<AccountResourceListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../account/{accountResourceName}/extension` - extensions of an account. */
  async listExtensions(
    subscriptionId: string,
    resourceGroupName: string,
    accountResourceName: string,
    options: RequestOptions = {}
  ): Promise<ExtensionResourceListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension",
      { subscriptionId, resourceGroupName, accountResourceName }
    );
    return this.send<ExtensionResourceListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE .../account/{accountResourceName}/extension/{extensionResourceName}`. */
  async deleteExtension(
    subscriptionId: string,
    resourceGroupName: string,
    accountResourceName: string,
    extensionResourceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
      { subscriptionId, resourceGroupName, accountResourceName, extensionResourceName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../account/{accountResourceName}/extension/{extensionResourceName}`. */
  async getExtension(
    subscriptionId: string,
    resourceGroupName: string,
    accountResourceName: string,
    extensionResourceName: string,
    options: RequestOptions = {}
  ): Promise<ExtensionResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
      { subscriptionId, resourceGroupName, accountResourceName, extensionResourceName }
    );
    return this.send<ExtensionResource>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../account/{accountResourceName}/extension/{extensionResourceName}`. */
  async updateExtension(
    subscriptionId: string,
    resourceGroupName: string,
    accountResourceName: string,
    extensionResourceName: string,
    body: ExtensionResourceRequest,
    options: RequestOptions = {}
  ): Promise<ExtensionResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
      { subscriptionId, resourceGroupName, accountResourceName, extensionResourceName }
    );
    return this.send<ExtensionResource>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../account/{accountResourceName}/extension/{extensionResourceName}`. */
  async createExtension(
    subscriptionId: string,
    resourceGroupName: string,
    accountResourceName: string,
    extensionResourceName: string,
    body: ExtensionResourceRequest,
    options: RequestOptions = {}
  ): Promise<ExtensionResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{accountResourceName}/extension/{extensionResourceName}",
      { subscriptionId, resourceGroupName, accountResourceName, extensionResourceName }
    );
    return this.send<ExtensionResource>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE .../account/{resourceName}` - deletes an account resource. */
  async deleteAccount(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
      { subscriptionId, resourceGroupName, resourceName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../account/{resourceName}` - account resource details. */
  async getAccount(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<AccountResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
      { subscriptionId, resourceGroupName, resourceName }
    );
    return this.send<AccountResource>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../account/{resourceName}` - updates tags of an account resource. */
  async updateAccount(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: AccountTagRequest,
    options: RequestOptions = {}
  ): Promise<AccountResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
      { subscriptionId, resourceGroupName, resourceName }
    );
    return this.send<AccountResource>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../account/{resourceName}` - creates or updates an account resource. */
  async createOrUpdateAccount(
    subscriptionId: string,
    resourceGroupName: string,
    resourceName: string,
    body: AccountResourceRequest,
    options: RequestOptions = {}
  ): Promise<AccountResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.visualstudio/account/{resourceName}",
      { subscriptionId, resourceGroupName, resourceName }
    );
    return this.send<AccountResource>("PUT", path, { body, signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new VisualStudioClient(options)`. */
export function createClient(options: ClientOptions = {}): VisualStudioClient {
  return new VisualStudioClient(options);
}
