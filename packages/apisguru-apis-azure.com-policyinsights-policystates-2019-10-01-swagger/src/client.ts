/**
 * Zero-dependency TypeScript SDK for Azure Policy Insights policy states
 * (`apisguru-apis-azure.com-policyinsights-policystates-2019-10-01-swagger`).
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
    path: "/providers/Microsoft.PolicyInsights/operations",
    operationId: "Operations_List",
  },
  {
    method: "POST",
    path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
    operationId: "PolicyStates_ListQueryResultsForManagementGroup",
  },
  {
    method: "POST",
    path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
    operationId: "PolicyStates_SummarizeForManagementGroup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/latest/triggerEvaluation",
    operationId: "PolicyStates_TriggerSubscriptionEvaluation",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
    operationId: "PolicyStates_ListQueryResultsForSubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
    operationId: "PolicyStates_SummarizeForSubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
    operationId: "PolicyStates_ListQueryResultsForSubscriptionLevelPolicyAssignment",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
    operationId: "PolicyStates_SummarizeForSubscriptionLevelPolicyAssignment",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
    operationId: "PolicyStates_ListQueryResultsForPolicyDefinition",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
    operationId: "PolicyStates_SummarizeForPolicyDefinition",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
    operationId: "PolicyStates_ListQueryResultsForPolicySetDefinition",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
    operationId: "PolicyStates_SummarizeForPolicySetDefinition",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/latest/triggerEvaluation",
    operationId: "PolicyStates_TriggerResourceGroupEvaluation",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
    operationId: "PolicyStates_ListQueryResultsForResourceGroup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
    operationId: "PolicyStates_SummarizeForResourceGroup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
    operationId: "PolicyStates_ListQueryResultsForResourceGroupLevelPolicyAssignment",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
    operationId: "PolicyStates_SummarizeForResourceGroupLevelPolicyAssignment",
  },
  {
    method: "POST",
    path: "/{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
    operationId: "PolicyStates_ListQueryResultsForResource",
  },
  {
    method: "POST",
    path: "/{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
    operationId: "PolicyStates_SummarizeForResource",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** OData query options shared by the policy states operations. */
export interface QueryOptions {
  /** Maximum number of records to return (`$top`). */
  top?: number;
  /** Ordering expression using OData notation (`$orderby`). */
  orderBy?: string;
  /** Select expression limiting the returned columns (`$select`). */
  select?: string;
  /** ISO 8601 start of the queried interval (`$from`). */
  from?: string;
  /** ISO 8601 end of the queried interval (`$to`). */
  to?: string;
  /** OData filter expression (`$filter`). */
  filter?: string;
  /** OData apply expression for aggregations (`$apply`). */
  apply?: string;
  /** OData expand expression, e.g. `policyEvaluationDetails` (`$expand`). */
  expand?: string;
}

