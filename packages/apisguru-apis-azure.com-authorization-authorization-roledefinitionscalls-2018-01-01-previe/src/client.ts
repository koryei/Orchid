/**
 * Zero-dependency TypeScript SDK for the Azure Authorization RoleDefinitions API
 * (2018-01-01-preview). Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Permission {
  actions?: string[];
  dataActions?: string[];
  notActions?: string[];
  notDataActions?: string[];
}

export interface PermissionGetResult {
  nextLink?: string;
  value?: Permission[];
}

export interface RoleDefinitionProperties {
  assignableScopes?: string[];
  description?: string;
  permissions?: Permission[];
  roleName?: string;
  type?: string;
}

export interface RoleDefinition {
  id?: string;
  name?: string;
  properties?: RoleDefinitionProperties;
  type?: string;
}

export interface RoleDefinitionFilter {
  roleName?: string;
  type?: string;
}

export interface RoleDefinitionListResult {
  nextLink?: string;
  value?: RoleDefinition[];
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

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface ResourceScope extends ResourceGroupScope {
  resourceProviderNamespace: string;
  parentResourcePath: string;
  resourceType: string;
  resourceName: string;
}

export interface ScopeParams {
  scope: string;
}

export interface ListRoleDefinitionsParams extends ScopeParams {
  filter?: string;
}

export interface RoleDefinitionScope extends ScopeParams {
  roleDefinitionId: string;
}

export interface CreateOrUpdateRoleDefinitionParams extends RoleDefinitionScope {
  body: RoleDefinition;
}

export interface GetByIdParams {
  roleId: string;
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Authorization/permissions",
    operationId: "Permissions_ListForResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/permissions",
    operationId: "Permissions_ListForResource",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Authorization/roleDefinitions",
    operationId: "RoleDefinitions_List",
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
    operationId: "RoleDefinitions_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
    operationId: "RoleDefinitions_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
    operationId: "RoleDefinitions_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/{roleId}",
    operationId: "RoleDefinitions_GetById",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-01-01-preview";

const UNSAFE_PATH_PATTERN = /(?:\.\.|[\\\u0000\r\n]|%2e)/i;

/**
 * Sanitizes a single path template value.
 * Azure marks some parameters with `x-ms-skip-url-encoding`, meaning the caller
 * passes a pre-structured path fragment (slashes stay literal). Every other
 * parameter is encoded as one opaque path segment.
 */
export function sanitizePathParam(value: string, allowSlashes = false): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Unsafe path parameter: empty value");
  }
  if (UNSAFE_PATH_PATTERN.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  if (!allowSlashes) {
    return encodeURIComponent(raw);
  }
  return raw
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(
  template: string,
  params: Record<string, string>,
  skipEncoding: readonly string[] = []
): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value, skipEncoding.includes(key));
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

const SKIP_ENCODING: readonly string[] = ["scope", "parentResourcePath", "resourceType", "roleId"];

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class AuthorizationClient {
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

  /** Gets all permissions the caller has for a resource group. */
  async listPermissionsForResourceGroup(params: ResourceGroupScope): Promise<PermissionGetResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<PermissionGetResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Authorization/permissions",
        { subscriptionId, resourceGroupName },
        SKIP_ENCODING
      ),
      {}
    );
  }

  /** Gets all permissions the caller has for a resource. */
  async listPermissionsForResource(params: ResourceScope): Promise<PermissionGetResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const resourceProviderNamespace = requireValue(
      "resourceProviderNamespace",
      params.resourceProviderNamespace
    );
    const parentResourcePath = requireValue("parentResourcePath", params.parentResourcePath);
    const resourceType = requireValue("resourceType", params.resourceType);
    const resourceName = requireValue("resourceName", params.resourceName);
    return this.request<PermissionGetResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/permissions",
        { subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName },
        SKIP_ENCODING
      ),
      {}
    );
  }

  /** Get all role definitions that are applicable at scope and above. */
  async listRoleDefinitions(params: ListRoleDefinitionsParams): Promise<RoleDefinitionListResult | undefined> {
    const scope = requireValue("scope", params.scope);
    return this.request<RoleDefinitionListResult | undefined>(
      "GET",
      buildPath("/{scope}/providers/Microsoft.Authorization/roleDefinitions", { scope }, SKIP_ENCODING),
      { $filter: params.filter }
    );
  }

  /** Deletes a role definition. */
  async deleteRoleDefinition(params: RoleDefinitionScope): Promise<RoleDefinition | undefined> {
    const scope = requireValue("scope", params.scope);
    const roleDefinitionId = requireValue("roleDefinitionId", params.roleDefinitionId);
    return this.request<RoleDefinition | undefined>(
      "DELETE",
      buildPath(
        "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
        { scope, roleDefinitionId },
        SKIP_ENCODING
      ),
      {}
    );
  }

  /** Get role definition by name (GUID). */
  async getRoleDefinition(params: RoleDefinitionScope): Promise<RoleDefinition | undefined> {
    const scope = requireValue("scope", params.scope);
    const roleDefinitionId = requireValue("roleDefinitionId", params.roleDefinitionId);
    return this.request<RoleDefinition | undefined>(
      "GET",
      buildPath(
        "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
        { scope, roleDefinitionId },
        SKIP_ENCODING
      ),
      {}
    );
  }

  /** Creates or updates a role definition. */
  async createOrUpdateRoleDefinition(
    params: CreateOrUpdateRoleDefinitionParams
  ): Promise<RoleDefinition | undefined> {
    const scope = requireValue("scope", params.scope);
    const roleDefinitionId = requireValue("roleDefinitionId", params.roleDefinitionId);
    if (params.body === undefined || params.body === null) {
      throw new Error("body is required");
    }
    return this.request<RoleDefinition | undefined>(
      "PUT",
      buildPath(
        "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
        { scope, roleDefinitionId },
        SKIP_ENCODING
      ),
      {},
      params.body
    );
  }

  /** Gets a role definition by its fully qualified ID. */
  async getRoleDefinitionById(params: GetByIdParams): Promise<RoleDefinition | undefined> {
    const roleId = requireValue("roleId", params.roleId);
    return this.request<RoleDefinition | undefined>(
      "GET",
      buildPath("/{roleId}", { roleId }, SKIP_ENCODING),
      { disambiguation_dummy: "" }
    );
  }
}

export function createClient(options: ClientOptions = {}): AuthorizationClient {
  return new AuthorizationClient(options);
}
