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
  /** Injectable delay used between retries (default `setTimeout`). */
  sleep?: (ms: number) => Promise<void>;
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

/** Groups a method, path and operation id into an endpoint descriptor. */
const ep = (method: string, path: string, operationId: string): EndpointSpec => ({ method, path, operationId });

const SUB = "/subscriptions/{subscriptionId}";
const RG = `${SUB}/resourcegroups/{resourceGroupName}`;
const RG_CASED = `${SUB}/resourceGroups/{resourceGroupName}`;
const DEP = `${RG}/providers/Microsoft.Resources/deployments`;
const RES = `${RG}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}`;
const PA = "/providers/Microsoft.Authorization/policyAssignments";
const SUB_PA = `${SUB}${PA}`;
const PDEF = `${SUB}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}`;
const TAG = `${SUB}/tagNames/{tagName}`;
const TAG_VALUE = `${TAG}/tagValues/{tagValue}`;
const PA_ID = "/{policyAssignmentId}";
const SCOPE_PA = "/{scope}/providers/Microsoft.Authorization/policyAssignments";
const SCOPE_PA_NAME = `${SCOPE_PA}/{policyAssignmentName}`;

/** 100% of the operations defined in the Resource Management OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  ep("POST", "/providers/Microsoft.Resources/calculateTemplateHash", "Deployments_CalculateTemplateHash"),
  ep("GET", "/providers/{resourceProviderNamespace}/operations", "ResourceProviderOperationDetails_List"),
  ep("GET", `${SUB}/providers`, "Providers_List"),
  ep("GET", SUB_PA, "PolicyAssignments_List"),
  ep("DELETE", PDEF, "PolicyDefinitions_Delete"),
  ep("GET", PDEF, "PolicyDefinitions_Get"),
  ep("PUT", PDEF, "PolicyDefinitions_CreateOrUpdate"),
  ep("GET", `${SUB}/providers/{resourceProviderNamespace}`, "Providers_Get"),
  ep("POST", `${SUB}/providers/{resourceProviderNamespace}/register`, "Providers_Register"),
  ep("POST", `${SUB}/providers/{resourceProviderNamespace}/unregister`, "Providers_Unregister"),
  ep("GET", `${RG_CASED}${PA}`, "PolicyAssignments_ListForResourceGroup"),
  ep("GET", `${RG_CASED}/resources`, "ResourceGroups_ListResources"),
  ep("POST", `${SUB}/resourceGroups/{sourceResourceGroupName}/moveResources`, "Resources_MoveResources"),
  ep("GET", `${SUB}/resourcegroups`, "ResourceGroups_List"),
  ep("DELETE", RG, "ResourceGroups_Delete"),
  ep("GET", RG, "ResourceGroups_Get"),
  ep("HEAD", RG, "ResourceGroups_CheckExistence"),
  ep("PATCH", RG, "ResourceGroups_Patch"),
  ep("PUT", RG, "ResourceGroups_CreateOrUpdate"),
  ep("GET", `${RG}/deployments/{deploymentName}/operations`, "DeploymentOperations_List"),
  ep("GET", `${RG}/deployments/{deploymentName}/operations/{operationId}`, "DeploymentOperations_Get"),
  ep("GET", `${DEP}/`, "Deployments_List"),
  ep("DELETE", `${DEP}/{deploymentName}`, "Deployments_Delete"),
  ep("GET", `${DEP}/{deploymentName}`, "Deployments_Get"),
  ep("HEAD", `${DEP}/{deploymentName}`, "Deployments_CheckExistence"),
  ep("PUT", `${DEP}/{deploymentName}`, "Deployments_CreateOrUpdate"),
  ep("POST", `${DEP}/{deploymentName}/cancel`, "Deployments_Cancel"),
  ep("POST", `${DEP}/{deploymentName}/validate`, "Deployments_Validate"),
  ep("DELETE", RES, "Resources_Delete"),
  ep("GET", RES, "Resources_Get"),
  ep("HEAD", RES, "Resources_CheckExistence"),
  ep("PATCH", RES, "Resources_Update"),
  ep("PUT", RES, "Resources_CreateOrUpdate"),
  ep("GET", `${RES}providers/Microsoft.Authorization/policyAssignments`, "PolicyAssignments_ListForResource"),
  ep("GET", `${SUB}/resources`, "Resources_List"),
  ep("GET", `${SUB}/tagNames`, "Tags_List"),
  ep("DELETE", TAG, "Tags_Delete"),
  ep("PUT", TAG, "Tags_CreateOrUpdate"),
  ep("DELETE", TAG_VALUE, "Tags_DeleteValue"),
  ep("PUT", TAG_VALUE, "Tags_CreateOrUpdateValue"),
  ep("DELETE", PA_ID, "PolicyAssignments_DeleteById"),
  ep("GET", PA_ID, "PolicyAssignments_GetById"),
  ep("PUT", PA_ID, "PolicyAssignments_CreateById"),
  ep("GET", SCOPE_PA, "PolicyAssignments_ListForScope"),
  ep("DELETE", SCOPE_PA_NAME, "PolicyAssignments_Delete"),
  ep("GET", SCOPE_PA_NAME, "PolicyAssignments_Get"),
  ep("PUT", SCOPE_PA_NAME, "PolicyAssignments_Create"),
];

const BASE_URL = "https://management.azure.com";
const API_VERSION = "2015-11-01";
const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const RESOURCE_PATH_PARAMS: ReadonlySet<string> = new Set([
  "parentResourcePath",
  "resourceType",
  "policyAssignmentId",
  "scope",
]);
const MAX_RETRY_DELAY_MS = 2_000;
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const MAX_JSON_DEPTH = 64;

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

function header(value: string): string {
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

function abortError(): Error {
  return new DOMException("The operation was aborted.", "AbortError");
}

/** Reject `../`, `..%2f` and encoded-dot traversal inside one path segment. */
function assertSafeSegment(value: string): void {
  const decoded = (() => {
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  })();
  for (const candidate of [value, decoded]) {
    if (/(^|[/\\])\.\.?([/\\]|$)/.test(candidate) || candidate.split(/[/\\]/).some((part) => part === "..")) {
      throw new Error("Path traversal segment rejected");
    }
  }
}