/** Parameters shared by every operation. */
export interface CommonParams extends QueryOptions {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Azure Policy Insights error object. */
export interface QueryFailure {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

/** One policy state record. */
export interface PolicyState {
  readonly "@odata.context"?: string;
  readonly "@odata.id"?: string;
  readonly complianceState?: string;
  readonly effectiveParameters?: string;
  readonly isCompliant?: boolean;
  readonly managementGroupIds?: string;
  readonly policyAssignmentId?: string;
  readonly policyAssignmentName?: string;
  readonly policyAssignmentOwner?: string;
  readonly policyAssignmentParameters?: string;
  readonly policyAssignmentScope?: string;
  readonly policyDefinitionAction?: string;
  readonly policyDefinitionCategory?: string;
  readonly policyDefinitionGroupNames?: readonly string[];
  readonly policyDefinitionId?: string;
  readonly policyDefinitionName?: string;
  readonly policyDefinitionReferenceId?: string;
  readonly policySetDefinitionCategory?: string;
  readonly policySetDefinitionId?: string;
  readonly policySetDefinitionName?: string;
  readonly policySetDefinitionOwner?: string;
  readonly policySetDefinitionParameters?: string;
  readonly resourceGroup?: string;
  readonly resourceId?: string;
  readonly resourceLocation?: string;
  readonly resourceTags?: string;
  readonly resourceType?: string;
  readonly subscriptionId?: string;
  readonly timestamp?: string;
}

/** Query results page. */
export interface PolicyStatesQueryResults {
  readonly "@odata.context"?: string;
  readonly "@odata.count"?: number;
  readonly value?: readonly PolicyState[];
}

/** Compliance rollup for one compliance state. */
export interface ComplianceDetail {
  readonly complianceState?: string;
  readonly count?: number;
}

/** Compliance summary at one level. */
export interface SummaryResults {
  readonly nonCompliantPolicies?: number;
  readonly nonCompliantResources?: number;
  readonly policyDetails?: readonly ComplianceDetail[];
  readonly policyGroupDetails?: readonly ComplianceDetail[];
  readonly queryResultsUri?: string;
  readonly resourceDetails?: readonly ComplianceDetail[];
}

/** Policy definition summary. */
export interface PolicyDefinitionSummary {
  readonly effect?: string;
  readonly policyDefinitionGroupNames?: readonly string[];
  readonly policyDefinitionId?: string;
  readonly policyDefinitionReferenceId?: string;
  readonly results?: SummaryResults;
}

/** Policy definition group summary. */
export interface PolicyGroupSummary {
  readonly policyGroupName?: string;
  readonly results?: SummaryResults;
}

/** Policy assignment summary. */
export interface PolicyAssignmentSummary {
  readonly policyAssignmentId?: string;
  readonly policyDefinitions?: readonly PolicyDefinitionSummary[];
  readonly policyGroups?: readonly PolicyGroupSummary[];
  readonly policySetDefinitionId?: string;
  readonly results?: SummaryResults;
}

/** One policy compliance summary. */
export interface Summary {
  readonly "@odata.context"?: string;
  readonly "@odata.id"?: string;
  readonly policyAssignments?: readonly PolicyAssignmentSummary[];
  readonly results?: SummaryResults;
}

/** Summarize action results. */
export interface SummarizeResults {
  readonly "@odata.context"?: string;
  readonly "@odata.count"?: number;
  readonly value?: readonly Summary[];
}

/** One available operation. */
export interface Operation {
  readonly name?: string;
  readonly display?: {
    readonly description?: string;
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
}

/** List of available operations. */
export interface OperationsListResults {
  readonly "@odata.count"?: number;
  readonly value?: readonly Operation[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root (defaults to the Azure Resource Manager host). */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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
const DEFAULT_API_VERSION = "2019-10-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const OPERATIONS_PATH = "/providers/Microsoft.PolicyInsights/operations";
const MG_QUERY_PATH =
  "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const MG_SUMMARY_PATH =
  "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";
const SUB_TRIGGER_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/latest/triggerEvaluation";
const SUB_QUERY_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const SUB_SUMMARY_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";
const SUB_ASSIGNMENT_QUERY_PATH =
  "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const SUB_ASSIGNMENT_SUMMARY_PATH =
  "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";
const SUB_DEFINITION_QUERY_PATH =
  "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const SUB_DEFINITION_SUMMARY_PATH =
  "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";
const SUB_SET_QUERY_PATH =
  "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const SUB_SET_SUMMARY_PATH =
  "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";
const RG_TRIGGER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/latest/triggerEvaluation";
const RG_QUERY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const RG_SUMMARY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";
const RG_ASSIGNMENT_QUERY_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const RG_ASSIGNMENT_SUMMARY_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";
const RESOURCE_QUERY_PATH =
  "/{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const RESOURCE_SUMMARY_PATH =
  "/{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";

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

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/** Parameters of the management group operations. */
export interface ManagementGroupParams extends CommonParams {
  /** The namespace for Microsoft Management RP (`Microsoft.Management`). */
  managementGroupsNamespace: string;
  /** Management group name. */
  managementGroupName: string;
}

/** Parameters of the subscription scoped operations. */
export interface SubscriptionParams extends CommonParams {
  /** Microsoft Azure subscription ID. */
  subscriptionId: string;
}

/** Parameters of the resource group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  /** Resource group name. */
  resourceGroupName: string;
}

/** Parameters of the authorization scoped operations. */
export interface AuthorizationParams extends SubscriptionParams {
  /** The namespace for Microsoft Authorization RP. */
  authorizationNamespace: string;
}

/** Parameters of the subscription level policy assignment operations. */
export interface SubscriptionPolicyAssignmentParams extends AuthorizationParams {
  /** Policy assignment name. */
  policyAssignmentName: string;
}

/** Parameters of the resource group level policy assignment operations. */
export interface ResourceGroupPolicyAssignmentParams extends ResourceGroupParams {
  /** The namespace for Microsoft Authorization RP. */
  authorizationNamespace: string;
  /** Policy assignment name. */
  policyAssignmentName: string;
}

/** Parameters of the subscription level policy definition operations. */
export interface PolicyDefinitionParams extends AuthorizationParams {
  /** Policy definition name. */
  policyDefinitionName: string;
}

/** Parameters of the subscription level policy set definition operations. */
export interface PolicySetDefinitionParams extends AuthorizationParams {
  /** Policy set definition name. */
  policySetDefinitionName: string;
}

/** Parameters of the resource scoped operations. */
export interface ResourceParams extends CommonParams {
  /** Resource ID (sent without additional URL encoding). */
  resourceId: string;
}

/** Parameters of a `queryResults` operation. */
export interface QueryParams extends CommonParams {
  /** `latest` for the latest state(s), `default` for all state(s). */
  policyStatesResource: string;
}

/** Parameters of a `summarize` operation. */
export interface SummaryParams extends CommonParams {
  /** The virtual resource for summarize; `latest` is the only allowed value. */
  policyStatesSummaryResource: string;
}

/**
 * Typed client for Azure Policy Insights policy states.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const states = await client.listQueryResultsForSubscription({
 *   subscriptionId,
 *   policyStatesResource: "latest",
 *   top: 10,
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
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
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute URL for an endpoint path, rejecting foreign origins. */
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

