/**
 * Zero-dependency TypeScript SDK for the Azure Authorization Management API
 * (`apisguru-apis-azure.com-authorization-authorization-rolebasedcalls-2018-01-01-preview-swag`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document (`paths` + `x-ms-paths`). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Authorization/providerOperations", operationId: "ProviderOperationsMetadata_List" },
  {
    method: "GET",
    path: "/providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}",
    operationId: "ProviderOperationsMetadata_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments",
    operationId: "RoleAssignments_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments",
    operationId: "RoleAssignments_ListForResourceGroup",
  },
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
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments",
    operationId: "RoleAssignments_ListForResource",
  },
  { method: "DELETE", path: "/{roleId}", operationId: "RoleAssignments_DeleteById" },
  { method: "GET", path: "/{roleId}", operationId: "RoleAssignments_GetById" },
  { method: "PUT", path: "/{roleId}", operationId: "RoleAssignments_CreateById" },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Authorization/roleAssignments",
    operationId: "RoleAssignments_ListForScope",
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
    operationId: "RoleAssignments_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
    operationId: "RoleAssignments_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
    operationId: "RoleAssignments_Create",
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
  { method: "GET", path: "/{roleId}?disambiguation_dummy", operationId: "RoleDefinitions_GetById" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** Role definition permissions. */
export interface Permission {
  readonly actions?: readonly string[];
  readonly dataActions?: readonly string[];
  readonly notActions?: readonly string[];
  readonly notDataActions?: readonly string[];
}

/** Permissions information. */
export interface PermissionGetResult {
  readonly nextLink?: string;
  readonly value?: readonly Permission[];
}

/** Operation metadata. */
export interface ProviderOperation {
  readonly description?: string;
  readonly displayName?: string;
  readonly isDataAction?: boolean;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Record<string, unknown>;
}

/** Resource type metadata. */
export interface ResourceType {
  readonly displayName?: string;
  readonly name?: string;
  readonly operations?: readonly ProviderOperation[];
}

/** Provider operations metadata. */
export interface ProviderOperationsMetadata {
  readonly displayName?: string;
  readonly id?: string;
  readonly name?: string;
  readonly operations?: readonly ProviderOperation[];
  readonly resourceTypes?: readonly ResourceType[];
  readonly type?: string;
}

/** Provider operations metadata list. */
export interface ProviderOperationsMetadataListResult {
  readonly nextLink?: string;
  readonly value?: readonly ProviderOperationsMetadata[];
}

/** Role assignment properties. */
export interface RoleAssignmentProperties {
  readonly canDelegate?: boolean;
  readonly principalId?: string;
  readonly roleDefinitionId?: string;
}

/** Role assignment properties with scope. */
export interface RoleAssignmentPropertiesWithScope extends RoleAssignmentProperties {
  readonly scope?: string;
}

/** Role assignment. */
export interface RoleAssignment {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: RoleAssignmentPropertiesWithScope;
  readonly type?: string;
}

/** Role assignment create parameters. */
export interface RoleAssignmentCreateParameters {
  readonly properties?: RoleAssignmentProperties;
}

/** Role assignment list result. */
export interface RoleAssignmentListResult {
  readonly nextLink?: string;
  readonly value?: readonly RoleAssignment[];
}

/** Role definition properties. */
export interface RoleDefinitionProperties {
  readonly assignableScopes?: readonly string[];
  readonly description?: string;
  readonly permissions?: readonly Permission[];
  readonly roleName?: string;
  readonly roleType?: string;
}

/** Role definition. */
export interface RoleDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: RoleDefinitionProperties;
  readonly type?: string;
}

/** Role definition list result. */
export interface RoleDefinitionListResult {
  readonly nextLink?: string;
  readonly value?: readonly RoleDefinition[];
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
  readonly filter?: string;
  readonly expand?: string;
}

