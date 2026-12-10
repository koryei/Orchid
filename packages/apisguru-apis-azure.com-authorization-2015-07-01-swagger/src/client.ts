/**
 * Zero-dependency TypeScript SDK for the Azure Authorization management API
 * (`apisguru-apis-azure.com-authorization-2015-07-01-swagger`).
 *
 * Role based access control over Azure resources, using only Web Standards:
 * `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Authorization OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/providers/Microsoft.Authorization/elevateAccess", operationId: "ElevateAccess_Post" },
  {
    method: "GET",
    path: "/providers/Microsoft.Authorization/providerOperations",
    operationId: "ProviderOperationsMetadata_List",
  },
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
  { method: "DELETE", path: "/{roleAssignmentId}", operationId: "RoleAssignments_DeleteById" },
  { method: "GET", path: "/{roleAssignmentId}", operationId: "RoleAssignments_GetById" },
  { method: "PUT", path: "/{roleAssignmentId}", operationId: "RoleAssignments_CreateById" },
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
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Role definition permissions. */
export interface Permission {
  readonly actions?: readonly string[];
  readonly notActions?: readonly string[];
}

/** Permissions information. */
export interface PermissionGetResult {
  readonly nextLink?: string;
  readonly value?: readonly Permission[];
}

/** One provider operation. */
export interface ProviderOperation {
  readonly description?: string;
  readonly displayName?: string;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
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
  readonly principalId?: string;
  readonly roleDefinitionId?: string;
}

/** Role assignment properties with scope. */
export interface RoleAssignmentPropertiesWithScope {
  readonly principalId?: string;
  readonly roleDefinitionId?: string;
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
  readonly properties: RoleAssignmentProperties;
}

/** Role assignment list operation result. */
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
  readonly type?: string;
}

/** Role definition. */
export interface RoleDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: RoleDefinitionProperties;
  readonly type?: string;
}

/** Role definition list operation result. */
export interface RoleDefinitionListResult {
  readonly nextLink?: string;
  readonly value?: readonly RoleDefinition[];
}

/** Constructor options for {@link AuthorizationClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-07-01`. */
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
const DEFAULT_API_VERSION = "2015-07-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_LIKE_PARAMS: ReadonlySet<string> = new Set([
  "roleAssignmentId",
  "scope",
  "parentResourcePath",
  "resourceType",
]);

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

