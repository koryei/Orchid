/**
 * Zero-dependency TypeScript SDK for the Azure Policy Events API
 * (`apisguru-apis-azure.com-policyinsights-policyevents-2018-04-04-swagger`).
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
    method: "POST",
    path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
    operationId: "PolicyEvents_ListQueryResultsForManagementGroup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
    operationId: "PolicyEvents_ListQueryResultsForSubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
    operationId: "PolicyEvents_ListQueryResultsForSubscriptionLevelPolicyAssignment",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
    operationId: "PolicyEvents_ListQueryResultsForPolicyDefinition",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
    operationId: "PolicyEvents_ListQueryResultsForPolicySetDefinition",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
    operationId: "PolicyEvents_ListQueryResultsForResourceGroup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
    operationId: "PolicyEvents_ListQueryResultsForResourceGroupLevelPolicyAssignment",
  },
  {
    method: "POST",
    path: "/{resourceId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
    operationId: "PolicyEvents_ListQueryResultsForResource",
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.PolicyInsights/policyEvents/$metadata",
    operationId: "PolicyEvents_GetMetadata",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A single policy event record. */
export interface PolicyEvent {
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
  principalOid?: string;
  resourceGroup?: string;
  resourceId?: string;
  resourceLocation?: string;
  resourceTags?: string;
  resourceType?: string;
  subscriptionId?: string;
  tenantId?: string;
  timestamp?: string;
}

/** Query results returned by every `queryResults` operation. */
export interface PolicyEventsQueryResults {
  "@odata.context"?: string;
  "@odata.count"?: number;
  value?: PolicyEvent[];
}

/** Error response returned by the service. */
export interface QueryFailure {
  error?: {
    code?: string;
    message?: string;
  };
}

/** OData metadata XML document. */
export type MetadataDocument = string;

/** Path and OData query options shared by every `queryResults` operation. */
export interface PolicyEventsQueryParams {
  /** Virtual resource name; the service only accepts `default`. */
  policyEventsResource?: string;
  /** Maximum number of records to return. */
  top?: number;
  /** Ordering expression using OData notation. */
  orderBy?: string;
  /** Select expression limiting the columns on each record. */
  select?: string;
  /** ISO 8601 start of the interval to query. */
  from?: string;
  /** ISO 8601 end of the interval to query. */
  to?: string;
  /** OData filter expression. */
  filter?: string;
  /** OData apply expression for aggregations. */
  apply?: string;
}

/** Options for management-group scoped queries. */
export interface ManagementGroupQueryParams extends PolicyEventsQueryParams {
  managementGroupName?: string;
  managementGroupsNamespace?: string;
}

/** Options for subscription scoped queries. */
export interface SubscriptionQueryParams extends PolicyEventsQueryParams {
  subscriptionId?: string;
}

/** Options for subscription level policy assignment queries. */
export interface SubscriptionLevelPolicyAssignmentQueryParams extends SubscriptionQueryParams {
  policyAssignmentName: string;
  authorizationNamespace?: string;
}

/** Options for subscription level policy definition queries. */
export interface PolicyDefinitionQueryParams extends SubscriptionQueryParams {
  policyDefinitionName: string;
  authorizationNamespace?: string;
}

/** Options for subscription level policy set definition queries. */
export interface PolicySetDefinitionQueryParams extends SubscriptionQueryParams {
  policySetDefinitionName: string;
  authorizationNamespace?: string;
}

/** Options for resource group scoped queries. */
export interface ResourceGroupQueryParams extends SubscriptionQueryParams {
  resourceGroupName: string;
}

/** Options for resource group level policy assignment queries. */
export interface ResourceGroupLevelPolicyAssignmentQueryParams extends ResourceGroupQueryParams {
  policyAssignmentName: string;
  authorizationNamespace?: string;
}

/** Options for single resource scoped queries. */
export interface ResourceQueryParams extends PolicyEventsQueryParams {
  resourceId: string;
}

