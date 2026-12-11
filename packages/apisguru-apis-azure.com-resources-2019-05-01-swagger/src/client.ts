/**
 * Zero-dependency TypeScript SDK for the Azure Resource Management API
 * (`Microsoft.Resources` 2019-05-01).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted value goes through the guards of `./security`.
 */
import {
  MAX_PARAM_LENGTH,
  assertSafePayload,
  parseBaseUrl,
  redactError,
  safeStringify,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/", operationId: "Deployments_ListAtManagementGroupScope" },
  { method: "DELETE", path: "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_DeleteAtManagementGroupScope" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_GetAtManagementGroupScope" },
  { method: "HEAD", path: "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_CheckExistenceAtManagementGroupScope" },
  { method: "PUT", path: "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_CreateOrUpdateAtManagementGroupScope" },
  { method: "POST", path: "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel", operationId: "Deployments_CancelAtManagementGroupScope" },
  { method: "POST", path: "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate", operationId: "Deployments_ExportTemplateAtManagementGroupScope" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations", operationId: "DeploymentOperations_ListAtManagementGroupScope" },
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}", operationId: "DeploymentOperations_GetAtManagementGroupScope" },
  { method: "POST", path: "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate", operationId: "Deployments_ValidateAtManagementGroupScope" },
  { method: "POST", path: "/providers/Microsoft.Resources/calculateTemplateHash", operationId: "Deployments_CalculateTemplateHash" },
  { method: "GET", path: "/providers/Microsoft.Resources/operations", operationId: "Operations_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers", operationId: "Providers_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/", operationId: "Deployments_ListAtSubscriptionScope" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_DeleteAtSubscriptionScope" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_GetAtSubscriptionScope" },
  { method: "HEAD", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_CheckExistenceAtSubscriptionScope" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_CreateOrUpdateAtSubscriptionScope" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel", operationId: "Deployments_CancelAtSubscriptionScope" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate", operationId: "Deployments_ExportTemplateAtSubscriptionScope" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations", operationId: "DeploymentOperations_ListAtSubscriptionScope" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}", operationId: "DeploymentOperations_GetAtSubscriptionScope" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate", operationId: "Deployments_ValidateAtSubscriptionScope" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}", operationId: "Providers_Get" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register", operationId: "Providers_Register" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister", operationId: "Providers_Unregister" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources", operationId: "Resources_ListByResourceGroup" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources", operationId: "Resources_MoveResources" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources", operationId: "Resources_ValidateMoveResources" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups", operationId: "ResourceGroups_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_Get" },
  { method: "HEAD", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_CheckExistence" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_Update" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", operationId: "ResourceGroups_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations", operationId: "DeploymentOperations_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}", operationId: "DeploymentOperations_Get" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate", operationId: "ResourceGroups_ExportTemplate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/", operationId: "Deployments_ListByResourceGroup" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_Get" },
  { method: "HEAD", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_CheckExistence" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", operationId: "Deployments_CreateOrUpdate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel", operationId: "Deployments_Cancel" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate", operationId: "Deployments_ExportTemplate" },
  { method: "POST", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate", operationId: "Deployments_Validate" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_Delete" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_Get" },
  { method: "HEAD", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_CheckExistence" },
  { method: "PATCH", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_Update" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", operationId: "Resources_CreateOrUpdate" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resources", operationId: "Resources_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/tagNames", operationId: "Tags_List" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/tagNames/{tagName}", operationId: "Tags_Delete" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/tagNames/{tagName}", operationId: "Tags_CreateOrUpdate" },
  { method: "DELETE", path: "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", operationId: "Tags_DeleteValue" },
  { method: "PUT", path: "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", operationId: "Tags_CreateOrUpdateValue" },
  { method: "DELETE", path: "/{resourceId}", operationId: "Resources_DeleteById" },
  { method: "GET", path: "/{resourceId}", operationId: "Resources_GetById" },
  { method: "HEAD", path: "/{resourceId}", operationId: "Resources_CheckExistenceById" },
  { method: "PATCH", path: "/{resourceId}", operationId: "Resources_UpdateById" },
  { method: "PUT", path: "/{resourceId}", operationId: "Resources_CreateOrUpdateById" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link ResourceManagementClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Azure API version appended as `api-version` when not supplied explicitly. */
  apiVersion?: string;
  /** Bearer token used for `Authorization` (Azure AD `user_impersonation`). */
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

/** Generic JSON payload returned by the Azure Resource Manager. */
export type JsonObject = Record<string, unknown>;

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
const DEFAULT_API_VERSION = "2019-05-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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
 * Typed client for the Azure Resource Management API.
 *
 * @example
 * const client = new ResourceManagementClient({ accessToken: token });
 * const groups = await client.resourceGroupsList(subscriptionId);
 */
export class ResourceManagementClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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
    this.headers = { ...(options.headers ?? {}) };
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Secrets that must never appear in an error message or log line. */
  private secrets(): string[] {
    const list: string[] = [];
    if (this.accessToken !== undefined) {
      list.push(this.accessToken);
    }
    for (const [key, value] of Object.entries(this.headers)) {
      if (key.toLowerCase() === "authorization") {
        list.push(value.replace(/^Bearer\s+/i, ""));
      }
    }
    return list;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = parseBaseUrl(this.baseUrl);
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = Object.prototype.hasOwnProperty.call(pathParams, key)
        ? pathParams[key]
        : undefined;
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = (resolved.startsWith("/") ? resolved : `/${resolved}`).replace(/^\/{2,}/, "/");
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.protocol !== base.protocol) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (!url.searchParams.has("api-version")) {
      url.searchParams.set("api-version", this.apiVersion);
    }
    for (const [key, value] of Object.entries(query)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        continue;
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (text.length > MAX_PARAM_LENGTH) {
          throw new Error("Query parameter too long");
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/` */
  async deploymentsListAtManagementGroupScope(groupId: string, query: { filter?: string; top?: number } = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/", { groupId }, { "$filter": query.filter, "$top": query.top }, options);
  }

  /** `DELETE /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  async deploymentsDeleteAtManagementGroupScope(groupId: string, deploymentName: string, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>("DELETE", "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}", { groupId, deploymentName }, undefined, options);
  }

  /** `GET /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  async deploymentsGetAtManagementGroupScope(groupId: string, deploymentName: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}", { groupId, deploymentName }, undefined, options);
  }

  /** `HEAD /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  async deploymentsCheckExistenceAtManagementGroupScope(groupId: string, deploymentName: string, options: RequestOptions = {}): Promise<boolean> {
    return this.requestExistence("/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}", { groupId, deploymentName }, options);
  }

  /** `PUT /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  async deploymentsCreateOrUpdateAtManagementGroupScope(groupId: string, deploymentName: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}", { groupId, deploymentName }, undefined, options, body);
  }

  /** `POST /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel` */
  async deploymentsCancelAtManagementGroupScope(groupId: string, deploymentName: string, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>("POST", "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel", { groupId, deploymentName }, undefined, options);
  }

  /** `POST /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate` */
  async deploymentsExportTemplateAtManagementGroupScope(groupId: string, deploymentName: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate", { groupId, deploymentName }, undefined, options);
  }

  /** `GET /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations` */
  async deploymentOperationsListAtManagementGroupScope(groupId: string, deploymentName: string, query: { top?: number } = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations", { groupId, deploymentName }, { "$top": query.top }, options);
  }

  /** `GET /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}` */
  async deploymentOperationsGetAtManagementGroupScope(groupId: string, deploymentName: string, operationId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}", { groupId, deploymentName, operationId }, undefined, options);
  }

  /** `POST /providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate` */
  async deploymentsValidateAtManagementGroupScope(groupId: string, deploymentName: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/providers/Microsoft.Management/managementGroups/{groupId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate", { groupId, deploymentName }, undefined, options, body);
  }

  /** `POST /providers/Microsoft.Resources/calculateTemplateHash` */
  async deploymentsCalculateTemplateHash(template: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/providers/Microsoft.Resources/calculateTemplateHash", {}, undefined, options, template);
  }

  /** `GET /providers/Microsoft.Resources/operations` */
  async operationsList(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/providers/Microsoft.Resources/operations", {}, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers` */
  async providersList(subscriptionId: string, query: { top?: number; expand?: string } = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/providers", { subscriptionId }, { "$top": query.top, "$expand": query.expand }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/` */
  async deploymentsListAtSubscriptionScope(subscriptionId: string, query: { filter?: string; top?: number } = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/", { subscriptionId }, { "$filter": query.filter, "$top": query.top }, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  async deploymentsDeleteAtSubscriptionScope(subscriptionId: string, deploymentName: string, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>("DELETE", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}", { subscriptionId, deploymentName }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  async deploymentsGetAtSubscriptionScope(subscriptionId: string, deploymentName: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}", { subscriptionId, deploymentName }, undefined, options);
  }

  /** `HEAD /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  async deploymentsCheckExistenceAtSubscriptionScope(subscriptionId: string, deploymentName: string, options: RequestOptions = {}): Promise<boolean> {
    return this.requestExistence("/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}", { subscriptionId, deploymentName }, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  async deploymentsCreateOrUpdateAtSubscriptionScope(subscriptionId: string, deploymentName: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}", { subscriptionId, deploymentName }, undefined, options, body);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel` */
  async deploymentsCancelAtSubscriptionScope(subscriptionId: string, deploymentName: string, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>("POST", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel", { subscriptionId, deploymentName }, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate` */
  async deploymentsExportTemplateAtSubscriptionScope(subscriptionId: string, deploymentName: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate", { subscriptionId, deploymentName }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations` */
  async deploymentOperationsListAtSubscriptionScope(subscriptionId: string, deploymentName: string, query: { top?: number } = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations", { subscriptionId, deploymentName }, { "$top": query.top }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}` */
  async deploymentOperationsGetAtSubscriptionScope(subscriptionId: string, deploymentName: string, operationId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/operations/{operationId}", { subscriptionId, deploymentName, operationId }, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate` */
  async deploymentsValidateAtSubscriptionScope(subscriptionId: string, deploymentName: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/subscriptions/{subscriptionId}/providers/Microsoft.Resources/deployments/{deploymentName}/validate", { subscriptionId, deploymentName }, undefined, options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}` */
  async providersGet(subscriptionId: string, resourceProviderNamespace: string, query: { expand?: string } = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}", { subscriptionId, resourceProviderNamespace }, { "$expand": query.expand }, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register` */
  async providersRegister(subscriptionId: string, resourceProviderNamespace: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register", { subscriptionId, resourceProviderNamespace }, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister` */
  async providersUnregister(subscriptionId: string, resourceProviderNamespace: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister", { subscriptionId, resourceProviderNamespace }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources` */
  async resourcesListByResourceGroup(subscriptionId: string, resourceGroupName: string, query: { filter?: string; expand?: string; top?: number } = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources", { subscriptionId, resourceGroupName }, { "$filter": query.filter, "$expand": query.expand, "$top": query.top }, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources` */
  async resourcesMoveResources(subscriptionId: string, sourceResourceGroupName: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources", { subscriptionId, sourceResourceGroupName }, undefined, options, body);
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources` */
  async resourcesValidateMoveResources(subscriptionId: string, sourceResourceGroupName: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>("POST", "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/validateMoveResources", { subscriptionId, sourceResourceGroupName }, undefined, options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups` */
  async resourceGroupsList(subscriptionId: string, query: { filter?: string; top?: number } = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/resourcegroups", { subscriptionId }, { "$filter": query.filter, "$top": query.top }, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}` */
  async resourceGroupsDelete(subscriptionId: string, resourceGroupName: string, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>("DELETE", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", { subscriptionId, resourceGroupName }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}` */
  async resourceGroupsGet(subscriptionId: string, resourceGroupName: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", { subscriptionId, resourceGroupName }, undefined, options);
  }

  /** `HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}` */
  async resourceGroupsCheckExistence(subscriptionId: string, resourceGroupName: string, options: RequestOptions = {}): Promise<boolean> {
    return this.requestExistence("/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", { subscriptionId, resourceGroupName }, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}` */
  async resourceGroupsUpdate(subscriptionId: string, resourceGroupName: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", { subscriptionId, resourceGroupName }, undefined, options, body);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}` */
  async resourceGroupsCreateOrUpdate(subscriptionId: string, resourceGroupName: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", { subscriptionId, resourceGroupName }, undefined, options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations` */
  async deploymentOperationsList(subscriptionId: string, resourceGroupName: string, deploymentName: string, query: { top?: number } = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations", { subscriptionId, resourceGroupName, deploymentName }, { "$top": query.top }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}` */
  async deploymentOperationsGet(subscriptionId: string, resourceGroupName: string, deploymentName: string, operationId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}", { subscriptionId, resourceGroupName, deploymentName, operationId }, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate` */
  async resourceGroupsExportTemplate(subscriptionId: string, resourceGroupName: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/exportTemplate", { subscriptionId, resourceGroupName }, undefined, options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/` */
  async deploymentsListByResourceGroup(subscriptionId: string, resourceGroupName: string, query: { filter?: string; top?: number } = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/", { subscriptionId, resourceGroupName }, { "$filter": query.filter, "$top": query.top }, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  async deploymentsDelete(subscriptionId: string, resourceGroupName: string, deploymentName: string, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>("DELETE", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", { subscriptionId, resourceGroupName, deploymentName }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  async deploymentsGet(subscriptionId: string, resourceGroupName: string, deploymentName: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", { subscriptionId, resourceGroupName, deploymentName }, undefined, options);
  }

  /** `HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  async deploymentsCheckExistence(subscriptionId: string, resourceGroupName: string, deploymentName: string, options: RequestOptions = {}): Promise<boolean> {
    return this.requestExistence("/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", { subscriptionId, resourceGroupName, deploymentName }, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}` */
  async deploymentsCreateOrUpdate(subscriptionId: string, resourceGroupName: string, deploymentName: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}", { subscriptionId, resourceGroupName, deploymentName }, undefined, options, body);
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel` */
  async deploymentsCancel(subscriptionId: string, resourceGroupName: string, deploymentName: string, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>("POST", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel", { subscriptionId, resourceGroupName, deploymentName }, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate` */
  async deploymentsExportTemplate(subscriptionId: string, resourceGroupName: string, deploymentName: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/exportTemplate", { subscriptionId, resourceGroupName, deploymentName }, undefined, options);
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate` */
  async deploymentsValidate(subscriptionId: string, resourceGroupName: string, deploymentName: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate", { subscriptionId, resourceGroupName, deploymentName }, undefined, options, body);
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}` */
  async resourcesDelete(subscriptionId: string, resourceGroupName: string, resourceProviderNamespace: string, parentResourcePath: string, resourceType: string, resourceName: string, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>("DELETE", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", { subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName }, undefined, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}` */
  async resourcesGet(subscriptionId: string, resourceGroupName: string, resourceProviderNamespace: string, parentResourcePath: string, resourceType: string, resourceName: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", { subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName }, undefined, options);
  }

  /** `HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}` */
  async resourcesCheckExistence(subscriptionId: string, resourceGroupName: string, resourceProviderNamespace: string, parentResourcePath: string, resourceType: string, resourceName: string, options: RequestOptions = {}): Promise<boolean> {
    return this.requestExistence("/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", { subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName }, options);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}` */
  async resourcesUpdate(subscriptionId: string, resourceGroupName: string, resourceProviderNamespace: string, parentResourcePath: string, resourceType: string, resourceName: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", { subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName }, undefined, options, body);
  }

  /** `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}` */
  async resourcesCreateOrUpdate(subscriptionId: string, resourceGroupName: string, resourceProviderNamespace: string, parentResourcePath: string, resourceType: string, resourceName: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}", { subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName }, undefined, options, body);
  }

  /** `GET /subscriptions/{subscriptionId}/resources` */
  async resourcesList(subscriptionId: string, query: { filter?: string; expand?: string; top?: number } = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/resources", { subscriptionId }, { "$filter": query.filter, "$expand": query.expand, "$top": query.top }, options);
  }

  /** `GET /subscriptions/{subscriptionId}/tagNames` */
  async tagsList(subscriptionId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/subscriptions/{subscriptionId}/tagNames", { subscriptionId }, undefined, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/tagNames/{tagName}` */
  async tagsDelete(subscriptionId: string, tagName: string, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>("DELETE", "/subscriptions/{subscriptionId}/tagNames/{tagName}", { subscriptionId, tagName }, undefined, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/tagNames/{tagName}` */
  async tagsCreateOrUpdate(subscriptionId: string, tagName: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/subscriptions/{subscriptionId}/tagNames/{tagName}", { subscriptionId, tagName }, undefined, options);
  }

  /** `DELETE /subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}` */
  async tagsDeleteValue(subscriptionId: string, tagName: string, tagValue: string, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>("DELETE", "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", { subscriptionId, tagName, tagValue }, undefined, options);
  }

  /** `PUT /subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}` */
  async tagsCreateOrUpdateValue(subscriptionId: string, tagName: string, tagValue: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", { subscriptionId, tagName, tagValue }, undefined, options);
  }

  /** `DELETE /{resourceId}` */
  async resourcesDeleteById(resourceId: string, options: RequestOptions = {}): Promise<JsonObject | undefined> {
    return this.request<JsonObject | undefined>("DELETE", "/{resourceId}", { resourceId }, undefined, options);
  }

  /** `GET /{resourceId}` */
  async resourcesGetById(resourceId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/{resourceId}", { resourceId }, undefined, options);
  }

  /** `HEAD /{resourceId}` */
  async resourcesCheckExistenceById(resourceId: string, options: RequestOptions = {}): Promise<boolean> {
    return this.requestExistence("/{resourceId}", { resourceId }, options);
  }

  /** `PATCH /{resourceId}` */
  async resourcesUpdateById(resourceId: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/{resourceId}", { resourceId }, undefined, options, body);
  }

  /** `PUT /{resourceId}` */
  async resourcesCreateOrUpdateById(resourceId: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PUT", "/{resourceId}", { resourceId }, undefined, options, body);
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const secrets = this.secrets();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          assertSafePayload(body);
          headers.set("Content-Type", "application/json");
          init.body = safeStringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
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
        throw redactError(error, secrets);
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw redactError(lastError, secrets);
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private async requestExistence(
    path: string,
    pathParams: Record<string, PathValue>,
    options: RequestOptions
  ): Promise<boolean> {
    try {
      await this.request<unknown>("HEAD", path, pathParams, undefined, options);
      return true;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      throw error;
    }
  }
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Convenience factory mirroring `new ResourceManagementClient(options)`. */
export function createClient(options: ClientOptions = {}): ResourceManagementClient {
  return new ResourceManagementClient(options);
}
