/**
 * Zero-dependency TypeScript SDK for the Azure Resource Management API
 * (`apisguru-apis-azure.com-resources-2015-11-01-swagger`).
 *
 * Resource groups, deployments, deployment operations, generic resources,
 * resource providers, policy assignments/definitions and tags, built only on
 * Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Resource Management OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/providers/Microsoft.Resources/calculateTemplateHash",
    operationId: "Deployments_CalculateTemplateHash",
  },
  {
    method: "GET",
    path: "/providers/{resourceProviderNamespace}/operations",
    operationId: "ResourceProviderOperationDetails_List",
  },
  { method: "GET", path: "/subscriptions/{subscriptionId}/providers", operationId: "Providers_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments",
    operationId: "PolicyAssignments_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}",
    operationId: "PolicyDefinitions_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}",
    operationId: "PolicyDefinitions_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}",
    operationId: "PolicyDefinitions_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}",
    operationId: "Providers_Get",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register",
    operationId: "Providers_Register",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister",
    operationId: "Providers_Unregister",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
    operationId: "PolicyAssignments_ListForResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources",
    operationId: "ResourceGroups_ListResources",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources",
    operationId: "Resources_MoveResources",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups",
    operationId: "ResourceGroups_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
    operationId: "ResourceGroups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
    operationId: "ResourceGroups_Get",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
    operationId: "ResourceGroups_CheckExistence",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
    operationId: "ResourceGroups_Patch",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}",
    operationId: "ResourceGroups_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations",
    operationId: "DeploymentOperations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}",
    operationId: "DeploymentOperations_Get",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/",
    operationId: "Deployments_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
    operationId: "Deployments_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
    operationId: "Deployments_Get",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
    operationId: "Deployments_CheckExistence",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
    operationId: "Deployments_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel",
    operationId: "Deployments_Cancel",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate",
    operationId: "Deployments_Validate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    operationId: "Resources_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    operationId: "Resources_Get",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    operationId: "Resources_CheckExistence",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    operationId: "Resources_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
    operationId: "Resources_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}providers/Microsoft.Authorization/policyAssignments",
    operationId: "PolicyAssignments_ListForResource",
  },
  { method: "GET", path: "/subscriptions/{subscriptionId}/resources", operationId: "Resources_List" },
  { method: "GET", path: "/subscriptions/{subscriptionId}/tagNames", operationId: "Tags_List" },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/tagNames/{tagName}",
    operationId: "Tags_Delete",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/tagNames/{tagName}",
    operationId: "Tags_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}",
    operationId: "Tags_DeleteValue",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}",
    operationId: "Tags_CreateOrUpdateValue",
  },
  { method: "DELETE", path: "/{policyAssignmentId}", operationId: "PolicyAssignments_DeleteById" },
  { method: "GET", path: "/{policyAssignmentId}", operationId: "PolicyAssignments_GetById" },
  { method: "PUT", path: "/{policyAssignmentId}", operationId: "PolicyAssignments_CreateById" },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Authorization/policyAssignments",
    operationId: "PolicyAssignments_ListForScope",
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
    operationId: "PolicyAssignments_Delete",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
    operationId: "PolicyAssignments_Get",
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
    operationId: "PolicyAssignments_Create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Resource management error. */
