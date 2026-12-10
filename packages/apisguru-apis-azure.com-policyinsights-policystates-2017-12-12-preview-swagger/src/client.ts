/**
 * Zero-dependency TypeScript SDK for the Azure Policy Insights Policy States API
 * (`apisguru-apis-azure.com-policyinsights-policystates-2017-12-12-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Policy States OpenAPI document. */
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The virtual resource under PolicyStates: `latest` or `default`. */
export type PolicyStatesResource = "default" | "latest";

/** The only virtual resource allowed for the summarize action. */
export type PolicyStatesSummaryResource = "latest";

/** The namespace for Microsoft Management resource provider. */
export type ManagementGroupsNamespace = "Microsoft.Management";

/** The namespace for Microsoft Authorization resource provider. */
export type AuthorizationNamespace = "Microsoft.Authorization";

/** OData query options shared by the queryResults and summarize actions. */
export interface QueryOptions {
  /** Maximum number of records to return. */
  readonly top?: number;
  /** Ordering expression using OData notation. */
  readonly orderBy?: string;
  /** Select expression using OData notation. */
  readonly select?: string;
  /** ISO 8601 timestamp specifying the start of the interval to query. */
  readonly from?: string;
  /** ISO 8601 timestamp specifying the end of the interval to query. */
  readonly to?: string;
  /** OData filter expression. */
  readonly filter?: string;
  /** OData apply expression for aggregations. */
  readonly apply?: string;
}

/** Query options accepted by the summarize action (no ordering/select/apply). */
export interface SummarizeOptions {
  readonly top?: number;
  readonly from?: string;
  readonly to?: string;
  readonly filter?: string;
}

/** Display metadata associated with an operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Operation definition. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** List of available operations. */
export interface OperationsListResults {
  readonly "@odata.count"?: number;
  readonly value?: readonly Operation[];
}

/** Policy state record. */
export interface PolicyState {
  readonly "@odata.context"?: string;
  readonly "@odata.id"?: string;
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

/** Query results. */
export interface PolicyStatesQueryResults {
  readonly "@odata.context"?: string;
  readonly "@odata.count"?: number;
  readonly value?: readonly PolicyState[];
}

/** Non-compliance summary on a particular summary level. */
export interface SummaryResults {
  readonly nonCompliantPolicies?: number;
  readonly nonCompliantResources?: number;
  readonly queryResultsUri?: string;
}

/** Policy definition summary. */
export interface PolicyDefinitionSummary {
  readonly effect?: string;
  readonly policyDefinitionId?: string;
  readonly results?: SummaryResults;
}

/** Policy assignment summary. */
export interface PolicyAssignmentSummary {
  readonly policyAssignmentId?: string;
  readonly policyDefinitions?: readonly PolicyDefinitionSummary[];
  readonly policySetDefinitionId?: string;
  readonly results?: SummaryResults;
}

/** Summary results. */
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

/** Error definition. */
export interface QueryFailureError {
  readonly code?: string;
  readonly message?: string;
}

/** Error response. */
export interface QueryFailure {
  readonly error?: QueryFailureError;
}

/** Constructor options for {@link PolicyStatesClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-12-12-preview`. */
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
const DEFAULT_API_VERSION = "2017-12-12-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_LIKE_PARAMS: ReadonlySet<string> = new Set(["resourceId", "scope"]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
  readonly text: string;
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

function encodeResourcePath(key: string, value: string): string {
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
    throw new Error(`Missing path parameter: ${key}`);
  }
  return segments.join("/");
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (PATH_LIKE_PARAMS.has(key)) {
      return encodeResourcePath(key, value);
    }
    if (value === "." || value === "..") {
      throw new Error("Path traversal segment rejected");
    }
    return encodeURIComponent(value);
  });
}

function toQuery(options: QueryOptions | SummarizeOptions): Record<string, QueryValue> {
  const source = options as QueryOptions;
  return {
    "$top": source.top,
    "$orderby": source.orderBy,
    "$select": source.select,
    "$from": source.from,
    "$to": source.to,
    "$filter": source.filter,
    "$apply": source.apply,
  };
}