/** Options for the metadata operation. */
export interface MetadataParams {
  scope?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2018-04-04`. */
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
const DEFAULT_API_VERSION = "2018-04-04";
const DEFAULT_POLICY_EVENTS_RESOURCE = "default";
const DEFAULT_AUTHORIZATION_NAMESPACE = "Microsoft.Authorization";
const DEFAULT_MANAGEMENT_GROUPS_NAMESPACE = "Microsoft.Management";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function encodeScope(value: string): string {
  return value
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeSegment(segment))
    .join("/");
}

function requireParam(value: string | undefined, name: string): string {
  if (!value) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return value;
}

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
 * Typed client for the Azure Policy Events API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const events = await client.listQueryResultsForSubscription({ top: 10 });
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

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  /** `POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`. */
  async listQueryResultsForManagementGroup(
    params: ManagementGroupQueryParams = {},
    options: RequestOptions = {}
  ): Promise<PolicyEventsQueryResults> {
    const managementGroupName = requireParam(params.managementGroupName, "managementGroupName");
    const namespace = params.managementGroupsNamespace ?? DEFAULT_MANAGEMENT_GROUPS_NAMESPACE;
    return this.queryResults(
      `/providers/${encodeSegment(namespace)}/managementGroups/${encodeSegment(managementGroupName)}`,
      params,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`. */
  async listQueryResultsForSubscription(
    params: SubscriptionQueryParams = {},
    options: RequestOptions = {}
  ): Promise<PolicyEventsQueryResults> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.queryResults(`/subscriptions/${encodeSegment(sub)}`, params, options);
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`. */
  async listQueryResultsForSubscriptionLevelPolicyAssignment(
    params: SubscriptionLevelPolicyAssignmentQueryParams,
    options: RequestOptions = {}
  ): Promise<PolicyEventsQueryResults> {
    const sub = this.subscriptionOf(params.subscriptionId);
    const namespace = params.authorizationNamespace ?? DEFAULT_AUTHORIZATION_NAMESPACE;
    return this.queryResults(
      `/subscriptions/${encodeSegment(sub)}/providers/${encodeSegment(
        namespace
      )}/policyAssignments/${encodeSegment(params.policyAssignmentName)}`,
      params,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`. */
  async listQueryResultsForPolicyDefinition(
    params: PolicyDefinitionQueryParams,
    options: RequestOptions = {}
  ): Promise<PolicyEventsQueryResults> {
    const sub = this.subscriptionOf(params.subscriptionId);
    const namespace = params.authorizationNamespace ?? DEFAULT_AUTHORIZATION_NAMESPACE;
    return this.queryResults(
      `/subscriptions/${encodeSegment(sub)}/providers/${encodeSegment(
        namespace
      )}/policyDefinitions/${encodeSegment(params.policyDefinitionName)}`,
      params,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`. */
  async listQueryResultsForPolicySetDefinition(
    params: PolicySetDefinitionQueryParams,
    options: RequestOptions = {}
  ): Promise<PolicyEventsQueryResults> {
    const sub = this.subscriptionOf(params.subscriptionId);
    const namespace = params.authorizationNamespace ?? DEFAULT_AUTHORIZATION_NAMESPACE;
    return this.queryResults(
      `/subscriptions/${encodeSegment(sub)}/providers/${encodeSegment(
        namespace
      )}/policySetDefinitions/${encodeSegment(params.policySetDefinitionName)}`,
      params,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`. */
  async listQueryResultsForResourceGroup(
    params: ResourceGroupQueryParams,
    options: RequestOptions = {}
  ): Promise<PolicyEventsQueryResults> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.queryResults(
      `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(params.resourceGroupName)}`,
      params,
      options
    );
  }

  /** `POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`. */
  async listQueryResultsForResourceGroupLevelPolicyAssignment(
    params: ResourceGroupLevelPolicyAssignmentQueryParams,
    options: RequestOptions = {}
  ): Promise<PolicyEventsQueryResults> {
    const sub = this.subscriptionOf(params.subscriptionId);
    const namespace = params.authorizationNamespace ?? DEFAULT_AUTHORIZATION_NAMESPACE;
    return this.queryResults(
      `/subscriptions/${encodeSegment(sub)}/resourcegroups/${encodeSegment(
        params.resourceGroupName
      )}/providers/${encodeSegment(namespace)}/policyAssignments/${encodeSegment(params.policyAssignmentName)}`,
      params,
      options
    );
  }

  /** `POST /{resourceId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults`. */
  async listQueryResultsForResource(
    params: ResourceQueryParams,
    options: RequestOptions = {}
  ): Promise<PolicyEventsQueryResults> {
    return this.queryResults(`/${encodeScope(requireParam(params.resourceId, "resourceId"))}`, params, options);
  }

  /** `GET /{scope}/providers/Microsoft.PolicyInsights/policyEvents/$metadata` — returns the OData metadata XML. */
  async getMetadata(params: MetadataParams = {}, options: RequestOptions = {}): Promise<MetadataDocument> {
    const scope = encodeScope(requireParam(params.scope, "scope"));
    return this.request<MetadataDocument>(
      "GET",
      `/${scope}/providers/Microsoft.PolicyInsights/policyEvents/$metadata`,
      {},
      options,
      true
    );
  }

  private queryResults(
    prefix: string,
    params: PolicyEventsQueryParams,
    options: RequestOptions
  ): Promise<PolicyEventsQueryResults> {
    const resource = params.policyEventsResource ?? DEFAULT_POLICY_EVENTS_RESOURCE;
    return this.request<PolicyEventsQueryResults>(
      "POST",
      `${prefix}/providers/Microsoft.PolicyInsights/policyEvents/${encodeSegment(resource)}/queryResults`,
      {
        $top: params.top,
        $orderby: params.orderBy,
        $select: params.select,
        $from: params.from,
        $to: params.to,
        $filter: params.filter,
        $apply: params.apply,
      },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    rawText = false
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        headers.set("Accept", rawText ? "application/xml, application/json" : "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = rawText ? text : parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
