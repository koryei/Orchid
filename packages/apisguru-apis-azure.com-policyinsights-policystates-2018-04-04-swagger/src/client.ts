/**
 * Zero-dependency TypeScript SDK for the Azure Policy Insights policyStates API (2018-04-04).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type PolicyStatesResource = "default" | "latest";

export type PolicyStatesSummaryResource = "latest";

export interface QueryOptions {
  top?: number;
  orderBy?: string;
  select?: string;
  from?: string;
  to?: string;
  filter?: string;
  apply?: string;
}

export interface SummarizeOptions {
  top?: number;
  from?: string;
  to?: string;
  filter?: string;
}

export interface QueryStatesOptions extends QueryOptions {
  policyStatesResource?: PolicyStatesResource;
}

export interface SummarizeStatesOptions extends SummarizeOptions {
  policyStatesSummaryResource?: PolicyStatesSummaryResource;
}

export interface PolicyState {
  "@odata.context"?: string;
  "@odata.id"?: string;
  effectiveParameters?: string;
  isCompliant?: boolean;
  managementGroupIds?: string;
  policyAssignmentId?: string;
  policyAssignmentName?: string;
  policyAssignmentOwner?: string;
  policyAssignmentParameters?: string;
  policyAssignmentScope?: string;
  policyDefinitionAction?: string;
  policyDefinitionCategory?: string;
  policyDefinitionId?: string;
  policyDefinitionName?: string;
  policyDefinitionReferenceId?: string;
  policySetDefinitionCategory?: string;
  policySetDefinitionId?: string;
  policySetDefinitionName?: string;
  policySetDefinitionOwner?: string;
  policySetDefinitionParameters?: string;
  resourceGroup?: string;
  resourceId?: string;
  resourceLocation?: string;
  resourceTags?: string;
  resourceType?: string;
  subscriptionId?: string;
  timestamp?: string;
}

export interface PolicyStatesQueryResults {
  "@odata.context"?: string;
  "@odata.count"?: number;
  value?: PolicyState[];
}

export interface SummaryResults {
  nonCompliantPolicies?: number;
  nonCompliantResources?: number;
  queryResultsUri?: string;
}

export interface PolicyDefinitionSummary {
  effect?: string;
  policyDefinitionId?: string;
  policyDefinitionReferenceId?: string;
  results?: SummaryResults;
}

export interface PolicyAssignmentSummary {
  policyAssignmentId?: string;
  policyDefinitions?: PolicyDefinitionSummary[];
  policySetDefinitionId?: string;
  results?: SummaryResults;
}

export interface Summary {
  "@odata.context"?: string;
  "@odata.id"?: string;
  policyAssignments?: PolicyAssignmentSummary[];
  results?: SummaryResults;
}

export interface SummarizeResults {
  "@odata.context"?: string;
  "@odata.count"?: number;
  value?: Summary[];
}

export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

export interface OperationsListResults {
  "@odata.count"?: number;
  value?: Operation[];
}

export interface ErrorDefinition {
  code?: string;
  message?: string;
}

export interface QueryFailure {
  error?: ErrorDefinition;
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

export interface ManagementGroupScope {
  managementGroupName: string;
  managementGroupsNamespace?: string;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface SubscriptionPolicyAssignmentScope extends SubscriptionScope {
  authorizationNamespace?: string;
  policyAssignmentName: string;
}

export interface SubscriptionPolicyDefinitionScope extends SubscriptionScope {
  authorizationNamespace?: string;
  policyDefinitionName: string;
}

export interface SubscriptionPolicySetDefinitionScope extends SubscriptionScope {
  authorizationNamespace?: string;
  policySetDefinitionName: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface ResourceGroupPolicyAssignmentScope extends ResourceGroupScope {
  authorizationNamespace?: string;
  policyAssignmentName: string;
}

export interface ResourceScope {
  resourceId: string;
}

export interface MetadataScope {
  scope: string;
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

const POLICY_STATES = "/providers/Microsoft.PolicyInsights/policyStates";
const QUERY_RESULTS = `${POLICY_STATES}/{policyStatesResource}/queryResults`;
const SUMMARIZE = `${POLICY_STATES}/{policyStatesSummaryResource}/summarize`;

const MANAGEMENT_GROUP = "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}";
const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const SUBSCRIPTION_POLICY_ASSIGNMENT = `${SUBSCRIPTION}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}`;
const SUBSCRIPTION_POLICY_DEFINITION = `${SUBSCRIPTION}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}`;
const SUBSCRIPTION_POLICY_SET = `${SUBSCRIPTION}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}`;
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const RESOURCE_GROUP_POLICY_ASSIGNMENT = `${SUBSCRIPTION}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}`;
const RESOURCE = "/{resourceId}";
const SCOPE = "/{scope}";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/providers/Microsoft.PolicyInsights/operations", operationId: "Operations_List" },
  {
    method: "POST",
    path: `${MANAGEMENT_GROUP}${QUERY_RESULTS}`,
    operationId: "PolicyStates_ListQueryResultsForManagementGroup",
  },
  {
    method: "POST",
    path: `${MANAGEMENT_GROUP}${SUMMARIZE}`,
    operationId: "PolicyStates_SummarizeForManagementGroup",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION}${QUERY_RESULTS}`,
    operationId: "PolicyStates_ListQueryResultsForSubscription",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION}${SUMMARIZE}`,
    operationId: "PolicyStates_SummarizeForSubscription",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION_POLICY_ASSIGNMENT}${QUERY_RESULTS}`,
    operationId: "PolicyStates_ListQueryResultsForSubscriptionLevelPolicyAssignment",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION_POLICY_ASSIGNMENT}${SUMMARIZE}`,
    operationId: "PolicyStates_SummarizeForSubscriptionLevelPolicyAssignment",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION_POLICY_DEFINITION}${QUERY_RESULTS}`,
    operationId: "PolicyStates_ListQueryResultsForPolicyDefinition",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION_POLICY_DEFINITION}${SUMMARIZE}`,
    operationId: "PolicyStates_SummarizeForPolicyDefinition",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION_POLICY_SET}${QUERY_RESULTS}`,
    operationId: "PolicyStates_ListQueryResultsForPolicySetDefinition",
  },
  {
    method: "POST",
    path: `${SUBSCRIPTION_POLICY_SET}${SUMMARIZE}`,
    operationId: "PolicyStates_SummarizeForPolicySetDefinition",
  },
  {
    method: "POST",
    path: `${RESOURCE_GROUP}${QUERY_RESULTS}`,
    operationId: "PolicyStates_ListQueryResultsForResourceGroup",
  },
  {
    method: "POST",
    path: `${RESOURCE_GROUP}${SUMMARIZE}`,
    operationId: "PolicyStates_SummarizeForResourceGroup",
  },
  {
    method: "POST",
    path: `${RESOURCE_GROUP_POLICY_ASSIGNMENT}${QUERY_RESULTS}`,
    operationId: "PolicyStates_ListQueryResultsForResourceGroupLevelPolicyAssignment",
  },
  {
    method: "POST",
    path: `${RESOURCE_GROUP_POLICY_ASSIGNMENT}${SUMMARIZE}`,
    operationId: "PolicyStates_SummarizeForResourceGroupLevelPolicyAssignment",
  },
  {
    method: "POST",
    path: `${RESOURCE}${QUERY_RESULTS}`,
    operationId: "PolicyStates_ListQueryResultsForResource",
  },
  {
    method: "POST",
    path: `${RESOURCE}${SUMMARIZE}`,
    operationId: "PolicyStates_SummarizeForResource",
  },
  {
    method: "GET",
    path: `${SCOPE}${POLICY_STATES}/$metadata`,
    operationId: "PolicyStates_GetMetadata",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-04-04";
const DEFAULT_AUTHORIZATION_NAMESPACE = "Microsoft.Authorization";
const DEFAULT_MANAGEMENT_NAMESPACE = "Microsoft.Management";

type QueryRecord = Record<string, string | number | undefined>;

export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.includes("..") ||
    raw.includes("\\") ||
    /[\r\n\u0000]/.test(raw) ||
    /%2e/i.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function pickQuery(options: QueryOptions): QueryRecord {
  return {
    "$top": options.top,
    "$orderby": options.orderBy,
    "$select": options.select,
    "$from": options.from,
    "$to": options.to,
    "$filter": options.filter,
    "$apply": options.apply,
  };
}

function managementGroupPath(params: ManagementGroupScope): string {
  return buildPath(MANAGEMENT_GROUP, {
    managementGroupsNamespace: params.managementGroupsNamespace ?? DEFAULT_MANAGEMENT_NAMESPACE,
    managementGroupName: requireValue("managementGroupName", params.managementGroupName),
  });
}

function subscriptionPath(params: SubscriptionScope): string {
  return buildPath(SUBSCRIPTION, {
    subscriptionId: requireValue("subscriptionId", params.subscriptionId),
  });
}

function authorizationNamespace(params: { authorizationNamespace?: string }): string {
  return params.authorizationNamespace ?? DEFAULT_AUTHORIZATION_NAMESPACE;
}

function subscriptionPolicyAssignmentPath(params: SubscriptionPolicyAssignmentScope): string {
  return buildPath(SUBSCRIPTION_POLICY_ASSIGNMENT, {
    subscriptionId: requireValue("subscriptionId", params.subscriptionId),
    authorizationNamespace: authorizationNamespace(params),
    policyAssignmentName: requireValue("policyAssignmentName", params.policyAssignmentName),
  });
}

function subscriptionPolicyDefinitionPath(params: SubscriptionPolicyDefinitionScope): string {
  return buildPath(SUBSCRIPTION_POLICY_DEFINITION, {
    subscriptionId: requireValue("subscriptionId", params.subscriptionId),
    authorizationNamespace: authorizationNamespace(params),
    policyDefinitionName: requireValue("policyDefinitionName", params.policyDefinitionName),
  });
}

function subscriptionPolicySetPath(params: SubscriptionPolicySetDefinitionScope): string {
  return buildPath(SUBSCRIPTION_POLICY_SET, {
    subscriptionId: requireValue("subscriptionId", params.subscriptionId),
    authorizationNamespace: authorizationNamespace(params),
    policySetDefinitionName: requireValue("policySetDefinitionName", params.policySetDefinitionName),
  });
}

function resourceGroupPath(params: ResourceGroupScope): string {
  return buildPath(RESOURCE_GROUP, {
    subscriptionId: requireValue("subscriptionId", params.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
  });
}

function resourceGroupPolicyAssignmentPath(params: ResourceGroupPolicyAssignmentScope): string {
  return buildPath(RESOURCE_GROUP_POLICY_ASSIGNMENT, {
    subscriptionId: requireValue("subscriptionId", params.subscriptionId),
    resourceGroupName: requireValue("resourceGroupName", params.resourceGroupName),
    authorizationNamespace: authorizationNamespace(params),
    policyAssignmentName: requireValue("policyAssignmentName", params.policyAssignmentName),
  });
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class PolicyStatesClient {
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

  private buildUrl(path: string, query: QueryRecord): string {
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
    query: QueryRecord,
    options: { body?: unknown; text?: boolean } = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (response.ok && options.text) {
          return text as T;
        }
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

  private postQueryResults(
    scopePath: string,
    params: QueryStatesOptions
  ): Promise<PolicyStatesQueryResults | undefined> {
    const resource = params.policyStatesResource ?? "latest";
    return this.request<PolicyStatesQueryResults | undefined>(
      "POST",
      `${scopePath}${POLICY_STATES}/${sanitizePathParam(resource)}/queryResults`,
      pickQuery(params)
    );
  }

  private postSummarize(scopePath: string, params: SummarizeStatesOptions): Promise<SummarizeResults | undefined> {
    const resource = params.policyStatesSummaryResource ?? "latest";
    return this.request<SummarizeResults | undefined>(
      "POST",
      `${scopePath}${POLICY_STATES}/${sanitizePathParam(resource)}/summarize`,
      pickQuery({ top: params.top, from: params.from, to: params.to, filter: params.filter })
    );
  }

  /** Lists available operations. */
  async listOperations(): Promise<OperationsListResults | undefined> {
    return this.request<OperationsListResults | undefined>(
      "GET",
      "/providers/Microsoft.PolicyInsights/operations",
      {}
    );
  }

  /** Queries policy states for the resources under the management group. */
  async listQueryResultsForManagementGroup(
    params: ManagementGroupScope & QueryStatesOptions
  ): Promise<PolicyStatesQueryResults | undefined> {
    return this.postQueryResults(managementGroupPath(params), params);
  }

  /** Summarizes policy states for the resources under the management group. */
  async summarizeForManagementGroup(
    params: ManagementGroupScope & SummarizeStatesOptions
  ): Promise<SummarizeResults | undefined> {
    return this.postSummarize(managementGroupPath(params), params);
  }

  /** Queries policy states for the resources under the subscription. */
  async listQueryResultsForSubscription(
    params: SubscriptionScope & QueryStatesOptions
  ): Promise<PolicyStatesQueryResults | undefined> {
    return this.postQueryResults(subscriptionPath(params), params);
  }

  /** Summarizes policy states for the resources under the subscription. */
  async summarizeForSubscription(
    params: SubscriptionScope & SummarizeStatesOptions
  ): Promise<SummarizeResults | undefined> {
    return this.postSummarize(subscriptionPath(params), params);
  }

  /** Queries policy states for the subscription level policy assignment. */
  async listQueryResultsForSubscriptionLevelPolicyAssignment(
    params: SubscriptionPolicyAssignmentScope & QueryStatesOptions
  ): Promise<PolicyStatesQueryResults | undefined> {
    return this.postQueryResults(subscriptionPolicyAssignmentPath(params), params);
  }

  /** Summarizes policy states for the subscription level policy assignment. */
  async summarizeForSubscriptionLevelPolicyAssignment(
    params: SubscriptionPolicyAssignmentScope & SummarizeStatesOptions
  ): Promise<SummarizeResults | undefined> {
    return this.postSummarize(subscriptionPolicyAssignmentPath(params), params);
  }

  /** Queries policy states for the subscription level policy definition. */
  async listQueryResultsForPolicyDefinition(
    params: SubscriptionPolicyDefinitionScope & QueryStatesOptions
  ): Promise<PolicyStatesQueryResults | undefined> {
    return this.postQueryResults(subscriptionPolicyDefinitionPath(params), params);
  }

  /** Summarizes policy states for the subscription level policy definition. */
  async summarizeForPolicyDefinition(
    params: SubscriptionPolicyDefinitionScope & SummarizeStatesOptions
  ): Promise<SummarizeResults | undefined> {
    return this.postSummarize(subscriptionPolicyDefinitionPath(params), params);
  }

  /** Queries policy states for the subscription level policy set definition. */
  async listQueryResultsForPolicySetDefinition(
    params: SubscriptionPolicySetDefinitionScope & QueryStatesOptions
  ): Promise<PolicyStatesQueryResults | undefined> {
    return this.postQueryResults(subscriptionPolicySetPath(params), params);
  }

  /** Summarizes policy states for the subscription level policy set definition. */
  async summarizeForPolicySetDefinition(
    params: SubscriptionPolicySetDefinitionScope & SummarizeStatesOptions
  ): Promise<SummarizeResults | undefined> {
    return this.postSummarize(subscriptionPolicySetPath(params), params);
  }

  /** Queries policy states for the resources under the resource group. */
  async listQueryResultsForResourceGroup(
    params: ResourceGroupScope & QueryStatesOptions
  ): Promise<PolicyStatesQueryResults | undefined> {
    return this.postQueryResults(resourceGroupPath(params), params);
  }

  /** Summarizes policy states for the resources under the resource group. */
  async summarizeForResourceGroup(
    params: ResourceGroupScope & SummarizeStatesOptions
  ): Promise<SummarizeResults | undefined> {
    return this.postSummarize(resourceGroupPath(params), params);
  }

  /** Queries policy states for the resource group level policy assignment. */
  async listQueryResultsForResourceGroupLevelPolicyAssignment(
    params: ResourceGroupPolicyAssignmentScope & QueryStatesOptions
  ): Promise<PolicyStatesQueryResults | undefined> {
    return this.postQueryResults(resourceGroupPolicyAssignmentPath(params), params);
  }

  /** Summarizes policy states for the resource group level policy assignment. */
  async summarizeForResourceGroupLevelPolicyAssignment(
    params: ResourceGroupPolicyAssignmentScope & SummarizeStatesOptions
  ): Promise<SummarizeResults | undefined> {
    return this.postSummarize(resourceGroupPolicyAssignmentPath(params), params);
  }

  /** Queries policy states for the resource. */
  async listQueryResultsForResource(
    params: ResourceScope & QueryStatesOptions
  ): Promise<PolicyStatesQueryResults | undefined> {
    const scope = buildPath(RESOURCE, { resourceId: requireValue("resourceId", params.resourceId) });
    return this.postQueryResults(scope, params);
  }

  /** Summarizes policy states for the resource. */
  async summarizeForResource(
    params: ResourceScope & SummarizeStatesOptions
  ): Promise<SummarizeResults | undefined> {
    const scope = buildPath(RESOURCE, { resourceId: requireValue("resourceId", params.resourceId) });
    return this.postSummarize(scope, params);
  }

  /** Gets the OData metadata XML document for a scope. */
  async getMetadata(params: MetadataScope): Promise<string> {
    const scope = buildPath(SCOPE, { scope: requireValue("scope", params.scope) });
    return this.request<string>("GET", `${scope}${POLICY_STATES}/$metadata`, {}, { text: true });
  }
}

export function createClient(options: ClientOptions = {}): PolicyStatesClient {
  return new PolicyStatesClient(options);
}
