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

const OPS = "/providers/Microsoft.PolicyInsights/operations";
const QS = "/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults";
const SS = "/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize";
const MG = "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}";
const SUB = "/subscriptions/{subscriptionId}";
const AUTH = "/providers/{authorizationNamespace}";
const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const RGB = "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}";
const RES = "/{resourceId}";
const SCOPE = "/{scope}";
const META = "/providers/Microsoft.PolicyInsights/policyStates/$metadata";

/** 100% of the operations defined in the Policy States OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: OPS, operationId: "Operations_List" },
  { method: "POST", path: `${MG}${QS}`, operationId: "PolicyStates_ListQueryResultsForManagementGroup" },
  { method: "POST", path: `${MG}${SS}`, operationId: "PolicyStates_SummarizeForManagementGroup" },
  { method: "POST", path: `${SUB}${QS}`, operationId: "PolicyStates_ListQueryResultsForSubscription" },
  { method: "POST", path: `${SUB}${SS}`, operationId: "PolicyStates_SummarizeForSubscription" },
  {
    method: "POST",
    path: `${SUB}${AUTH}/policyAssignments/{policyAssignmentName}${QS}`,
    operationId: "PolicyStates_ListQueryResultsForSubscriptionLevelPolicyAssignment",
  },
  {
    method: "POST",
    path: `${SUB}${AUTH}/policyAssignments/{policyAssignmentName}${SS}`,
    operationId: "PolicyStates_SummarizeForSubscriptionLevelPolicyAssignment",
  },
  {
    method: "POST",
    path: `${SUB}${AUTH}/policyDefinitions/{policyDefinitionName}${QS}`,
    operationId: "PolicyStates_ListQueryResultsForPolicyDefinition",
  },
  {
    method: "POST",
    path: `${SUB}${AUTH}/policyDefinitions/{policyDefinitionName}${SS}`,
    operationId: "PolicyStates_SummarizeForPolicyDefinition",
  },
  {
    method: "POST",
    path: `${SUB}${AUTH}/policySetDefinitions/{policySetDefinitionName}${QS}`,
    operationId: "PolicyStates_ListQueryResultsForPolicySetDefinition",
  },
  {
    method: "POST",
    path: `${SUB}${AUTH}/policySetDefinitions/{policySetDefinitionName}${SS}`,
    operationId: "PolicyStates_SummarizeForPolicySetDefinition",
  },
  { method: "POST", path: `${RG}${QS}`, operationId: "PolicyStates_ListQueryResultsForResourceGroup" },
  { method: "POST", path: `${RG}${SS}`, operationId: "PolicyStates_SummarizeForResourceGroup" },
  {
    method: "POST",
    path: `${RGB}${AUTH}/policyAssignments/{policyAssignmentName}${QS}`,
    operationId: "PolicyStates_ListQueryResultsForResourceGroupLevelPolicyAssignment",
  },
  {
    method: "POST",
    path: `${RGB}${AUTH}/policyAssignments/{policyAssignmentName}${SS}`,
    operationId: "PolicyStates_SummarizeForResourceGroupLevelPolicyAssignment",
  },
  { method: "POST", path: `${RES}${QS}`, operationId: "PolicyStates_ListQueryResultsForResource" },
  { method: "POST", path: `${RES}${SS}`, operationId: "PolicyStates_SummarizeForResource" },
  { method: "GET", path: `${SCOPE}${META}`, operationId: "PolicyStates_GetMetadata" },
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

type PathParams = Readonly<Record<string, string | undefined>>;

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly data: unknown;
  readonly text: string;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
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

function fillPath(template: string, params: object): string {
  const values = params as PathParams;
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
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

function toQuery(options: QueryOptions): Record<string, QueryValue> {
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
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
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
    return this.call<OperationsListResults>("GET", OPS, {}, undefined, options);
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
    return this.call<PolicyStatesQueryResults>("POST", `${MG}${QS}`, params, toQuery(params), options);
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
    return this.call<SummarizeResults>("POST", `${MG}${SS}`, params, toQuery(params), options);
  }

  /** `POST .../policyStates/{policyStatesResource}/queryResults` for a subscription. */
  async listQueryResultsForSubscription(
    params: { readonly subscriptionId: string; readonly policyStatesResource: string } & QueryOptions,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    return this.call<PolicyStatesQueryResults>("POST", `${SUB}${QS}`, params, toQuery(params), options);
  }

  /** `POST .../policyStates/{policyStatesSummaryResource}/summarize` for a subscription. */
  async summarizeForSubscription(
    params: { readonly subscriptionId: string; readonly policyStatesSummaryResource: string } & SummarizeOptions,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    return this.call<SummarizeResults>("POST", `${SUB}${SS}`, params, toQuery(params), options);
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
    return this.call<PolicyStatesQueryResults>(
      "POST",
      `${SUB}${AUTH}/policyAssignments/{policyAssignmentName}${QS}`,
      params,
      toQuery(params),
      options
    );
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
    return this.call<SummarizeResults>(
      "POST",
      `${SUB}${AUTH}/policyAssignments/{policyAssignmentName}${SS}`,
      params,
      toQuery(params),
      options
    );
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
    return this.call<PolicyStatesQueryResults>(
      "POST",
      `${SUB}${AUTH}/policyDefinitions/{policyDefinitionName}${QS}`,
      params,
      toQuery(params),
      options
    );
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
    return this.call<SummarizeResults>(
      "POST",
      `${SUB}${AUTH}/policyDefinitions/{policyDefinitionName}${SS}`,
      params,
      toQuery(params),
      options
    );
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
    return this.call<PolicyStatesQueryResults>(
      "POST",
      `${SUB}${AUTH}/policySetDefinitions/{policySetDefinitionName}${QS}`,
      params,
      toQuery(params),
      options
    );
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
    return this.call<SummarizeResults>(
      "POST",
      `${SUB}${AUTH}/policySetDefinitions/{policySetDefinitionName}${SS}`,
      params,
      toQuery(params),
      options
    );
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
    return this.call<PolicyStatesQueryResults>("POST", `${RG}${QS}`, params, toQuery(params), options);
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
    return this.call<SummarizeResults>("POST", `${RG}${SS}`, params, toQuery(params), options);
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
    return this.call<PolicyStatesQueryResults>(
      "POST",
      `${RGB}${AUTH}/policyAssignments/{policyAssignmentName}${QS}`,
      params,
      toQuery(params),
      options
    );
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
    return this.call<SummarizeResults>(
      "POST",
      `${RGB}${AUTH}/policyAssignments/{policyAssignmentName}${SS}`,
      params,
      toQuery(params),
      options
    );
  }

  /** `POST /{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`. */
  async listQueryResultsForResource(
    params: { readonly resourceId: string; readonly policyStatesResource: string } & QueryOptions,
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    return this.call<PolicyStatesQueryResults>("POST", `${RES}${QS}`, params, toQuery(params), options);
  }

  /** `POST /{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesSummaryResource}/summarize`. */
  async summarizeForResource(
    params: { readonly resourceId: string; readonly policyStatesSummaryResource: string } & SummarizeOptions,
    options: RequestOptions = {}
  ): Promise<SummarizeResults> {
    return this.call<SummarizeResults>("POST", `${RES}${SS}`, params, toQuery(params), options);
  }

  /** `GET /{scope}/providers/Microsoft.PolicyInsights/policyStates/$metadata` - OData metadata XML. */
  async getMetadata(params: { readonly scope: string }, options: RequestOptions = {}): Promise<string> {
    const result = await this.sendRaw("GET", fillPath(`${SCOPE}${META}`, params), { signal: options.signal });
    return result.text;
  }

  private async call<T>(
    method: string,
    template: string,
    params: object,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions
  ): Promise<T> {
    const result = await this.sendRaw(method, fillPath(template, params), { query, signal: options.signal });
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.headers.get("Content-Type") ?? "");

        if (response.ok) {
          return { data: parsed, text };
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