export interface ResourceManagementError {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error response for a resource management request. */
export interface CloudError {
  readonly error?: ResourceManagementError;
}

/** Result of the request to calculate template hash. */
export interface TemplateHashResult {
  readonly minifiedTemplate?: string;
  readonly templateHash?: string;
}

/** Display properties of a resource provider operation. */
export interface ResourceProviderOperationDisplayProperties {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly publisher?: string;
  readonly resource?: string;
}

/** Resource provider operation information. */
export interface ResourceProviderOperationDefinition {
  readonly display?: ResourceProviderOperationDisplayProperties;
  readonly name?: string;
}

/** List of resource provider operations. */
export interface ResourceProviderOperationDetailListResult {
  readonly nextLink?: string;
  readonly value?: readonly ResourceProviderOperationDefinition[];
}

/** Resource type managed by the resource provider. */
export interface ProviderResourceType {
  readonly apiVersions?: readonly string[];
  readonly locations?: readonly string[];
  readonly properties?: Readonly<Record<string, string>>;
  readonly resourceType?: string;
}

/** Resource provider information. */
export interface Provider {
  readonly id?: string;
  readonly namespace?: string;
  readonly registrationState?: string;
  readonly resourceTypes?: readonly ProviderResourceType[];
}

/** List of resource providers. */
export interface ProviderListResult {
  readonly nextLink?: string;
  readonly value?: readonly Provider[];
}

/** Resource base shape. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Plan for the resource. */
export interface Plan {
  readonly name?: string;
  readonly product?: string;
  readonly promotionCode?: string;
  readonly publisher?: string;
}

/** Generic resource information. */
export interface GenericResource extends Resource {
  readonly plan?: Plan;
  readonly properties?: unknown;
}

/** Parameters for updating a resource. */
export interface GenericResourceFilter {
  readonly resourceType?: string;
  readonly tagname?: string;
  readonly tagvalue?: string;
}

/** Resource group filter. */
export interface ResourceGroupFilter {
  readonly tagName?: string;
  readonly tagValue?: string;
}

/** The resource group properties. */
export interface ResourceGroupProperties {
  readonly provisioningState?: string;
}

/** Resource group information. */
export interface ResourceGroup {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: ResourceGroupProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** List of resource groups. */
export interface ResourceGroupListResult {
  readonly nextLink: string;
  readonly value?: readonly ResourceGroup[];
}

/** List of resources. */
export interface ResourceListResult {
  readonly nextLink: string;
  readonly value?: readonly GenericResource[];
}

/** Parameters of move resources. */
export interface ResourcesMoveInfo {
  readonly resources?: readonly string[];
  readonly targetResourceGroup?: string;
}

/** Sub-resource. */
export interface SubResource {
  readonly id?: string;
}

/** Deployment dependency information. */
export interface BasicDependency {
  readonly id?: string;
  readonly resourceName?: string;
  readonly resourceType?: string;
}

/** Deployment dependency information. */
export interface Dependency {
  readonly dependsOn?: readonly BasicDependency[];
  readonly id?: string;
  readonly resourceName?: string;
  readonly resourceType?: string;
}

/** Entity representing the reference to the template. */
export interface TemplateLink {
  readonly contentVersion?: string;
  readonly uri: string;
}

/** Entity representing the reference to the deployment parameters. */
export interface ParametersLink {
  readonly contentVersion?: string;
  readonly uri: string;
}

/** Deployment properties. */
export interface DeploymentProperties {
  readonly mode?: "Incremental" | "Complete";
  readonly parameters?: unknown;
  readonly parametersLink?: ParametersLink;
  readonly template?: unknown;
  readonly templateLink?: TemplateLink;
}

/** Deployment operation parameters. */
export interface Deployment {
  readonly properties?: DeploymentProperties;
}

/** Deployment properties with additional details. */
export interface DeploymentPropertiesExtended {
  readonly correlationId?: string;
  readonly dependencies?: readonly Dependency[];
  readonly mode?: "Incremental" | "Complete";
  readonly outputs?: unknown;
  readonly parameters?: unknown;
  readonly parametersLink?: ParametersLink;
  readonly providers?: readonly Provider[];
  readonly provisioningState?: string;
  readonly template?: unknown;
  readonly templateLink?: TemplateLink;
  readonly timestamp?: string;
}

/** Deployment information. */
export interface DeploymentExtended {
  readonly id?: string;
  readonly name: string;
  readonly properties?: DeploymentPropertiesExtended;
}

/** Deployment filter. */
export interface DeploymentExtendedFilter {
  readonly provisioningState?: string;
}

/** List of deployments. */
export interface DeploymentListResult {
  readonly nextLink?: string;
  readonly value?: readonly DeploymentExtended[];
}

/** Target resource. */
export interface TargetResource {
  readonly id?: string;
  readonly resourceName?: string;
  readonly resourceType?: string;
}

/** Deployment operation properties. */
export interface DeploymentOperationProperties {
  readonly provisioningState?: string;
  readonly statusCode?: string;
  readonly statusMessage?: unknown;
  readonly targetResource?: TargetResource;
  readonly timestamp?: string;
}

/** Deployment operation information. */
export interface DeploymentOperation {
  readonly id?: string;
  readonly operationId?: string;
  readonly properties?: DeploymentOperationProperties;
}

/** List of deployment operations. */
export interface DeploymentOperationsListResult {
  readonly nextLink?: string;
  readonly value?: readonly DeploymentOperation[];
}

/** Error response with details. */
export interface ResourceManagementErrorWithDetails extends ResourceManagementError {
  readonly details?: readonly ResourceManagementError[];
}

/** Information from validate template deployment response. */
export interface DeploymentValidateResult {
  readonly error?: ResourceManagementErrorWithDetails;
  readonly properties?: DeploymentPropertiesExtended;
}

/** Policy definition properties. */
export interface PolicyDefinitionProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly policyRule?: unknown;
}

/** Policy definition. */
export interface PolicyDefinition {
  readonly name?: string;
  readonly properties?: PolicyDefinitionProperties;
}

/** Policy assignment properties. */
export interface PolicyAssignmentProperties {
  readonly displayName?: string;
  readonly policyDefinitionId?: string;
  readonly scope?: string;
}

/** Policy assignment. */
export interface PolicyAssignment {
  readonly name?: string;
  readonly properties?: PolicyAssignmentProperties;
}

/** Policy assignment list operation result. */
export interface PolicyAssignmentListResult {
  readonly nextLink?: string;
  readonly value?: readonly PolicyAssignment[];
}

/** Tag count. */
export interface TagCount {
  readonly type?: string;
  readonly value?: string;
}

/** Tag information. */
export interface TagValue {
  readonly count?: TagCount;
  readonly id?: string;
  readonly tagValue?: string;
}

/** Tag details. */
export interface TagDetails {
  readonly count?: TagCount;
  readonly id?: string;
  readonly tagName?: string;
  readonly values?: readonly TagValue[];
}

/** List of subscription tags. */
export interface TagsListResult {
  readonly nextLink: string;
  readonly value?: readonly TagDetails[];
}

/** Constructor options for {@link ResourcesClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2015-11-01`. */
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
const DEFAULT_API_VERSION = "2015-11-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_LIKE_PARAMS: ReadonlySet<string> = new Set([
  "parentResourcePath",
  "resourceType",
  "policyAssignmentId",
  "scope",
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
 * Typed client for the Azure Resource Management API.
 *
 * @example
 * const client = new ResourcesClient({ token: process.env.AZURE_TOKEN });
 * const groups = await client.listResourceGroups(subscriptionId);
 */
export class ResourcesClient {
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