  /** `GET /providers/Microsoft.PolicyInsights/operations` — lists available operations. */
  async listOperations(params: CommonParams = {}): Promise<OperationsListResults> {
    return this.request<OperationsListResults>("GET", OPERATIONS_PATH, params);
  }

  /** Queries policy states under a management group. */
  async listQueryResultsForManagementGroup(
    params: ManagementGroupParams & QueryParams
  ): Promise<PolicyStatesQueryResults> {
    return this.request<PolicyStatesQueryResults>("POST", this.resolve(MG_QUERY_PATH, params), params);
  }

  /** Summarizes policy states under a management group. */
  async summarizeForManagementGroup(
    params: ManagementGroupParams & SummaryParams
  ): Promise<SummarizeResults> {
    return this.request<SummarizeResults>("POST", this.resolve(MG_SUMMARY_PATH, params), params);
  }

  /** Triggers a policy evaluation scan for a subscription. */
  async triggerSubscriptionEvaluation(params: SubscriptionParams): Promise<void> {
    await this.send(
      "POST",
      this.resolve(SUB_TRIGGER_PATH, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** Queries policy states under a subscription. */
  async listQueryResultsForSubscription(
    params: SubscriptionParams & QueryParams
  ): Promise<PolicyStatesQueryResults> {
    return this.request<PolicyStatesQueryResults>("POST", this.resolve(SUB_QUERY_PATH, params), params);
  }

  /** Summarizes policy states under a subscription. */
  async summarizeForSubscription(params: SubscriptionParams & SummaryParams): Promise<SummarizeResults> {
    return this.request<SummarizeResults>("POST", this.resolve(SUB_SUMMARY_PATH, params), params);
  }

  /** Queries policy states for a subscription level policy assignment. */
  async listQueryResultsForSubscriptionLevelPolicyAssignment(
    params: SubscriptionPolicyAssignmentParams & QueryParams
  ): Promise<PolicyStatesQueryResults> {
    return this.request<PolicyStatesQueryResults>(
      "POST",
      this.resolve(SUB_ASSIGNMENT_QUERY_PATH, params),
      params
    );
  }

  /** Summarizes policy states for a subscription level policy assignment. */
  async summarizeForSubscriptionLevelPolicyAssignment(
    params: SubscriptionPolicyAssignmentParams & SummaryParams
  ): Promise<SummarizeResults> {
    return this.request<SummarizeResults>(
      "POST",
      this.resolve(SUB_ASSIGNMENT_SUMMARY_PATH, params),
      params
    );
  }

  /** Queries policy states for a subscription level policy definition. */
  async listQueryResultsForPolicyDefinition(
    params: PolicyDefinitionParams & QueryParams
  ): Promise<PolicyStatesQueryResults> {
    return this.request<PolicyStatesQueryResults>(
      "POST",
      this.resolve(SUB_DEFINITION_QUERY_PATH, params),
      params
    );
  }

  /** Summarizes policy states for a subscription level policy definition. */
  async summarizeForPolicyDefinition(
    params: PolicyDefinitionParams & SummaryParams
  ): Promise<SummarizeResults> {
    return this.request<SummarizeResults>(
      "POST",
      this.resolve(SUB_DEFINITION_SUMMARY_PATH, params),
      params
    );
  }

  /** Queries policy states for a subscription level policy set definition. */
  async listQueryResultsForPolicySetDefinition(
    params: PolicySetDefinitionParams & QueryParams
  ): Promise<PolicyStatesQueryResults> {
    return this.request<PolicyStatesQueryResults>(
      "POST",
      this.resolve(SUB_SET_QUERY_PATH, params),
      params
    );
  }

  /** Summarizes policy states for a subscription level policy set definition. */
  async summarizeForPolicySetDefinition(
    params: PolicySetDefinitionParams & SummaryParams
  ): Promise<SummarizeResults> {
    return this.request<SummarizeResults>("POST", this.resolve(SUB_SET_SUMMARY_PATH, params), params);
  }

  /** Triggers a policy evaluation scan for a resource group. */
  async triggerResourceGroupEvaluation(params: ResourceGroupParams): Promise<void> {
    await this.send(
      "POST",
      this.resolve(RG_TRIGGER_PATH, params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** Queries policy states under a resource group. */
  async listQueryResultsForResourceGroup(
    params: ResourceGroupParams & QueryParams
  ): Promise<PolicyStatesQueryResults> {
    return this.request<PolicyStatesQueryResults>("POST", this.resolve(RG_QUERY_PATH, params), params);
  }

  /** Summarizes policy states under a resource group. */
  async summarizeForResourceGroup(
    params: ResourceGroupParams & SummaryParams
  ): Promise<SummarizeResults> {
    return this.request<SummarizeResults>("POST", this.resolve(RG_SUMMARY_PATH, params), params);
  }

  /** Queries policy states for a resource group level policy assignment. */
  async listQueryResultsForResourceGroupLevelPolicyAssignment(
    params: ResourceGroupPolicyAssignmentParams & QueryParams
  ): Promise<PolicyStatesQueryResults> {
    return this.request<PolicyStatesQueryResults>(
      "POST",
      this.resolve(RG_ASSIGNMENT_QUERY_PATH, params),
      params
    );
  }

  /** Summarizes policy states for a resource group level policy assignment. */
  async summarizeForResourceGroupLevelPolicyAssignment(
    params: ResourceGroupPolicyAssignmentParams & SummaryParams
  ): Promise<SummarizeResults> {
    return this.request<SummarizeResults>(
      "POST",
      this.resolve(RG_ASSIGNMENT_SUMMARY_PATH, params),
      params
    );
  }

  /** Queries policy states for a resource. */
  async listQueryResultsForResource(
    params: ResourceParams & QueryParams
  ): Promise<PolicyStatesQueryResults> {
    return this.request<PolicyStatesQueryResults>(
      "POST",
      this.resolve(RESOURCE_QUERY_PATH, params, ["resourceId"]),
      params
    );
  }

  /** Summarizes policy states for a resource. */
  async summarizeForResource(params: ResourceParams & SummaryParams): Promise<SummarizeResults> {
    return this.request<SummarizeResults>(
      "POST",
      this.resolve(RESOURCE_SUMMARY_PATH, params, ["resourceId"]),
      params
    );
  }

  /** Replace `{name}` placeholders with encoded (or raw) path values. */
  private resolve(template: string, values: object, raw: readonly string[] = []): string {
    const bag = values as Record<string, unknown>;
    return template.replace(/\{([^}]+)\}/g, (match: string, name: string) => {
      const value = bag[name];
      if (value === undefined || value === null || String(value).length === 0) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      const text = String(value);
      return raw.includes(name) ? text : encodeURIComponent(text);
    });
  }

  private query(params: CommonParams): Record<string, QueryValue> {
    return {
      "api-version": params.apiVersion ?? this.apiVersion,
      $top: params.top,
      $orderby: params.orderBy,
      $select: params.select,
      $from: params.from,
      $to: params.to,
      $filter: params.filter,
      $apply: params.apply,
      $expand: params.expand,
    };
  }

  private async request<T>(method: string, path: string, params: CommonParams): Promise<T> {
    const response = await this.send(method, path, this.query(params), undefined, params.signal);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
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
