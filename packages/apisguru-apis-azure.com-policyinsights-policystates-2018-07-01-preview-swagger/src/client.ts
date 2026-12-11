/**
 * Zero-dependency TypeScript SDK for the Azure Policy Insights Policy States API
 * (`apisguru-apis-azure.com-policyinsights-policystates-2018-07-01-preview-swagger`).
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
  { method: "GET", path: "/providers/Microsoft.PolicyInsights/operations", operationId: "Operations_List" },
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
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.PolicyInsights/policyStates/$metadata",
    operationId: "PolicyStates_GetMetadata",
  },
];

/** Policy states virtual resource for `queryResults`: all states or latest only. */
export type PolicyStatesResource = "default" | "latest";

/** Policy states virtual resource for `summarize`: only `latest` is allowed. */
export type PolicyStatesSummaryResource = "latest";

/** OData query options shared by the policy states operations. */
export interface QueryOptions {
  /** Maximum number of records to return (`$top`). */
  top?: number;
  /** Ordering expression (`$orderby`). */
  orderBy?: string;
  /** Column projection (`$select`). */
  select?: string;
  /** ISO 8601 start of the queried interval (`$from`). */
  from?: string;
  /** ISO 8601 end of the queried interval (`$to`). */
  to?: string;
  /** OData filter expression (`$filter`). */
  filter?: string;
  /** OData aggregation expression (`$apply`). */
  apply?: string;
  /** OData expand expression (`$expand`). */
  expand?: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Display metadata of an operation. */
export interface OperationDisplay {
  provider?: string;
  resource?: string;
  operation?: string;
  description?: string;
}

/** One operation supported by the provider. */
export interface Operation {
  name?: string;
  display?: OperationDisplay;
}

/** List of available operations. */
export interface OperationsListResults {
  "@odata.count"?: number;
  value?: Operation[];
}

/** Evaluation details of a policy language expression. */
export interface ExpressionEvaluationDetails {
  expression?: string;
  expressionValue?: unknown;
  operator?: string;
  path?: string;
  result?: string;
  targetValue?: unknown;
}

/** Evaluation details of an `ifNotExists` effect. */
export interface IfNotExistsEvaluationDetails {
  resourceId?: string;
  totalResources?: number;
}

/** Policy evaluation details, returned when `$expand=policyEvaluationDetails`. */
export interface PolicyEvaluationDetails {
  evaluatedExpressions?: ExpressionEvaluationDetails[];
  ifNotExistsDetails?: IfNotExistsEvaluationDetails;
}

/** A single policy state record. */
export interface PolicyState {
  "@odata.context"?: string;
  "@odata.id"?: string;
  complianceState?: string;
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
  policyEvaluationDetails?: PolicyEvaluationDetails;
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
  [extra: string]: unknown;
}

/** Query results page of policy states. */
export interface PolicyStatesQueryResults {
  "@odata.context"?: string;
  "@odata.count"?: number;
  value?: PolicyState[];
}

/** Non-compliance summary on a particular summary level. */
export interface SummaryResults {
  queryResultsUri?: string;
  nonCompliantResources?: number;
  nonCompliantPolicies?: number;
}

/** Summary of a single policy definition. */
export interface PolicyDefinitionSummary {
  policyDefinitionId?: string;
  effect?: string;
  results?: SummaryResults;
  policyDefinitionReferenceId?: string;
}

/** Summary of a single policy assignment. */
export interface PolicyAssignmentSummary {
  policyAssignmentId?: string;
  policySetDefinitionId?: string;
  results?: SummaryResults;
  policyDefinitions?: PolicyDefinitionSummary[];
}

/** Summarized policy states for one scope. */
export interface Summary {
  "@odata.context"?: string;
  "@odata.id"?: string;
  results?: SummaryResults;
  policyAssignments?: PolicyAssignmentSummary[];
}

/** Summarize action results. */
export interface SummarizeResults {
  "@odata.context"?: string;
  "@odata.count"?: number;
  value?: Summary[];
}

/** OData metadata XML document. */
export type MetadataDocument = string;

/** Error definition returned by the service. */
export interface QueryFailure {
  error?: {
    code?: string;
    message?: string;
  };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** ARM API version, defaults to `2018-07-01-preview`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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
  /** Optional bearer token provider. Concurrent requests share a single in-flight refresh. */
  tokenProvider?: () => Promise<string>;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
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
const DEFAULT_API_VERSION = "2018-07-01-preview";
const POLICY_STATES = "Microsoft.PolicyInsights/policyStates";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const QUERY_KEY_PATTERN = /^[A-Za-z0-9$_.-]+$/;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;

/** Reject keys that can pollute object prototypes. */
function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Unsafe object key: ${key}`);
  }
}

/** Remove bearer credentials from any text that may reach a log or error message. */
function redactSecrets(text: string): string {
  return text.replace(/(Bearer\s+)[^\s"',;]+/gi, "$1[REDACTED]");
}

/** Validate a header name against the RFC 7230 token grammar. */
function sanitizeHeaderName(name: string): string {
  assertSafeKey(name);
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CRLF and NUL sequences that enable header injection. */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Encode a single path segment, rejecting traversal and control characters. */
function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (CONTROL_CHAR_PATTERN.test(raw)) {
    throw new Error("Invalid control character in path parameter");
  }
  if (raw === "." || raw === ".." || raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** `x-ms-skip-url-encoding` parameters keep their slashes but are otherwise validated. */
function encodeScope(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (CONTROL_CHAR_PATTERN.test(value)) {
    throw new Error("Invalid control character in path parameter");
  }
  if (value.includes("..") || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  const kept = new Set(["/", ":", "-", "_", ".", "~", "@", "(", ")", "!", "$", "&", "'", "*", "+", ",", "="]);
  let out = "";
  for (const char of value) {
    out += kept.has(char) ? char : encodeURIComponent(char);
  }
  return out.replace(/\/{2,}/g, "/").replace(/^\/+|\/+$/g, "");
}

function queryParams(options: QueryOptions): Record<string, QueryValue> {
  return {
    "$top": options.top,
    "$orderby": options.orderBy,
    "$select": options.select,
    "$from": options.from,
    "$to": options.to,
    "$filter": options.filter,
    "$apply": options.apply,
    "$expand": options.expand,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJson(text: string, ok: boolean): unknown {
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
 * Typed client for the Azure Policy Insights Policy States API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const states = await client.listQueryResultsForSubscription("latest", { top: 10, filter: "IsCompliant eq false" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.tokenProvider = options.tokenProvider;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const relative = path.startsWith("/") ? path : `/${path}`;
    let baseOrigin: string;
    try {
      baseOrigin = new URL(base).origin;
    } catch {
      throw new Error("Invalid base URL");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseOrigin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key);
      if (!QUERY_KEY_PATTERN.test(key)) {
        throw new Error(`Invalid query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const text = String(value);
        if (/[\r\n\0]/.test(text)) {
          throw new Error(`Invalid CRLF sequence in query parameter: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private static queryPath(
    resource: PolicyStatesResource,
    action: "queryResults" | "summarize",
    prefix: string
  ): string {
    return `${prefix}/providers/${POLICY_STATES}/${encodeSegment(resource)}/${action}`;
  }

  private static summarizePath(prefix: string, resource: PolicyStatesSummaryResource): string {
    return `${prefix}/providers/${POLICY_STATES}/${encodeSegment(resource)}/summarize`;
  }

  /** Shared single-flight token acquisition: concurrent callers reuse one refresh. */
  private async authToken(): Promise<string | undefined> {
    if (!this.tokenProvider) {
      return undefined;
    }
    if (this.pendingToken === null) {
      this.pendingToken = this.tokenProvider();
    }
    try {
      return await this.pendingToken;
    } finally {
      this.pendingToken = null;
    }
  }

  /** `GET /providers/Microsoft.PolicyInsights/operations` — list available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationsListResults> {
    return this.request<OperationsListResults>("GET", "/providers/Microsoft.PolicyInsights/operations", {}, options);
  }

  /** `POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`. */
  async listQueryResultsForManagementGroup(
    managementGroupsNamespace: string,
    managementGroupName: string,
    resource: PolicyStatesResource,
    query: QueryOptions = {},
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const prefix = `/providers/${encodeSegment(managementGroupsNamespace)}/managementGroups/${encodeSegment(
      managementGroupName
    )}`;
    return this.request<PolicyStatesQueryResults>(
      "POST",
      OrchidClient.queryPath(resource, "queryResults", prefix),
      queryParams(query),
      options
    );
  }

  /** `POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`. */
  async summarizeForManagementGroup(
    managementGroupsNamespace: string,
    managementGroupName: string,
    resource: PolicyStatesSummaryResource,
    query: QueryOptions = {},
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    const prefix = `/providers/${encodeSegment(managementGroupsNamespace)}/managementGroups/${encodeSegment(
      managementGroupName
    )}`;
    return this.request<SummarizeResults>(
      "POST",
      OrchidClient.summarizePath(prefix, resource),
      queryParams(query),
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`. */
  async listQueryResultsForSubscription(
    resource: PolicyStatesResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const prefix = `/subscriptions/${encodeSegment(this.subscriptionOf(subscriptionId))}`;
    return this.request<PolicyStatesQueryResults>(
      "POST",
      OrchidClient.queryPath(resource, "queryResults", prefix),
      queryParams(query),
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`. */
  async summarizeForSubscription(
    resource: PolicyStatesSummaryResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    const prefix = `/subscriptions/${encodeSegment(this.subscriptionOf(subscriptionId))}`;
    return this.request<SummarizeResults>(
      "POST",
      OrchidClient.summarizePath(prefix, resource),
      queryParams(query),
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`. */
  async listQueryResultsForSubscriptionLevelPolicyAssignment(
    authorizationNamespace: string,
    policyAssignmentName: string,
    resource: PolicyStatesResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const prefix = this.assignmentPrefix(authorizationNamespace, policyAssignmentName, subscriptionId);
    return this.request<PolicyStatesQueryResults>(
      "POST",
      OrchidClient.queryPath(resource, "queryResults", prefix),
      queryParams(query),
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`. */
  async summarizeForSubscriptionLevelPolicyAssignment(
    authorizationNamespace: string,
    policyAssignmentName: string,
    resource: PolicyStatesSummaryResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    const prefix = this.assignmentPrefix(authorizationNamespace, policyAssignmentName, subscriptionId);
    return this.request<SummarizeResults>(
      "POST",
      OrchidClient.summarizePath(prefix, resource),
      queryParams(query),
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`. */
  async listQueryResultsForPolicyDefinition(
    authorizationNamespace: string,
    policyDefinitionName: string,
    resource: PolicyStatesResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const prefix = `/subscriptions/${encodeSegment(this.subscriptionOf(subscriptionId))}/providers/${encodeSegment(
      authorizationNamespace
    )}/policyDefinitions/${encodeSegment(policyDefinitionName)}`;
    return this.request<PolicyStatesQueryResults>(
      "POST",
      OrchidClient.queryPath(resource, "queryResults", prefix),
      queryParams(query),
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`. */
  async summarizeForPolicyDefinition(
    authorizationNamespace: string,
    policyDefinitionName: string,
    resource: PolicyStatesSummaryResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    const prefix = `/subscriptions/${encodeSegment(this.subscriptionOf(subscriptionId))}/providers/${encodeSegment(
      authorizationNamespace
    )}/policyDefinitions/${encodeSegment(policyDefinitionName)}`;
    return this.request<SummarizeResults>(
      "POST",
      OrchidClient.summarizePath(prefix, resource),
      queryParams(query),
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`. */
  async listQueryResultsForPolicySetDefinition(
    authorizationNamespace: string,
    policySetDefinitionName: string,
    resource: PolicyStatesResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const prefix = `/subscriptions/${encodeSegment(this.subscriptionOf(subscriptionId))}/providers/${encodeSegment(
      authorizationNamespace
    )}/policySetDefinitions/${encodeSegment(policySetDefinitionName)}`;
    return this.request<PolicyStatesQueryResults>(
      "POST",
      OrchidClient.queryPath(resource, "queryResults", prefix),
      queryParams(query),
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`. */
  async summarizeForPolicySetDefinition(
    authorizationNamespace: string,
    policySetDefinitionName: string,
    resource: PolicyStatesSummaryResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    const prefix = `/subscriptions/${encodeSegment(this.subscriptionOf(subscriptionId))}/providers/${encodeSegment(
      authorizationNamespace
    )}/policySetDefinitions/${encodeSegment(policySetDefinitionName)}`;
    return this.request<SummarizeResults>(
      "POST",
      OrchidClient.summarizePath(prefix, resource),
      queryParams(query),
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`. */
  async listQueryResultsForResourceGroup(
    resourceGroupName: string,
    resource: PolicyStatesResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const prefix = `/subscriptions/${encodeSegment(this.subscriptionOf(subscriptionId))}/resourceGroups/${encodeSegment(
      resourceGroupName
    )}`;
    return this.request<PolicyStatesQueryResults>(
      "POST",
      OrchidClient.queryPath(resource, "queryResults", prefix),
      queryParams(query),
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`. */
  async summarizeForResourceGroup(
    resourceGroupName: string,
    resource: PolicyStatesSummaryResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    const prefix = `/subscriptions/${encodeSegment(this.subscriptionOf(subscriptionId))}/resourceGroups/${encodeSegment(
      resourceGroupName
    )}`;
    return this.request<SummarizeResults>(
      "POST",
      OrchidClient.summarizePath(prefix, resource),
      queryParams(query),
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`. */
  async listQueryResultsForResourceGroupLevelPolicyAssignment(
    resourceGroupName: string,
    authorizationNamespace: string,
    policyAssignmentName: string,
    resource: PolicyStatesResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const prefix = this.resourceGroupAssignmentPrefix(
      resourceGroupName,
      authorizationNamespace,
      policyAssignmentName,
      subscriptionId
    );
    return this.request<PolicyStatesQueryResults>(
      "POST",
      OrchidClient.queryPath(resource, "queryResults", prefix),
      queryParams(query),
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`. */
  async summarizeForResourceGroupLevelPolicyAssignment(
    resourceGroupName: string,
    authorizationNamespace: string,
    policyAssignmentName: string,
    resource: PolicyStatesSummaryResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    const prefix = this.resourceGroupAssignmentPrefix(
      resourceGroupName,
      authorizationNamespace,
      policyAssignmentName,
      subscriptionId
    );
    return this.request<SummarizeResults>(
      "POST",
      OrchidClient.summarizePath(prefix, resource),
      queryParams(query),
      options
    );
  }

  /** `POST /{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`. */
  async listQueryResultsForResource(
    resourceId: string,
    resource: PolicyStatesResource,
    query: QueryOptions = {},
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const prefix = `/${encodeScope(resourceId)}`;
    return this.request<PolicyStatesQueryResults>(
      "POST",
      OrchidClient.queryPath(resource, "queryResults", prefix),
      queryParams(query),
      options
    );
  }

  /** `POST /{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`. */
  async summarizeForResource(
    resourceId: string,
    resource: PolicyStatesSummaryResource,
    query: QueryOptions = {},
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    const prefix = `/${encodeScope(resourceId)}`;
    return this.request<SummarizeResults>(
      "POST",
      OrchidClient.summarizePath(prefix, resource),
      queryParams(query),
      options
    );
  }

  /** `GET /{scope}/providers/Microsoft.PolicyInsights/policyStates/$metadata` — OData metadata XML. */
  async getMetadata(scope: string, options: RequestOptions = {}): Promise<MetadataDocument> {
    return this.request<MetadataDocument>(
      "GET",
      `/${encodeScope(scope)}/providers/${POLICY_STATES}/$metadata`,
      {},
      options,
      "text"
    );
  }

  private assignmentPrefix(
    authorizationNamespace: string,
    policyAssignmentName: string,
    subscriptionId: string | undefined
  ): string {
    return `/subscriptions/${encodeSegment(this.subscriptionOf(subscriptionId))}/providers/${encodeSegment(
      authorizationNamespace
    )}/policyAssignments/${encodeSegment(policyAssignmentName)}`;
  }

  private resourceGroupAssignmentPrefix(
    resourceGroupName: string,
    authorizationNamespace: string,
    policyAssignmentName: string,
    subscriptionId: string | undefined
  ): string {
    return `/subscriptions/${encodeSegment(this.subscriptionOf(subscriptionId))}/resourcegroups/${encodeSegment(
      resourceGroupName
    )}/providers/${encodeSegment(authorizationNamespace)}/policyAssignments/${encodeSegment(policyAssignmentName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    parse: "json" | "text" = "json"
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
    let lastError: unknown = null;
    const token = await this.authToken();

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
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        headers.set("Accept", parse === "text" ? "application/xml, text/xml" : "application/json");

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
        });
        const text = await response.text();

        if (response.ok) {
          return (parse === "text" ? text : parseJson(text, true)) as T;
        }
        const body = parse === "text" ? text : parseJson(text, false);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(redactSecrets(`HTTP ${response.status} for ${method} ${path}`), response.status, body);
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