  /** `POST /providers/Microsoft.Resources/calculateTemplateHash` - calculates the hash of a template. */
  async calculateTemplateHash(
    template: Readonly<Record<string, unknown>>,
    options: RequestOptions = {}
  ): Promise<TemplateHashResult> {
    return this.send<TemplateHashResult>("POST", "/providers/Microsoft.Resources/calculateTemplateHash", {
      body: template,
      signal: options.signal,
    });
  }

  /** `GET /providers/{resourceProviderNamespace}/operations` - lists resource provider operations. */
  async listResourceProviderOperations(
    resourceProviderNamespace: string,
    options: RequestOptions = {}
  ): Promise<ResourceProviderOperationDetailListResult> {
    const path = fillPath("/providers/{resourceProviderNamespace}/operations", { resourceProviderNamespace });
    return this.send<ResourceProviderOperationDetailListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers` - lists resource providers of a subscription. */
  async listProviders(
    subscriptionId: string,
    params: { top?: number } = {},
    options: RequestOptions = {}
  ): Promise<ProviderListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers", { subscriptionId });
    return this.send<ProviderListResult>("GET", path, {
      query: { "$top": params.top },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments`. */
  async listPolicyAssignments(
    subscriptionId: string,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments", {
      subscriptionId,
    });
    return this.send<PolicyAssignmentListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}`. */
  async deletePolicyDefinition(
    subscriptionId: string,
    policyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}",
      { subscriptionId, policyDefinitionName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}`. */
  async getPolicyDefinition(
    subscriptionId: string,
    policyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}",
      { subscriptionId, policyDefinitionName }
    );
    return this.send<PolicyDefinition>("GET", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}`. */
  async createOrUpdatePolicyDefinition(
    subscriptionId: string,
    policyDefinitionName: string,
    body: PolicyDefinition,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}",
      { subscriptionId, policyDefinitionName }
    );
    return this.send<PolicyDefinition>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}` - gets a resource provider. */
  async getProvider(
    subscriptionId: string,
    resourceProviderNamespace: string,
    options: RequestOptions = {}
  ): Promise<Provider> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}", {
      subscriptionId,
      resourceProviderNamespace,
    });
    return this.send<Provider>("GET", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register`. */
  async registerProvider(
    subscriptionId: string,
    resourceProviderNamespace: string,
    options: RequestOptions = {}
  ): Promise<Provider> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register", {
      subscriptionId,
      resourceProviderNamespace,
    });
    return this.send<Provider>("POST", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister`. */
  async unregisterProvider(
    subscriptionId: string,
    resourceProviderNamespace: string,
    options: RequestOptions = {}
  ): Promise<Provider> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister", {
      subscriptionId,
      resourceProviderNamespace,
    });
    return this.send<Provider>("POST", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments`. */
  async listPolicyAssignmentsForResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
      { subscriptionId, resourceGroupName }
    );
    return this.send<PolicyAssignmentListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources`. */
  async listResourceGroupResources(
    subscriptionId: string,
    resourceGroupName: string,
    params: { filter?: string; top?: number } = {},
    options: RequestOptions = {}
  ): Promise<ResourceListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources", {
      subscriptionId,
      resourceGroupName,
    });
    return this.send<ResourceListResult>("GET", path, {
      query: { "$filter": params.filter, "$top": params.top },
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources`. */
  async moveResources(
    subscriptionId: string,
    sourceResourceGroupName: string,
    body: ResourcesMoveInfo,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources", {
      subscriptionId,
      sourceResourceGroupName,
    });
    await this.sendRaw("POST", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups` - gets a collection of resource groups. */
  async listResourceGroups(
    subscriptionId: string,
    params: { filter?: string; top?: number } = {},
    options: RequestOptions = {}
  ): Promise<ResourceGroupListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourcegroups", { subscriptionId });
    return this.send<ResourceGroupListResult>("GET", path, {
      query: { "$filter": params.filter, "$top": params.top },
      signal: options.signal,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`. */
  async deleteResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", {
      subscriptionId,
      resourceGroupName,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`. */
  async getResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ResourceGroup> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", {
      subscriptionId,
      resourceGroupName,
    });
    return this.send<ResourceGroup>("GET", path, { signal: options.signal });
  }

  /** `HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}` - checks existence. */
  async checkResourceGroupExistence(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<boolean> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", {
      subscriptionId,
      resourceGroupName,
    });
    const result = await this.sendRaw("HEAD", path, { signal: options.signal });
    return result.status === 204;
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`. */
  async patchResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    body: ResourceGroup,
    options: RequestOptions = {}
  ): Promise<ResourceGroup> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", {
      subscriptionId,
      resourceGroupName,
    });
    return this.send<ResourceGroup>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`. */
  async createOrUpdateResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    body: ResourceGroup,
    options: RequestOptions = {}
  ): Promise<ResourceGroup> {
    const path = fillPath("/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}", {
      subscriptionId,
      resourceGroupName,
    });
    return this.send<ResourceGroup>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations`. */
  async listDeploymentOperations(
    subscriptionId: string,
    resourceGroupName: string,
    deploymentName: string,
    params: { top?: number } = {},
    options: RequestOptions = {}
  ): Promise<DeploymentOperationsListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations",
      { subscriptionId, resourceGroupName, deploymentName }
    );
    return this.send<DeploymentOperationsListResult>("GET", path, {
      query: { "$top": params.top },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}`. */
  async getDeploymentOperation(
    subscriptionId: string,
    resourceGroupName: string,
    deploymentName: string,
    operationId: string,
    options: RequestOptions = {}
  ): Promise<DeploymentOperation> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}",
      { subscriptionId, resourceGroupName, deploymentName, operationId }
    );
    return this.send<DeploymentOperation>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/`. */
  async listDeployments(
    subscriptionId: string,
    resourceGroupName: string,
    params: { filter?: string; top?: number } = {},
    options: RequestOptions = {}
  ): Promise<DeploymentListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/",
      { subscriptionId, resourceGroupName }
    );
    return this.send<DeploymentListResult>("GET", path, {
      query: { "$filter": params.filter, "$top": params.top },
      signal: options.signal,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}`. */
  async deleteDeployment(
    subscriptionId: string,
    resourceGroupName: string,
    deploymentName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
      { subscriptionId, resourceGroupName, deploymentName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}`. */
  async getDeployment(
    subscriptionId: string,
    resourceGroupName: string,
    deploymentName: string,
    options: RequestOptions = {}
  ): Promise<DeploymentExtended> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
      { subscriptionId, resourceGroupName, deploymentName }
    );
    return this.send<DeploymentExtended>("GET", path, { signal: options.signal });
  }

  /** `HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}`. */
  async checkDeploymentExistence(
    subscriptionId: string,
    resourceGroupName: string,
    deploymentName: string,
    options: RequestOptions = {}
  ): Promise<boolean> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
      { subscriptionId, resourceGroupName, deploymentName }
    );
    const result = await this.sendRaw("HEAD", path, { signal: options.signal });
    return result.status === 204;
  }

  /** `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}`. */
  async createOrUpdateDeployment(
    subscriptionId: string,
    resourceGroupName: string,
    deploymentName: string,
    body: Deployment,
    options: RequestOptions = {}
  ): Promise<DeploymentExtended> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}",
      { subscriptionId, resourceGroupName, deploymentName }
    );
    return this.send<DeploymentExtended>("PUT", path, { body, signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel`. */
  async cancelDeployment(
    subscriptionId: string,
    resourceGroupName: string,
    deploymentName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel",
      { subscriptionId, resourceGroupName, deploymentName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate`. */
  async validateDeployment(
    subscriptionId: string,
    resourceGroupName: string,
    deploymentName: string,
    body: Deployment,
    options: RequestOptions = {}
  ): Promise<DeploymentValidateResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate",
      { subscriptionId, resourceGroupName, deploymentName }
    );
    return this.send<DeploymentValidateResult>("POST", path, { body, signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}`. */
  async deleteResource(
    subscriptionId: string,
    resourceGroupName: string,
    resourceProviderNamespace: string,
    parentResourcePath: string,
    resourceType: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      { subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}`. */
  async getResource(
    subscriptionId: string,
    resourceGroupName: string,
    resourceProviderNamespace: string,
    parentResourcePath: string,
    resourceType: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<GenericResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      { subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName }
    );
    return this.send<GenericResource>("GET", path, { signal: options.signal });
  }

  /** `HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}`. */
  async checkResourceExistence(
    subscriptionId: string,
    resourceGroupName: string,
    resourceProviderNamespace: string,
    parentResourcePath: string,
    resourceType: string,
    resourceName: string,
    options: RequestOptions = {}
  ): Promise<boolean> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      { subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName }
    );
    const result = await this.sendRaw("HEAD", path, { signal: options.signal });
    return result.status === 204;
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}`. */
  async updateResource(
    subscriptionId: string,
    resourceGroupName: string,
    resourceProviderNamespace: string,
    parentResourcePath: string,
    resourceType: string,
    resourceName: string,
    body: GenericResource,
    options: RequestOptions = {}
  ): Promise<GenericResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      { subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName }
    );
    return this.send<GenericResource>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}`. */
  async createOrUpdateResource(
    subscriptionId: string,
    resourceGroupName: string,
    resourceProviderNamespace: string,
    parentResourcePath: string,
    resourceType: string,
    resourceName: string,
    body: GenericResource,
    options: RequestOptions = {}
  ): Promise<GenericResource> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}",
      { subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName }
    );
    return this.send<GenericResource>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../{resourceName}providers/Microsoft.Authorization/policyAssignments` - policy assignments of a resource. */
  async listPolicyAssignmentsForResource(
    subscriptionId: string,
    resourceGroupName: string,
    resourceProviderNamespace: string,
    parentResourcePath: string,
    resourceType: string,
    resourceName: string,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}providers/Microsoft.Authorization/policyAssignments",
      { subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName }
    );
    return this.send<PolicyAssignmentListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/resources` - gets all resources of a subscription. */
  async listResources(
    subscriptionId: string,
    params: { filter?: string; top?: number } = {},
    options: RequestOptions = {}
  ): Promise<ResourceListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/resources", { subscriptionId });
    return this.send<ResourceListResult>("GET", path, {
      query: { "$filter": params.filter, "$top": params.top },
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/tagNames` - gets subscription resource tags. */
  async listTags(subscriptionId: string, options: RequestOptions = {}): Promise<TagsListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/tagNames", { subscriptionId });
    return this.send<TagsListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/tagNames/{tagName}`. */
  async deleteTag(
    subscriptionId: string,
    tagName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/tagNames/{tagName}", { subscriptionId, tagName });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/tagNames/{tagName}`. */
  async createOrUpdateTag(
    subscriptionId: string,
    tagName: string,
    options: RequestOptions = {}
  ): Promise<TagDetails> {
    const path = fillPath("/subscriptions/{subscriptionId}/tagNames/{tagName}", { subscriptionId, tagName });
    return this.send<TagDetails>("PUT", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}`. */
  async deleteTagValue(
    subscriptionId: string,
    tagName: string,
    tagValue: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath("/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", {
      subscriptionId,
      tagName,
      tagValue,
    });
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}`. */
  async createOrUpdateTagValue(
    subscriptionId: string,
    tagName: string,
    tagValue: string,
    options: RequestOptions = {}
  ): Promise<TagValue> {
    const path = fillPath("/subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}", {
      subscriptionId,
      tagName,
      tagValue,
    });
    return this.send<TagValue>("PUT", path, { signal: options.signal });
  }

  /** `DELETE /{policyAssignmentId}` - deletes a policy assignment by ID. */
  async deletePolicyAssignmentById(policyAssignmentId: string, options: RequestOptions = {}): Promise<PolicyAssignment> {
    const path = fillPath("/{policyAssignmentId}", { policyAssignmentId });
    return this.send<PolicyAssignment>("DELETE", path, { signal: options.signal });
  }

  /** `GET /{policyAssignmentId}` - gets a policy assignment by ID. */
  async getPolicyAssignmentById(policyAssignmentId: string, options: RequestOptions = {}): Promise<PolicyAssignment> {
    const path = fillPath("/{policyAssignmentId}", { policyAssignmentId });
    return this.send<PolicyAssignment>("GET", path, { signal: options.signal });
  }

  /** `PUT /{policyAssignmentId}` - creates a policy assignment by ID. */
  async createPolicyAssignmentById(
    policyAssignmentId: string,
    body: PolicyAssignment,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    const path = fillPath("/{policyAssignmentId}", { policyAssignmentId });
    return this.send<PolicyAssignment>("PUT", path, { body, signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/policyAssignments`. */
  async listPolicyAssignmentsForScope(
    scope: string,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    const path = fillPath("/{scope}/providers/Microsoft.Authorization/policyAssignments", { scope });
    return this.send<PolicyAssignmentListResult>("GET", path, {
      query: { "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `DELETE /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`. */
  async deletePolicyAssignment(
    scope: string,
    policyAssignmentName: string,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    const path = fillPath("/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}", {
      scope,
      policyAssignmentName,
    });
    return this.send<PolicyAssignment>("DELETE", path, { signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`. */
  async getPolicyAssignment(
    scope: string,
    policyAssignmentName: string,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    const path = fillPath("/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}", {
      scope,
      policyAssignmentName,
    });
    return this.send<PolicyAssignment>("GET", path, { signal: options.signal });
  }

  /** `PUT /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`. */
  async createPolicyAssignment(
    scope: string,
    policyAssignmentName: string,
    body: PolicyAssignment,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    const path = fillPath("/{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}", {
      scope,
      policyAssignmentName,
    });
    return this.send<PolicyAssignment>("PUT", path, { body, signal: options.signal });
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

/** Convenience factory mirroring `new ResourcesClient(options)`. */
export function createClient(options: ClientOptions = {}): ResourcesClient {
  return new ResourcesClient(options);
}