function parseBody(text: string, ok: boolean, contentType: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (contentType.includes("xml")) {
    return text;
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
 * const client = new PolicyStatesClient({ token: process.env.AZURE_TOKEN });
 * const states = await client.listQueryResultsForSubscription({ subscriptionId, policyStatesResource: "latest" });
 */
export class PolicyStatesClient {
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

  /** `GET /providers/Microsoft.PolicyInsights/operations` - lists available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationsListResults> {
    return this.send<OperationsListResults>("GET", "/providers/Microsoft.PolicyInsights/operations", {
      signal: options.signal,
    });
  }

  /** `POST .../policyStates/{policyStatesResource}/queryResults` for a management group. */
  async listQueryResultsForManagementGroup(
    params: {
      readonly managementGroupsNamespace: string;
      readonly managementGroupName: string;
      readonly policyStatesResource: string;
    } & QueryOptions,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const path = fillPath(
      "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      {
        managementGroupsNamespace: params.managementGroupsNamespace,
        managementGroupName: params.managementGroupName,
        policyStatesResource: params.policyStatesResource,
      }
    );
    return this.send<PolicyStatesQueryResults>("POST", path, { query: toQuery(params), signal: options.signal });
  }

  /** `POST .../policyStates/{policyStatesSummaryResource}/summarize` for a management group. */
  async summarizeForManagementGroup(
    params: {
      readonly managementGroupsNamespace: string;
      readonly managementGroupName: string;
      readonly policyStatesSummaryResource: string;
    } & SummarizeOptions,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    const path = fillPath(
      "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      {
        managementGroupsNamespace: params.managementGroupsNamespace,
        managementGroupName: params.managementGroupName,
        policyStatesSummaryResource: params.policyStatesSummaryResource,
      }
    );
    return this.send<SummarizeResults>("POST", path, { query: toQuery(params), signal: options.signal });
  }

  /** `POST .../policyStates/{policyStatesResource}/queryResults` for a subscription. */
  async listQueryResultsForSubscription(
    params: { readonly subscriptionId: string; readonly policyStatesResource: string } & QueryOptions,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      { subscriptionId: params.subscriptionId, policyStatesResource: params.policyStatesResource }
    );
    return this.send<PolicyStatesQueryResults>("POST", path, { query: toQuery(params), signal: options.signal });
  }

  /** `POST .../policyStates/{policyStatesSummaryResource}/summarize` for a subscription. */
  async summarizeForSubscription(
    params: { readonly subscriptionId: string; readonly policyStatesSummaryResource: string } & SummarizeOptions,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      { subscriptionId: params.subscriptionId, policyStatesSummaryResource: params.policyStatesSummaryResource }
    );
    return this.send<SummarizeResults>("POST", path, { query: toQuery(params), signal: options.signal });
  }

  /** `POST .../policyAssignments/{policyAssignmentName}/.../queryResults` at subscription scope. */
  async listQueryResultsForSubscriptionLevelPolicyAssignment(
    params: {
      readonly subscriptionId: string;
      readonly authorizationNamespace: string;
      readonly policyAssignmentName: string;
      readonly policyStatesResource: string;
    } & QueryOptions,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      {
        subscriptionId: params.subscriptionId,
        authorizationNamespace: params.authorizationNamespace,
        policyAssignmentName: params.policyAssignmentName,
        policyStatesResource: params.policyStatesResource,
      }
    );
    return this.send<PolicyStatesQueryResults>("POST", path, { query: toQuery(params), signal: options.signal });
  }

  /** `POST .../policyAssignments/{policyAssignmentName}/.../summarize` at subscription scope. */
  async summarizeForSubscriptionLevelPolicyAssignment(
    params: {
      readonly subscriptionId: string;
      readonly authorizationNamespace: string;
      readonly policyAssignmentName: string;
      readonly policyStatesSummaryResource: string;
    } & SummarizeOptions,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      {
        subscriptionId: params.subscriptionId,
        authorizationNamespace: params.authorizationNamespace,
        policyAssignmentName: params.policyAssignmentName,
        policyStatesSummaryResource: params.policyStatesSummaryResource,
      }
    );
    return this.send<SummarizeResults>("POST", path, { query: toQuery(params), signal: options.signal });
  }

  /** `POST .../policyDefinitions/{policyDefinitionName}/.../queryResults`. */
  async listQueryResultsForPolicyDefinition(
    params: {
      readonly subscriptionId: string;
      readonly authorizationNamespace: string;
      readonly policyDefinitionName: string;
      readonly policyStatesResource: string;
    } & QueryOptions,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      {
        subscriptionId: params.subscriptionId,
        authorizationNamespace: params.authorizationNamespace,
        policyDefinitionName: params.policyDefinitionName,
        policyStatesResource: params.policyStatesResource,
      }
    );
    return this.send<PolicyStatesQueryResults>("POST", path, { query: toQuery(params), signal: options.signal });
  }

  /** `POST .../policyDefinitions/{policyDefinitionName}/.../summarize`. */
  async summarizeForPolicyDefinition(
    params: {
      readonly subscriptionId: string;
      readonly authorizationNamespace: string;
      readonly policyDefinitionName: string;
      readonly policyStatesSummaryResource: string;
    } & SummarizeOptions,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      {
        subscriptionId: params.subscriptionId,
        authorizationNamespace: params.authorizationNamespace,
        policyDefinitionName: params.policyDefinitionName,
        policyStatesSummaryResource: params.policyStatesSummaryResource,
      }
    );
    return this.send<SummarizeResults>("POST", path, { query: toQuery(params), signal: options.signal });
  }

  /** `POST .../policySetDefinitions/{policySetDefinitionName}/.../queryResults`. */
  async listQueryResultsForPolicySetDefinition(
    params: {
      readonly subscriptionId: string;
      readonly authorizationNamespace: string;
      readonly policySetDefinitionName: string;
      readonly policyStatesResource: string;
    } & QueryOptions,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      {
        subscriptionId: params.subscriptionId,
        authorizationNamespace: params.authorizationNamespace,
        policySetDefinitionName: params.policySetDefinitionName,
        policyStatesResource: params.policyStatesResource,
      }
    );
    return this.send<PolicyStatesQueryResults>("POST", path, { query: toQuery(params), signal: options.signal });
  }

  /** `POST .../policySetDefinitions/{policySetDefinitionName}/.../summarize`. */
  async summarizeForPolicySetDefinition(
    params: {
      readonly subscriptionId: string;
      readonly authorizationNamespace: string;
      readonly policySetDefinitionName: string;
      readonly policyStatesSummaryResource: string;
    } & SummarizeOptions,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      {
        subscriptionId: params.subscriptionId,
        authorizationNamespace: params.authorizationNamespace,
        policySetDefinitionName: params.policySetDefinitionName,
        policyStatesSummaryResource: params.policyStatesSummaryResource,
      }
    );
    return this.send<SummarizeResults>("POST", path, { query: toQuery(params), signal: options.signal });
  }

  /** `POST .../resourceGroups/{resourceGroupName}/.../queryResults`. */
  async listQueryResultsForResourceGroup(
    params: {
      readonly subscriptionId: string;
      readonly resourceGroupName: string;
      readonly policyStatesResource: string;
    } & QueryOptions,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        policyStatesResource: params.policyStatesResource,
      }
    );
    return this.send<PolicyStatesQueryResults>("POST", path, { query: toQuery(params), signal: options.signal });
  }

  /** `POST .../resourceGroups/{resourceGroupName}/.../summarize`. */
  async summarizeForResourceGroup(
    params: {
      readonly subscriptionId: string;
      readonly resourceGroupName: string;
      readonly policyStatesSummaryResource: string;
    } & SummarizeOptions,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        policyStatesSummaryResource: params.policyStatesSummaryResource,
      }
    );
    return this.send<SummarizeResults>("POST", path, { query: toQuery(params), signal: options.signal });
  }

  /** `POST .../resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/.../queryResults`. */
  async listQueryResultsForResourceGroupLevelPolicyAssignment(
    params: {
      readonly subscriptionId: string;
      readonly resourceGroupName: string;
      readonly authorizationNamespace: string;
      readonly policyAssignmentName: string;
      readonly policyStatesResource: string;
    } & QueryOptions,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        authorizationNamespace: params.authorizationNamespace,
        policyAssignmentName: params.policyAssignmentName,
        policyStatesResource: params.policyStatesResource,
      }
    );
    return this.send<PolicyStatesQueryResults>("POST", path, { query: toQuery(params), signal: options.signal });
  }

  /** `POST .../resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/.../summarize`. */
  async summarizeForResourceGroupLevelPolicyAssignment(
    params: {
      readonly subscriptionId: string;
      readonly resourceGroupName: string;
      readonly authorizationNamespace: string;
      readonly policyAssignmentName: string;
      readonly policyStatesSummaryResource: string;
    } & SummarizeOptions,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        authorizationNamespace: params.authorizationNamespace,
        policyAssignmentName: params.policyAssignmentName,
        policyStatesSummaryResource: params.policyStatesSummaryResource,
      }
    );
    return this.send<SummarizeResults>("POST", path, { query: toQuery(params), signal: options.signal });
  }

  /** `POST /{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`. */
  async listQueryResultsForResource(
    params: { readonly resourceId: string; readonly policyStatesResource: string } & QueryOptions,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const path = fillPath(
      "/{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      { resourceId: params.resourceId, policyStatesResource: params.policyStatesResource }
    );
    return this.send<PolicyStatesQueryResults>("POST", path, { query: toQuery(params), signal: options.signal });
  }

  /** `POST /{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`. */
  async summarizeForResource(
    params: { readonly resourceId: string; readonly policyStatesSummaryResource: string } & SummarizeOptions,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    const path = fillPath(
      "/{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize",
      { resourceId: params.resourceId, policyStatesSummaryResource: params.policyStatesSummaryResource }
    );
    return this.send<SummarizeResults>("POST", path, { query: toQuery(params), signal: options.signal });
  }

  /** `GET /{scope}/providers/Microsoft.PolicyInsights/policyStates/$metadata` - OData metadata XML. */
  async getMetadata(params: { readonly scope: string }, options: RequestOptions = {}): Promise<string> {
    const path = fillPath("/{scope}/providers/Microsoft.PolicyInsights/policyStates/$metadata", {
      scope: params.scope,
    });
    const result = await this.sendRaw("GET", path, { signal: options.signal });
    return result.text;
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
        const contentType = response.headers.get("Content-Type") ?? "";
        const parsed = parseBody(text, response.ok, contentType);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed, text };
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

/** Convenience factory mirroring `new PolicyStatesClient(options)`. */
export function createClient(options: ClientOptions = {}): PolicyStatesClient {
  return new PolicyStatesClient(options);
}