/** Identifies a resource inside a resource group. */
export interface ResourceParams {
  readonly resourceGroupName: string;
  readonly resourceProviderNamespace: string;
  readonly parentResourcePath: string;
  readonly resourceType: string;
  readonly resourceName: string;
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
const DEFAULT_API_VERSION = "2018-01-01-preview";
const PROVIDER_PATH = "/providers/Microsoft.Authorization/providerOperations";
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const AUTHORIZATION_SUFFIX = "providers/Microsoft.Authorization";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Path parameters that the OpenAPI document marks `x-ms-skip-url-encoding`. */
const SKIP_ENCODING: ReadonlySet<string> = new Set(["scope", "roleId", "parentResourcePath", "resourceType"]);

/** Path parameters that may legitimately be empty (root-level resources). */
const OPTIONAL_PATH_PARAMS: ReadonlySet<string> = new Set(["parentResourcePath"]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(key: string, value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("\\") || /[\r\n]/.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  if (SKIP_ENCODING.has(key)) {
    return raw
      .split("/")
      .filter((segment) => segment.length > 0)
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  }
  if (raw.includes("/")) {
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
 * Typed client for the Azure Authorization Management API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const assignments = await client.listRoleAssignments({ filter: "atScope()" });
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
    const resolved = pathTemplate
      .replace(/\{([^}]+)\}/g, (_match, key: string) => {
        const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
        if (value === undefined) {
          throw new Error(`Missing required path parameter: ${key}`);
        }
        if (value === "") {
          if (!OPTIONAL_PATH_PARAMS.has(key)) {
            throw new Error(`Missing required path parameter: ${key}`);
          }
          return "";
        }
        return sanitizePathParam(key, value);
      })
      .replace(/\/{2,}/g, "/");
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

  /** `GET /providers/Microsoft.Authorization/providerOperations` — metadata for all providers. */
  listProviderOperationsMetadata(options: RequestOptions = {}): Promise<ProviderOperationsMetadataListResult> {
    return this.request<ProviderOperationsMetadataListResult>("GET", PROVIDER_PATH, {}, undefined, options);
  }

  /** `GET .../providerOperations/{resourceProviderNamespace}` — metadata for one provider. */
  getProviderOperationsMetadata(
    resourceProviderNamespace: string,
    options: RequestOptions = {}
  ): Promise<ProviderOperationsMetadata> {
    return this.request<ProviderOperationsMetadata>(
      "GET",
      `${PROVIDER_PATH}/{resourceProviderNamespace}`,
      { resourceProviderNamespace },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/.../roleAssignments` — all subscription assignments. */
  listRoleAssignments(options: RequestOptions = {}): Promise<RoleAssignmentListResult> {
    return this.request<RoleAssignmentListResult>(
      "GET",
      `${SUBSCRIPTION_PATH}/${AUTHORIZATION_SUFFIX}/roleAssignments`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/.../roleAssignments` — assignments in a resource group. */
  listRoleAssignmentsForResourceGroup(
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    return this.request<RoleAssignmentListResult>(
      "GET",
      `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/${AUTHORIZATION_SUFFIX}/roleAssignments`,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../resourcegroups/{resourceGroupName}/.../permissions` — caller permissions on a resource group. */
  listPermissionsForResourceGroup(resourceGroupName: string, options: RequestOptions = {}): Promise<PermissionGetResult> {
    return this.request<PermissionGetResult>(
      "GET",
      `${SUBSCRIPTION_PATH}/resourcegroups/{resourceGroupName}/${AUTHORIZATION_SUFFIX}/permissions`,
      { resourceGroupName },
      undefined,
      options
    );
  }

  /** `GET .../{resourceName}/providers/.../permissions` — caller permissions on a resource. */
  listPermissionsForResource(params: ResourceParams, options: RequestOptions = {}): Promise<PermissionGetResult> {
    return this.request<PermissionGetResult>(
      "GET",
      `${this.resourceBase()}/permissions`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET .../{resourceName}/providers/.../roleAssignments` — role assignments for a resource. */
  listRoleAssignmentsForResource(
    params: ResourceParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    return this.request<RoleAssignmentListResult>(
      "GET",
      `${this.resourceBase()}/roleAssignments`,
      { ...params },
      undefined,
      options
    );
  }

  /** `GET /{roleId}` — get a role assignment by its fully qualified ID. */
  getRoleAssignmentById(roleId: string, options: RequestOptions = {}): Promise<RoleAssignment> {
    return this.request<RoleAssignment>("GET", "/{roleId}", { roleId }, undefined, options);
  }

  /** `PUT /{roleId}` — create a role assignment by its fully qualified ID. */
  createRoleAssignmentById(
    roleId: string,
    body: RoleAssignmentCreateParameters,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>("PUT", "/{roleId}", { roleId }, body, options);
  }

  /** `DELETE /{roleId}` — delete a role assignment by its fully qualified ID. */
  deleteRoleAssignmentById(roleId: string, options: RequestOptions = {}): Promise<RoleAssignment> {
    return this.request<RoleAssignment>("DELETE", "/{roleId}", { roleId }, undefined, options);
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/roleAssignments` — assignments for a scope. */
  listRoleAssignmentsForScope(scope: string, options: RequestOptions = {}): Promise<RoleAssignmentListResult> {
    return this.request<RoleAssignmentListResult>(
      "GET",
      "/{scope}/providers/Microsoft.Authorization/roleAssignments",
      { scope },
      undefined,
      options
    );
  }

  /** `GET /{scope}/.../roleAssignments/{roleAssignmentName}` — get one role assignment. */
  getRoleAssignment(scope: string, roleAssignmentName: string, options: RequestOptions = {}): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "GET",
      "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
      { scope, roleAssignmentName },
      undefined,
      options
    );
  }

  /** `PUT /{scope}/.../roleAssignments/{roleAssignmentName}` — create one role assignment. */
  createRoleAssignment(
    scope: string,
    roleAssignmentName: string,
    body: RoleAssignmentCreateParameters,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "PUT",
      "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
      { scope, roleAssignmentName },
      body,
      options
    );
  }

  /** `DELETE /{scope}/.../roleAssignments/{roleAssignmentName}` — delete one role assignment. */
  deleteRoleAssignment(
    scope: string,
    roleAssignmentName: string,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "DELETE",
      "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
      { scope, roleAssignmentName },
      undefined,
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/roleDefinitions` — role definitions at a scope. */
  listRoleDefinitions(scope: string, options: RequestOptions = {}): Promise<RoleDefinitionListResult> {
    return this.request<RoleDefinitionListResult>(
      "GET",
      "/{scope}/providers/Microsoft.Authorization/roleDefinitions",
      { scope },
      undefined,
      options
    );
  }

  /** `GET /{scope}/.../roleDefinitions/{roleDefinitionId}` — get one role definition. */
  getRoleDefinition(scope: string, roleDefinitionId: string, options: RequestOptions = {}): Promise<RoleDefinition> {
    return this.request<RoleDefinition>(
      "GET",
      "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      { scope, roleDefinitionId },
      undefined,
      options
    );
  }

  /** `PUT /{scope}/.../roleDefinitions/{roleDefinitionId}` — create or update a role definition. */
  createOrUpdateRoleDefinition(
    scope: string,
    roleDefinitionId: string,
    body: RoleDefinition,
    options: RequestOptions = {}
  ): Promise<RoleDefinition> {
    return this.request<RoleDefinition>(
      "PUT",
      "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      { scope, roleDefinitionId },
      body,
      options
    );
  }

  /** `DELETE /{scope}/.../roleDefinitions/{roleDefinitionId}` — delete one role definition. */
  deleteRoleDefinition(
    scope: string,
    roleDefinitionId: string,
    options: RequestOptions = {}
  ): Promise<RoleDefinition> {
    return this.request<RoleDefinition>(
      "DELETE",
      "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      { scope, roleDefinitionId },
      undefined,
      options
    );
  }

  /** `GET /{roleId}?disambiguation_dummy` (`x-ms-paths`) — get a role definition by fully qualified ID. */
  getRoleDefinitionById(roleId: string, options: RequestOptions = {}): Promise<RoleDefinition> {
    return this.request<RoleDefinition>("GET", "/{roleId}", { roleId }, undefined, options);
  }

  private resourceBase(): string {
    return `${SUBSCRIPTION_PATH}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/${AUTHORIZATION_SUFFIX}`;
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
      $filter: options.filter,
      $expand: options.expand,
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
