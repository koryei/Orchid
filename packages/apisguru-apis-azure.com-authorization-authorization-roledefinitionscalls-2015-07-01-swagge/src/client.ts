/**
 * Zero-dependency TypeScript SDK for the Azure Authorization Management API
 * (`apisguru-apis-azure.com-authorization-authorization-roledefinitionscalls-2015-07-01-swagge`).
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
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Authorization/permissions",
    operationId: "Permissions_ListForResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/permissions",
    operationId: "Permissions_ListForResource",
  },
  { method: "GET", path: "/{roleDefinitionId}", operationId: "RoleDefinitions_GetById" },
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
  readonly value?: readonly Permission[];
  readonly nextLink?: string;
}

/** Role definition properties. */
export interface RoleDefinitionProperties {
  readonly roleName?: string;
  readonly description?: string;
  readonly type?: string;
  readonly permissions?: readonly Permission[];
  readonly assignableScopes?: readonly string[];
}

/** Role definition. */
export interface RoleDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: RoleDefinitionProperties;
}

/** Role definition list operation result. */
export interface RoleDefinitionListResult {
  readonly value?: readonly RoleDefinition[];
  readonly nextLink?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token for the `azure_auth` OAuth2 scheme. */
  accessToken?: string;
  /** API version query value (default `2015-07-01`). */
  apiVersion?: string;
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

/** Parameters of `RoleDefinitions_List`. */
export interface ListRoleDefinitionsParams {
  /** The scope of the role definition. */
  scope: string;
  /** The filter to apply on the operation (`atScopeAndBelow` searches below the scope). */
  filter?: string;
}

/** Parameters of `RoleDefinitions_Get`, `RoleDefinitions_Delete` and `RoleDefinitions_CreateOrUpdate`. */
export interface RoleDefinitionParams {
  /** The scope of the role definition. */
  scope: string;
  /** The ID of the role definition (GUID). */
  roleDefinitionId: string;
}

/** Parameters of `Permissions_ListForResource`. */
export interface ResourcePermissionsParams {
  subscriptionId: string;
  resourceGroupName: string;
  resourceProviderNamespace: string;
  parentResourcePath: string;
  resourceType: string;
  resourceName: string;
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

function encodeSegment(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  return encodeURIComponent(value);
}

function rawSegment(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (value.includes("://") || value.split("/").includes("..")) {
    throw new Error("Unsafe path parameter");
  }
  return value.startsWith("/") ? value.slice(1) : value;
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
 * const definitions = await client.listRoleDefinitions({ scope: "/subscriptions/subId" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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

  /** Fill `{placeholders}` of an OpenAPI path template. */
  static expandPath(template: string, values: Record<string, string>, raw: readonly string[] = []): string {
    return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
      const value = values[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return raw.includes(name) ? rawSegment(value) : encodeSegment(value);
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Authorization/permissions` */
  async listPermissionsForResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<PermissionGetResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Authorization/permissions",
      { subscriptionId, resourceGroupName }
    );
    return this.request<PermissionGetResult>("GET", path, {}, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/permissions` */
  async listPermissionsForResource(
    params: ResourcePermissionsParams,
    options: RequestOptions = {}
  ): Promise<PermissionGetResult> {
    const path = OrchidClient.expandPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/permissions",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        resourceProviderNamespace: params.resourceProviderNamespace,
        parentResourcePath: params.parentResourcePath,
        resourceType: params.resourceType,
        resourceName: params.resourceName,
      },
      ["parentResourcePath", "resourceType"]
    );
    return this.request<PermissionGetResult>("GET", path, {}, options);
  }

  /** `GET /{roleDefinitionId}` */
  async getRoleDefinitionById(roleDefinitionId: string, options: RequestOptions = {}): Promise<RoleDefinition> {
    const path = OrchidClient.expandPath("/{roleDefinitionId}", { roleDefinitionId }, ["roleDefinitionId"]);
    return this.request<RoleDefinition>("GET", path, {}, options);
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/roleDefinitions` */
  async listRoleDefinitions(
    params: ListRoleDefinitionsParams,
    options: RequestOptions = {}
  ): Promise<RoleDefinitionListResult> {
    const path = OrchidClient.expandPath("/{scope}/providers/Microsoft.Authorization/roleDefinitions", {
      scope: params.scope,
    }, ["scope"]);
    return this.request<RoleDefinitionListResult>("GET", path, { "$filter": params.filter }, options);
  }

  /** `DELETE /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}` */
  async deleteRoleDefinition(params: RoleDefinitionParams, options: RequestOptions = {}): Promise<RoleDefinition> {
    const path = OrchidClient.expandPath(
      "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      { scope: params.scope, roleDefinitionId: params.roleDefinitionId },
      ["scope"]
    );
    return this.request<RoleDefinition>("DELETE", path, {}, options);
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}` */
  async getRoleDefinition(params: RoleDefinitionParams, options: RequestOptions = {}): Promise<RoleDefinition> {
    const path = OrchidClient.expandPath(
      "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      { scope: params.scope, roleDefinitionId: params.roleDefinitionId },
      ["scope"]
    );
    return this.request<RoleDefinition>("GET", path, {}, options);
  }

  /** `PUT /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}` */
  async createOrUpdateRoleDefinition(
    params: RoleDefinitionParams,
    body: RoleDefinition,
    options: RequestOptions = {}
  ): Promise<RoleDefinition> {
    const path = OrchidClient.expandPath(
      "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      { scope: params.scope, roleDefinitionId: params.roleDefinitionId },
      ["scope"]
    );
    return this.request<RoleDefinition>("PUT", path, {}, options, body);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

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