function encodeResourcePath(value: string): string {
  const segments: string[] = [];
  for (const part of value.split("/")) {
    if (part.length === 0) {
      continue;
    }
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
    segments.push(encodeURIComponent(part));
  }
  if (segments.length === 0) {
    throw new Error("Missing path parameter");
  }
  return `/${segments.join("/")}`;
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
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return PATH_LIKE_PARAMS.has(key) ? encodeResourcePath(value) : encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Authorization management API.
 *
 * @example
 * const client = new AuthorizationClient({ token: process.env.AZURE_TOKEN });
 * const assignments = await client.listRoleAssignments(subscriptionId);
 */
export class AuthorizationClient {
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

  /** `POST /providers/Microsoft.Authorization/elevateAccess` - elevates access for a Global Administrator. */
  async elevateAccess(options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("POST", "/providers/Microsoft.Authorization/elevateAccess", {
      signal: options.signal,
    });
  }

  /** `GET /providers/Microsoft.Authorization/providerOperations` - metadata for all resource providers. */
  async listProviderOperations(
    params: { expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<ProviderOperationsMetadataListResult> {
    return this.send<ProviderOperationsMetadataListResult>(
      "GET",
      "/providers/Microsoft.Authorization/providerOperations",
      { query: { "$expand": params.expand }, signal: options.signal }
    );
  }

  /** `GET /providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}`. */
  async getProviderOperationsMetadata(
    resourceProviderNamespace: string,
    params: { expand?: string } = {},
    options: RequestOptions = {}
  ): Promise<ProviderOperationsMetadata> {
    const path = fillPath("/providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}", {
      resourceProviderNamespace,
    });
    return this.send<ProviderOperationsMetadata>("GET", path, {
      query: { "$expand": params.expand },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments`. */
  async listRoleAssignments(
    subscriptionId: string,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments", {
      subscriptionId,
    });
    return this.send<RoleAssignmentListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments`. */
  async listRoleAssignmentsForResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments",
      { subscriptionId, resourceGroupName }
    );
    return this.send<RoleAssignmentListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Authorization/permissions`. */
  async listPermissionsForResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<PermissionGetResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Authorization/permissions",
      { subscriptionId, resourceGroupName }
    );
    return this.send<PermissionGetResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/permissions`. */
  async listPermissionsForResource(
    subscriptionId: string,
    resourceGroupName: string,
    resourceProviderNamespace: string,
    parentResourcePath: string,
    resourceType: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<PermissionGetResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/permissions",
      { subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName }
    );
    return this.send<PermissionGetResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments`. */
  async listRoleAssignmentsForResource(
    subscriptionId: string,
    resourceGroupName: string,
    resourceProviderNamespace: string,
    parentResourcePath: string,
    resourceType: string,
    resourceName: string,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments",
      { subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName }
    );
    return this.send<RoleAssignmentListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `DELETE /{roleAssignmentId}` - deletes a role assignment by fully qualified ID. */
  async deleteRoleAssignmentById(roleAssignmentId: string, options: RequestOptions = {}): Promise<void> {
    const path = fillPath("/{roleAssignmentId}", { roleAssignmentId });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /{roleAssignmentId}` - gets a role assignment by fully qualified ID. */
  async getRoleAssignmentById(roleAssignmentId: string, options: RequestOptions = {}): Promise<RoleAssignment> {
    const path = fillPath("/{roleAssignmentId}", { roleAssignmentId });
    return this.send<RoleAssignment>("GET", path, { signal: options.signal });
  }

  /** `PUT /{roleAssignmentId}` - creates a role assignment by fully qualified ID. */
  async createRoleAssignmentById(
    roleAssignmentId: string,
    body: RoleAssignmentCreateParameters,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    const path = fillPath("/{roleAssignmentId}", { roleAssignmentId });
    return this.send<RoleAssignment>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/roleAssignments`. */
  async listRoleAssignmentsForScope(
    scope: string,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    const path = fillPath("/{scope}/providers/Microsoft.Authorization/roleAssignments", { scope });
    return this.send<RoleAssignmentListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `DELETE /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}`. */
  async deleteRoleAssignment(
    scope: string,
    roleAssignmentName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}", {
      scope,
      roleAssignmentName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}`. */
  async getRoleAssignment(
    scope: string,
    roleAssignmentName: string,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    const path = fillPath("/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}", {
      scope,
      roleAssignmentName,
    });
    return this.send<RoleAssignment>("GET", path, { signal: options.signal });
  }

  /** `PUT /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}`. */
  async createRoleAssignment(
    scope: string,
    roleAssignmentName: string,
    body: RoleAssignmentCreateParameters,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    const path = fillPath("/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}", {
      scope,
      roleAssignmentName,
    });
    return this.send<RoleAssignment>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/roleDefinitions`. */
  async listRoleDefinitions(
    scope: string,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<RoleDefinitionListResult> {
    const path = fillPath("/{scope}/providers/Microsoft.Authorization/roleDefinitions", { scope });
    return this.send<RoleDefinitionListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `DELETE /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}`. */
  async deleteRoleDefinition(
    scope: string,
    roleDefinitionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}", {
      scope,
      roleDefinitionId,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}`. */
  async getRoleDefinition(
    scope: string,
    roleDefinitionId: string,
    options: RequestOptions = {}
  ): Promise<RoleDefinition> {
    const path = fillPath("/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}", {
      scope,
      roleDefinitionId,
    });
    return this.send<RoleDefinition>("GET", path, { signal: options.signal });
  }

  /** `PUT /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}`. */
  async createOrUpdateRoleDefinition(
    scope: string,
    roleDefinitionId: string,
    body: RoleDefinition,
    options: RequestOptions = {}
  ): Promise<RoleDefinition> {
    const path = fillPath("/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}", {
      scope,
      roleDefinitionId,
    });
    return this.send<RoleDefinition>("PUT", path, { body, signal: options.signal });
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

/** Convenience factory mirroring `new AuthorizationClient(options)`. */
export function createClient(options: ClientOptions = {}): AuthorizationClient {
  return new AuthorizationClient(options);
}
