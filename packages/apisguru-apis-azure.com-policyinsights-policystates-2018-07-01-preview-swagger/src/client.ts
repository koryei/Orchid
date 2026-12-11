/**
 * Zero-dependency TypeScript SDK for the Azure Policy Insights Policy States API
 * (`apisguru-apis-azure.com-policyinsights-policystates-2018-07-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described once as a compact `METHOD path operationId` row and
 * served by a single generic request path, which keeps the bundle tiny.
 */

import { A, AP, M, MG, P, Q, S } from "./fragments";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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

/** One value of a `{placeholder}` path parameter. */
type PathValue = string | number | boolean | null | undefined;

/** Path parameter values of one operation, in template order. */
type PathValues = readonly PathValue[];

/** Every operation of the OpenAPI document: `[method, path, operationId]`. */
const ROWS: readonly (readonly [string, string, string])[] = [
  ["GET", "/providers/Microsoft.PolicyInsights/operations", "Operations_List"],
  ["POST", `${MG}${P}/${Q}`, "PolicyStates_ListQueryResultsForManagementGroup"],
  ["POST", `${MG}${P}/${M}`, "PolicyStates_SummarizeForManagementGroup"],
  ["POST", `${S}${P}/${Q}`, "PolicyStates_ListQueryResultsForSubscription"],
  ["POST", `${S}${P}/${M}`, "PolicyStates_SummarizeForSubscription"],
  ["POST", `${S}${AP}${P}/${Q}`, "PolicyStates_ListQueryResultsForSubscriptionLevelPolicyAssignment"],
  ["POST", `${S}${AP}${P}/${M}`, "PolicyStates_SummarizeForSubscriptionLevelPolicyAssignment"],
  ["POST", `${S}${A}/policyDefinitions/{policyDefinitionName}${P}/${Q}`, "PolicyStates_ListQueryResultsForPolicyDefinition"],
  ["POST", `${S}${A}/policyDefinitions/{policyDefinitionName}${P}/${M}`, "PolicyStates_SummarizeForPolicyDefinition"],
  ["POST", `${S}${A}/policySetDefinitions/{policySetDefinitionName}${P}/${Q}`, "PolicyStates_ListQueryResultsForPolicySetDefinition"],
  ["POST", `${S}${A}/policySetDefinitions/{policySetDefinitionName}${P}/${M}`, "PolicyStates_SummarizeForPolicySetDefinition"],
  ["POST", `${S}/resourceGroups/{resourceGroupName}${P}/${Q}`, "PolicyStates_ListQueryResultsForResourceGroup"],
  ["POST", `${S}/resourceGroups/{resourceGroupName}${P}/${M}`, "PolicyStates_SummarizeForResourceGroup"],
  ["POST", `${S}/resourcegroups/{resourceGroupName}${AP}${P}/${Q}`, "PolicyStates_ListQueryResultsForResourceGroupLevelPolicyAssignment"],
  ["POST", `${S}/resourcegroups/{resourceGroupName}${AP}${P}/${M}`, "PolicyStates_SummarizeForResourceGroupLevelPolicyAssignment"],
  ["POST", `/{resourceId}${P}/${Q}`, "PolicyStates_ListQueryResultsForResource"],
  ["POST", `/{resourceId}${P}/${M}`, "PolicyStates_SummarizeForResource"],
  ["GET", `/{scope}${P}/$metadata`, "PolicyStates_GetMetadata"],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

/** Status codes worth retrying. */
const RETRYABLE = [429, 502, 503, 504];
/** Keys that can pollute object prototypes. */
const FORBIDDEN = ["__proto__", "constructor", "prototype"];
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const QUERY_KEY_PATTERN = /^[A-Za-z0-9$_.-]+$/;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;
const CRLF_PATTERN = /[\r\n]/;
const UNSAFE_VALUE_PATTERN = /[\r\n\0]/;
/** Characters preserved verbatim inside an ARM scope. */
const SCOPE_SAFE = "/:-_.~@()!$&'*+=";

/** Reject keys that can pollute object prototypes. */
function assertSafeKey(key: string): void {
  if (FORBIDDEN.includes(key)) {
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
  if (UNSAFE_VALUE_PATTERN.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode one path parameter. `scope` keeps ARM separators (slashes, colons, ...)
 * while a plain segment is fully percent-encoded.
 */
function encodePath(value: string, scope: boolean): string {
  if (CRLF_PATTERN.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (CONTROL_CHAR_PATTERN.test(value)) {
    throw new Error("Invalid control character in path parameter");
  }
  if (value.includes("..") || value.includes("\\") || (!scope && value === ".")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  let out = "";
  for (const char of value) {
    out += scope && SCOPE_SAFE.includes(char) ? char : encodeURIComponent(char);
  }
  return scope ? out.replace(/\/{2,}/g, "/").replace(/^\/+|\/+$/g, "") : out;
}

/** Map the OData option bag onto `$`-prefixed query parameter names. */
function queryParams(options: QueryOptions): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(options)) {
    out[`$${key.toLowerCase()}`] = value as QueryValue;
  }
  return out;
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
 * Every method delegates to {@link OrchidClient.call} with the index of its row in
 * the `ROWS` manifest, so the whole surface shares one request implementation.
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
    this.baseUrl = options.baseUrl ?? "https://management.azure.com";
    this.apiVersion = options.apiVersion ?? "2018-07-01-preview";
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
        if (UNSAFE_VALUE_PATTERN.test(text)) {
          throw new Error(`Invalid CRLF sequence in query parameter: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Fill the `{placeholders}` of a manifest path with values given in order. */
  private fill(path: string, values: PathValues): string {
    let index = 0;
    return path.replace(/\{(\w+)\}/g, (_match, name: string) => {
      const raw = values[index];
      index += 1;
      if (raw === undefined || raw === null || raw === "") {
        if (name === "subscriptionId" && this.subscriptionId) {
          return encodePath(this.subscriptionId, false);
        }
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return encodePath(String(raw), name === "resourceId" || name === "scope");
    });
  }

  /** Dispatch the `ROWS[index]` operation. */
  private async call<T>(
    index: number,
    values: PathValues = [],
    query: QueryOptions = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const row = ROWS[index];
    if (!row) {
      throw new Error(`Unknown operation: ${index}`);
    }
    const path = this.fill(row[1], values);
    return this.request<T>(row[0], path, queryParams(query), options, path.endsWith("/$metadata"));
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

  /** Row 0: `GET /providers/Microsoft.PolicyInsights/operations` — list available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationsListResults> {
    return this.call<OperationsListResults>(0, [], {}, options);
  }

  /** Row 1: management group query results. */
  async listQueryResultsForManagementGroup(
    managementGroupsNamespace: string,
    managementGroupName: string,
    resource: PolicyStatesResource,
    query: QueryOptions = {},
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    return this.call<PolicyStatesQueryResults>(1, [managementGroupsNamespace, managementGroupName, resource], query, options);
  }

  /** Row 2: management group summarize. */
  async summarizeForManagementGroup(
    managementGroupsNamespace: string,
    managementGroupName: string,
    resource: PolicyStatesSummaryResource,
    query: QueryOptions = {},
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    return this.call<SummarizeResults>(2, [managementGroupsNamespace, managementGroupName, resource], query, options);
  }

  /** Row 3: subscription query results. */
  async listQueryResultsForSubscription(
    resource: PolicyStatesResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    return this.call<PolicyStatesQueryResults>(3, [subscriptionId, resource], query, options);
  }

  /** Row 4: subscription summarize. */
  async summarizeForSubscription(
    resource: PolicyStatesSummaryResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    return this.call<SummarizeResults>(4, [subscriptionId, resource], query, options);
  }

  /** Row 5: subscription level policy assignment query results. */
  async listQueryResultsForSubscriptionLevelPolicyAssignment(
    authorizationNamespace: string,
    policyAssignmentName: string,
    resource: PolicyStatesResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    return this.call<PolicyStatesQueryResults>(
      5,
      [subscriptionId, authorizationNamespace, policyAssignmentName, resource],
      query,
      options
    );
  }

  /** Row 6: subscription level policy assignment summarize. */
  async summarizeForSubscriptionLevelPolicyAssignment(
    authorizationNamespace: string,
    policyAssignmentName: string,
    resource: PolicyStatesSummaryResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    return this.call<SummarizeResults>(
      6,
      [subscriptionId, authorizationNamespace, policyAssignmentName, resource],
      query,
      options
    );
  }

  /** Row 7: policy definition query results. */
  async listQueryResultsForPolicyDefinition(
    authorizationNamespace: string,
    policyDefinitionName: string,
    resource: PolicyStatesResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    return this.call<PolicyStatesQueryResults>(
      7,
      [subscriptionId, authorizationNamespace, policyDefinitionName, resource],
      query,
      options
    );
  }

  /** Row 8: policy definition summarize. */
  async summarizeForPolicyDefinition(
    authorizationNamespace: string,
    policyDefinitionName: string,
    resource: PolicyStatesSummaryResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    return this.call<SummarizeResults>(
      8,
      [subscriptionId, authorizationNamespace, policyDefinitionName, resource],
      query,
      options
    );
  }

  /** Row 9: policy set definition query results. */
  async listQueryResultsForPolicySetDefinition(
    authorizationNamespace: string,
    policySetDefinitionName: string,
    resource: PolicyStatesResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    return this.call<PolicyStatesQueryResults>(
      9,
      [subscriptionId, authorizationNamespace, policySetDefinitionName, resource],
      query,
      options
    );
  }

  /** Row 10: policy set definition summarize. */
  async summarizeForPolicySetDefinition(
    authorizationNamespace: string,
    policySetDefinitionName: string,
    resource: PolicyStatesSummaryResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    return this.call<SummarizeResults>(
      10,
      [subscriptionId, authorizationNamespace, policySetDefinitionName, resource],
      query,
      options
    );
  }

  /** Row 11: resource group query results. */
  async listQueryResultsForResourceGroup(
    resourceGroupName: string,
    resource: PolicyStatesResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    return this.call<PolicyStatesQueryResults>(11, [subscriptionId, resourceGroupName, resource], query, options);
  }

  /** Row 12: resource group summarize. */
  async summarizeForResourceGroup(
    resourceGroupName: string,
    resource: PolicyStatesSummaryResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    return this.call<SummarizeResults>(12, [subscriptionId, resourceGroupName, resource], query, options);
  }

  /** Row 13: resource group level policy assignment query results. */
  async listQueryResultsForResourceGroupLevelPolicyAssignment(
    resourceGroupName: string,
    authorizationNamespace: string,
    policyAssignmentName: string,
    resource: PolicyStatesResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    return this.call<PolicyStatesQueryResults>(
      13,
      [subscriptionId, resourceGroupName, authorizationNamespace, policyAssignmentName, resource],
      query,
      options
    );
  }

  /** Row 14: resource group level policy assignment summarize. */
  async summarizeForResourceGroupLevelPolicyAssignment(
    resourceGroupName: string,
    authorizationNamespace: string,
    policyAssignmentName: string,
    resource: PolicyStatesSummaryResource,
    query: QueryOptions = {},
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    return this.call<SummarizeResults>(
      14,
      [subscriptionId, resourceGroupName, authorizationNamespace, policyAssignmentName, resource],
      query,
      options
    );
  }

  /** Row 15: single resource query results. */
  async listQueryResultsForResource(
    resourceId: string,
    resource: PolicyStatesResource,
    query: QueryOptions = {},
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    return this.call<PolicyStatesQueryResults>(15, [resourceId, resource], query, options);
  }

  /** Row 16: single resource summarize. */
  async summarizeForResource(
    resourceId: string,
    resource: PolicyStatesSummaryResource,
    query: QueryOptions = {},
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    return this.call<SummarizeResults>(16, [resourceId, resource], query, options);
  }

  /** Row 17: `GET /{scope}/.../policyStates/$metadata` — OData metadata XML. */
  async getMetadata(scope: string, options: RequestOptions = {}): Promise<MetadataDocument> {
    return this.call<MetadataDocument>(17, [scope], {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    text: boolean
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
        headers.set("Accept", text ? "application/xml, text/xml" : "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const body = await response.text();

        if (response.ok) {
          return (text ? body : parseJson(body, true)) as T;
        }
        const payload = text ? body : parseJson(body, false);
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(redactSecrets(`HTTP ${response.status} for ${method} ${path}`), response.status, payload);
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
    return Number.isFinite(retryAfter) && retryAfter > 0
      ? Math.min(retryAfter * 1000, 2_000)
      : this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