function encodeResourcePath(value: string): string {
  const parts = value.split("/").filter((part) => part.length > 0);
  if (parts.length === 0) {
    throw new Error("Missing path parameter");
  }
  return `/${parts
    .map((part) => {
      assertSafeSegment(part);
      return encodeURIComponent(part);
    })
    .join("/")}`;
}

/** Fill `{placeholders}` of a path template from positional parameter values. */
function fillPath(template: string, values: readonly string[]): string {
  let index = 0;
  return template
    .replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = values[index++];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      if (RESOURCE_PATH_PARAMS.has(key)) {
        return encodeResourcePath(value);
      }
      assertSafeSegment(value);
      return encodeURIComponent(value);
    })
    .replace(/\/{2,}/g, "/");
}

/** Reject prototype-polluting keys and overly deep payloads. */
function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      assertSafeJson(entry, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value)) {
      if (POLLUTION_KEYS.has(key)) {
        throw new Error(`Unsafe object key rejected: ${key}`);
      }
      assertSafeJson((value as Record<string, unknown>)[key], depth + 1);
    }
  }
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
  private readonly sleepFn: (ms: number) => Promise<void>;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.sleepFn = options.sleep ?? sleep;
  }

  /** Strip the bearer token from anything that may surface to a caller. */
  private redact(message: string): string {
    const token = this.token;
    if (token === undefined || token.length === 0) {
      return message;
    }
    return message.split(token).join("[redacted]");
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (POLLUTION_KEYS.has(key)) {
        throw new Error(`Unsafe query parameter rejected: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, header(String(value)));
      }
    }
    return url;
  }

  /** `POST /providers/Microsoft.Resources/calculateTemplateHash` - calculates the hash of a template. */
  async calculateTemplateHash(
    template: Readonly<Record<string, unknown>>,
    options: RequestOptions = {}
  ): Promise<TemplateHashResult> {
    return this.call<TemplateHashResult>(
      "POST",
      "/providers/Microsoft.Resources/calculateTemplateHash",
      [],
      options.signal,
      undefined,
      template
    );
  }

  /** `GET /providers/{resourceProviderNamespace}/operations` - lists resource provider operations. */
  async listResourceProviderOperations(
    resourceProviderNamespace: string,
    options: RequestOptions = {}
  ): Promise<ResourceProviderOperationDetailListResult> {
    return this.call<ResourceProviderOperationDetailListResult>(
      "GET",
      "/providers/{resourceProviderNamespace}/operations",
      [resourceProviderNamespace],
      options.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers` - lists resource providers of a subscription. */
  async listProviders(
    subscriptionId: string,
    params: { top?: number } = {},
    options: RequestOptions = {}
  ): Promise<ProviderListResult> {
    return this.call<ProviderListResult>("GET", `${SUB}/providers`, [subscriptionId], options.signal, {
      "$top": params.top,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments`. */
  async listPolicyAssignments(
    subscriptionId: string,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    return this.call<PolicyAssignmentListResult>("GET", SUB_PA, [subscriptionId], options.signal, {
      "$filter": params.filter,
    });
  }

  /** `DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}`. */
  async deletePolicyDefinition(
    subscriptionId: string,
    policyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("DELETE", PDEF, [subscriptionId, policyDefinitionName], options.signal);
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}`. */
  async getPolicyDefinition(
    subscriptionId: string,
    policyDefinitionName: string,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.call<PolicyDefinition>("GET", PDEF, [subscriptionId, policyDefinitionName], options.signal);
  }

  /** `PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}`. */
  async createOrUpdatePolicyDefinition(
    subscriptionId: string,
    policyDefinitionName: string,
    body: PolicyDefinition,
    options: RequestOptions = {}
  ): Promise<PolicyDefinition> {
    return this.call<PolicyDefinition>(
      "PUT",
      PDEF,
      [subscriptionId, policyDefinitionName],
      options.signal,
      undefined,
      body
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}` - gets a resource provider. */
  async getProvider(
    subscriptionId: string,
    resourceProviderNamespace: string,
    options: RequestOptions = {}
  ): Promise<Provider> {
    return this.call<Provider>(
      "GET",
      `${SUB}/providers/{resourceProviderNamespace}`,
      [subscriptionId, resourceProviderNamespace],
      options.signal
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/register`. */
  async registerProvider(
    subscriptionId: string,
    resourceProviderNamespace: string,
    options: RequestOptions = {}
  ): Promise<Provider> {
    return this.call<Provider>(
      "POST",
      `${SUB}/providers/{resourceProviderNamespace}/register`,
      [subscriptionId, resourceProviderNamespace],
      options.signal
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{resourceProviderNamespace}/unregister`. */
  async unregisterProvider(
    subscriptionId: string,
    resourceProviderNamespace: string,
    options: RequestOptions = {}
  ): Promise<Provider> {
    return this.call<Provider>(
      "POST",
      `${SUB}/providers/{resourceProviderNamespace}/unregister`,
      [subscriptionId, resourceProviderNamespace],
      options.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments`. */
  async listPolicyAssignmentsForResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    return this.call<PolicyAssignmentListResult>(
      "GET",
      `${RG_CASED}${PA}`,
      [subscriptionId, resourceGroupName],
      options.signal,
      { "$filter": params.filter }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/resources`. */
  async listResourceGroupResources(
    subscriptionId: string,
    resourceGroupName: string,
    params: { filter?: string; top?: number } = {},
    options: RequestOptions = {}
  ): Promise<ResourceListResult> {
    return this.call<ResourceListResult>(
      "GET",
      `${RG_CASED}/resources`,
      [subscriptionId, resourceGroupName],
      options.signal,
      { "$filter": params.filter, "$top": params.top }
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{sourceResourceGroupName}/moveResources`. */
  async moveResources(
    subscriptionId: string,
    sourceResourceGroupName: string,
    body: ResourcesMoveInfo,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call(
      "POST",
      `${SUB}/resourceGroups/{sourceResourceGroupName}/moveResources`,
      [subscriptionId, sourceResourceGroupName],
      options.signal,
      undefined,
      body
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups` - gets a collection of resource groups. */
  async listResourceGroups(
    subscriptionId: string,
    params: { filter?: string; top?: number } = {},
    options: RequestOptions = {}
  ): Promise<ResourceGroupListResult> {
    return this.call<ResourceGroupListResult>(
      "GET",
      `${SUB}/resourcegroups`,
      [subscriptionId],
      options.signal,
      { "$filter": params.filter, "$top": params.top }
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`. */
  async deleteResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("DELETE", RG, [subscriptionId, resourceGroupName], options.signal);
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`. */
  async getResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<ResourceGroup> {
    return this.call<ResourceGroup>("GET", RG, [subscriptionId, resourceGroupName], options.signal);
  }

  /** `HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}` - checks existence. */
  async checkResourceGroupExistence(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.exists(RG, [subscriptionId, resourceGroupName], options.signal);
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`. */
  async patchResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    body: ResourceGroup,
    options: RequestOptions = {}
  ): Promise<ResourceGroup> {
    return this.call<ResourceGroup>(
      "PATCH",
      RG,
      [subscriptionId, resourceGroupName],
      options.signal,
      undefined,
      body
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}`. */
  async createOrUpdateResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    body: ResourceGroup,
    options: RequestOptions = {}
  ): Promise<ResourceGroup> {
    return this.call<ResourceGroup>(
      "PUT",
      RG,
      [subscriptionId, resourceGroupName],
      options.signal,
      undefined,
      body
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations`. */
  async listDeploymentOperations(
    subscriptionId: string,
    resourceGroupName: string,
    deploymentName: string,
    params: { top?: number } = {},
    options: RequestOptions = {}
  ): Promise<DeploymentOperationsListResult> {
    return this.call<DeploymentOperationsListResult>(
      "GET",
      `${RG}/deployments/{deploymentName}/operations`,
      [subscriptionId, resourceGroupName, deploymentName],
      options.signal,
      { "$top": params.top }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/deployments/{deploymentName}/operations/{operationId}`. */
  async getDeploymentOperation(
    subscriptionId: string,
    resourceGroupName: string,
    deploymentName: string,
    operationId: string,
    options: RequestOptions = {}
  ): Promise<DeploymentOperation> {
    return this.call<DeploymentOperation>(
      "GET",
      `${RG}/deployments/{deploymentName}/operations/{operationId}`,
      [subscriptionId, resourceGroupName, deploymentName, operationId],
      options.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/`. */
  async listDeployments(
    subscriptionId: string,
    resourceGroupName: string,
    params: { filter?: string; top?: number } = {},
    options: RequestOptions = {}
  ): Promise<DeploymentListResult> {
    return this.call<DeploymentListResult>(
      "GET",
      `${DEP}/`,
      [subscriptionId, resourceGroupName],
      options.signal,
      { "$filter": params.filter, "$top": params.top }
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}`. */
  async deleteDeployment(
    subscriptionId: string,
    resourceGroupName: string,
    deploymentName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call(
      "DELETE",
      `${DEP}/{deploymentName}`,
      [subscriptionId, resourceGroupName, deploymentName],
      options.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}`. */
  async getDeployment(
    subscriptionId: string,
    resourceGroupName: string,
    deploymentName: string,
    options: RequestOptions = {}
  ): Promise<DeploymentExtended> {
    return this.call<DeploymentExtended>(
      "GET",
      `${DEP}/{deploymentName}`,
      [subscriptionId, resourceGroupName, deploymentName],
      options.signal
    );
  }

  /** `HEAD /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}`. */
  async checkDeploymentExistence(
    subscriptionId: string,
    resourceGroupName: string,
    deploymentName: string,
    options: RequestOptions = {}
  ): Promise<boolean> {
    return this.exists(
      `${DEP}/{deploymentName}`,
      [subscriptionId, resourceGroupName, deploymentName],
      options.signal
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}`. */
  async createOrUpdateDeployment(
    subscriptionId: string,
    resourceGroupName: string,
    deploymentName: string,
    body: Deployment,
    options: RequestOptions = {}
  ): Promise<DeploymentExtended> {
    return this.call<DeploymentExtended>(
      "PUT",
      `${DEP}/{deploymentName}`,
      [subscriptionId, resourceGroupName, deploymentName],
      options.signal,
      undefined,
      body
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/cancel`. */
  async cancelDeployment(
    subscriptionId: string,
    resourceGroupName: string,
    deploymentName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call(
      "POST",
      `${DEP}/{deploymentName}/cancel`,
      [subscriptionId, resourceGroupName, deploymentName],
      options.signal
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Resources/deployments/{deploymentName}/validate`. */
  async validateDeployment(
    subscriptionId: string,
    resourceGroupName: string,
    deploymentName: string,
    body: Deployment,
    options: RequestOptions = {}
  ): Promise<DeploymentValidateResult> {
    return this.call<DeploymentValidateResult>(
      "POST",
      `${DEP}/{deploymentName}/validate`,
      [subscriptionId, resourceGroupName, deploymentName],
      options.signal,
      undefined,
      body
    );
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
    await this.call(
      "DELETE",
      RES,
      [subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName],
      options.signal
    );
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
    return this.call<GenericResource>(
      "GET",
      RES,
      [subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName],
      options.signal
    );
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
    return this.exists(
      RES,
      [subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName],
      options.signal
    );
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
    return this.call<GenericResource>(
      "PATCH",
      RES,
      [subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName],
      options.signal,
      undefined,
      body
    );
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
    return this.call<GenericResource>(
      "PUT",
      RES,
      [subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName],
      options.signal,
      undefined,
      body
    );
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
    return this.call<PolicyAssignmentListResult>(
      "GET",
      `${RES}providers/Microsoft.Authorization/policyAssignments`,
      [subscriptionId, resourceGroupName, resourceProviderNamespace, parentResourcePath, resourceType, resourceName],
      options.signal,
      { "$filter": params.filter }
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resources` - gets all resources of a subscription. */
  async listResources(
    subscriptionId: string,
    params: { filter?: string; top?: number } = {},
    options: RequestOptions = {}
  ): Promise<ResourceListResult> {
    return this.call<ResourceListResult>("GET", `${SUB}/resources`, [subscriptionId], options.signal, {
      "$filter": params.filter,
      "$top": params.top,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/tagNames` - gets subscription resource tags. */
  async listTags(subscriptionId: string, options: RequestOptions = {}): Promise<TagsListResult> {
    return this.call<TagsListResult>("GET", `${SUB}/tagNames`, [subscriptionId], options.signal);
  }

  /** `DELETE /subscriptions/{subscriptionId}/tagNames/{tagName}`. */
  async deleteTag(subscriptionId: string, tagName: string, options: RequestOptions = {}): Promise<void> {
    await this.call("DELETE", TAG, [subscriptionId, tagName], options.signal);
  }

  /** `PUT /subscriptions/{subscriptionId}/tagNames/{tagName}`. */
  async createOrUpdateTag(
    subscriptionId: string,
    tagName: string,
    options: RequestOptions = {}
  ): Promise<TagDetails> {
    return this.call<TagDetails>("PUT", TAG, [subscriptionId, tagName], options.signal);
  }

  /** `DELETE /subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}`. */
  async deleteTagValue(
    subscriptionId: string,
    tagName: string,
    tagValue: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.call("DELETE", TAG_VALUE, [subscriptionId, tagName, tagValue], options.signal);
  }

  /** `PUT /subscriptions/{subscriptionId}/tagNames/{tagName}/tagValues/{tagValue}`. */
  async createOrUpdateTagValue(
    subscriptionId: string,
    tagName: string,
    tagValue: string,
    options: RequestOptions = {}
  ): Promise<TagValue> {
    return this.call<TagValue>("PUT", TAG_VALUE, [subscriptionId, tagName, tagValue], options.signal);
  }

  /** `DELETE /{policyAssignmentId}` - deletes a policy assignment by ID. */
  async deletePolicyAssignmentById(policyAssignmentId: string, options: RequestOptions = {}): Promise<PolicyAssignment> {
    return this.call<PolicyAssignment>("DELETE", PA_ID, [policyAssignmentId], options.signal);
  }

  /** `GET /{policyAssignmentId}` - gets a policy assignment by ID. */
  async getPolicyAssignmentById(policyAssignmentId: string, options: RequestOptions = {}): Promise<PolicyAssignment> {
    return this.call<PolicyAssignment>("GET", PA_ID, [policyAssignmentId], options.signal);
  }

  /** `PUT /{policyAssignmentId}` - creates a policy assignment by ID. */
  async createPolicyAssignmentById(
    policyAssignmentId: string,
    body: PolicyAssignment,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    return this.call<PolicyAssignment>("PUT", PA_ID, [policyAssignmentId], options.signal, undefined, body);
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/policyAssignments`. */
  async listPolicyAssignmentsForScope(
    scope: string,
    params: { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<PolicyAssignmentListResult> {
    return this.call<PolicyAssignmentListResult>("GET", SCOPE_PA, [scope], options.signal, {
      "$filter": params.filter,
    });
  }

  /** `DELETE /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`. */
  async deletePolicyAssignment(
    scope: string,
    policyAssignmentName: string,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    return this.call<PolicyAssignment>("DELETE", SCOPE_PA_NAME, [scope, policyAssignmentName], options.signal);
  }

  /** `GET /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`. */
  async getPolicyAssignment(
    scope: string,
    policyAssignmentName: string,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    return this.call<PolicyAssignment>("GET", SCOPE_PA_NAME, [scope, policyAssignmentName], options.signal);
  }

  /** `PUT /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`. */
  async createPolicyAssignment(
    scope: string,
    policyAssignmentName: string,
    body: PolicyAssignment,
    options: RequestOptions = {}
  ): Promise<PolicyAssignment> {
    return this.call<PolicyAssignment>(
      "PUT",
      SCOPE_PA_NAME,
      [scope, policyAssignmentName],
      options.signal,
      undefined,
      body
    );
  }

  /** Issue an operation returning the decoded JSON payload. */
  private async call<T>(
    method: string,
    template: string,
    values: readonly string[],
    signal?: AbortSignal,
    query?: Record<string, QueryValue>,
    body?: unknown
  ): Promise<T> {
    const result = await this.sendRaw(method, fillPath(template, values), { query, body, signal });
    return result.data as T;
  }

  /** Issue a HEAD probe and report whether the resource exists. */
  private async exists(template: string, values: readonly string[], signal?: AbortSignal): Promise<boolean> {
    try {
      const result = await this.sendRaw("HEAD", fillPath(template, values), { signal });
      return result.status >= 200 && result.status < 300;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        return false;
      }
      throw error;
    }
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    if (options.body !== undefined) {
      assertSafeJson(options.body);
    }
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw abortError();
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(header(key), header(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${header(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return { status: response.status, data: parsed };
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await this.sleepFn(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (options.signal?.aborted) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await this.sleepFn(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          const message = this.redact(error.message);
          if (message !== error.message) {
            throw new Error(message);
          }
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
    const retryAfter = response.headers.get("Retry-After");
    if (retryAfter !== null) {
      const trimmed = retryAfter.trim();
      const seconds = Number(trimmed);
      if (trimmed.length > 0 && Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(seconds * 1000, MAX_RETRY_DELAY_MS);
      }
      const date = Date.parse(trimmed);
      if (Number.isFinite(date)) {
        return Math.min(Math.max(date - Date.now(), 0), MAX_RETRY_DELAY_MS);
      }
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new ResourcesClient(options)`. */
export function createClient(options: ClientOptions = {}): ResourcesClient {
  return new ResourcesClient(options);
}
