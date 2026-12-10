interface UrlParts {
  path: string;
  pathParams: Record<string, string>;
  query: Record<string, string | number | boolean | undefined>;
}

const RAW_PATH_PARAMS = new Set(["roleAssignmentId", "scope", "parentResourcePath", "resourceType"]);

export const API_VERSION = "2017-10-01-preview";

export const DEFAULT_BASE_URL = "https://management.azure.com";

export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
  query?: Record<string, string | number | boolean | undefined>;
}

export interface RoleAssignmentProperties {
  principalId?: string;
  roleDefinitionId?: string;
  canDelegate?: boolean;
}

export interface RoleAssignmentPropertiesWithScope extends RoleAssignmentProperties {
  scope?: string;
}

export interface RoleAssignment {
  id?: string;
  name?: string;
  type?: string;
  properties?: RoleAssignmentPropertiesWithScope;
}

export interface RoleAssignmentCreateParameters {
  properties?: RoleAssignmentProperties;
}

export interface RoleAssignmentListResult {
  value?: RoleAssignment[];
  nextLink?: string;
}

export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  fetch?: typeof fetch;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string) {
    super(`HTTP ${status}: ${body.slice(0, 500)}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

export class AuthorizationManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly fetchImpl: typeof fetch;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
  }

  private buildUrl(parts: UrlParts): string {
    let resolved = parts.path;
    for (const [key, value] of Object.entries(parts.pathParams)) {
      const segment = RAW_PATH_PARAMS.has(key) ? value : encodeURIComponent(value);
      resolved = resolved.split(`{${key}}`).join(segment);
    }
    resolved = resolved.replace(/^\/+/, "/");
    const url = new URL(this.baseUrl + resolved);
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(parts.query)) {
      if (value === undefined) continue;
      url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, string>,
    options: RequestOptions = {},
    body?: unknown
  ): Promise<T> {
    const headers = new Headers(options.headers ?? {});
    headers.set("Accept", "application/json");
    if (this.accessToken) headers.set("Authorization", `Bearer ${this.accessToken}`);
    if (body !== undefined) headers.set("Content-Type", "application/json");
    const init: RequestInit = { method, headers };
    if (options.signal) init.signal = options.signal;
    if (body !== undefined) init.body = JSON.stringify(body);
    const url = this.buildUrl({ path, pathParams, query: options.query ?? {} });
    const response = await this.fetchImpl(url, init);
    const text = await response.text();
    if (!response.ok) throw new ApiError(response.status, text);
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  }

  async roleAssignmentsList(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    return this.request<RoleAssignmentListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments",
      { subscriptionId },
      options
    );
  }

  async roleAssignmentsListForResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    return this.request<RoleAssignmentListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments",
      { subscriptionId, resourceGroupName },
      options
    );
  }

  async roleAssignmentsListForResource(
    subscriptionId: string,
    resourceGroupName: string,
    resourceProviderNamespace: string,
    parentResourcePath: string,
    resourceType: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    return this.request<RoleAssignmentListResult>(
      "GET",
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments",
      { subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName },
      options
    );
  }

  async roleAssignmentsListForScope(
    scope: string,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    return this.request<RoleAssignmentListResult>(
      "GET",
      "/{scope}/providers/Microsoft.Authorization/roleAssignments",
      { scope },
      options
    );
  }

  async roleAssignmentsDeleteById(roleAssignmentId: string, options: RequestOptions = {}): Promise<RoleAssignment> {
    return this.request<RoleAssignment>("DELETE", "/{roleAssignmentId}", { roleAssignmentId }, options);
  }

  async roleAssignmentsGetById(roleAssignmentId: string, options: RequestOptions = {}): Promise<RoleAssignment> {
    return this.request<RoleAssignment>("GET", "/{roleAssignmentId}", { roleAssignmentId }, options);
  }

  async roleAssignmentsCreateById(
    roleAssignmentId: string,
    parameters: RoleAssignmentCreateParameters,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>("PUT", "/{roleAssignmentId}", { roleAssignmentId }, options, parameters);
  }

  async roleAssignmentsDelete(
    scope: string,
    roleAssignmentName: string,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "DELETE",
      "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
      { scope, roleAssignmentName },
      options
    );
  }

  async roleAssignmentsGet(
    scope: string,
    roleAssignmentName: string,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "GET",
      "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
      { scope, roleAssignmentName },
      options
    );
  }

  async roleAssignmentsCreate(
    scope: string,
    roleAssignmentName: string,
    parameters: RoleAssignmentCreateParameters,
    options: RequestOptions = {}
  ): Promise<RoleAssignment> {
    return this.request<RoleAssignment>(
      "PUT",
      "/{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
      { scope, roleAssignmentName },
      options,
      parameters
    );
  }
}

export const SDK_ENDPOINTS: SDKEndpoint[] = [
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
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments",
    operationId: "RoleAssignments_ListForResource",
  },
  {
    method: "DELETE",
    path: "/{roleAssignmentId}",
    operationId: "RoleAssignments_DeleteById",
  },
  {
    method: "GET",
    path: "/{roleAssignmentId}",
    operationId: "RoleAssignments_GetById",
  },
  {
    method: "PUT",
    path: "/{roleAssignmentId}",
    operationId: "RoleAssignments_CreateById",
  },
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
];
