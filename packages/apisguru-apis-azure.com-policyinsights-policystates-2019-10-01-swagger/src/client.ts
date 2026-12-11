/**
 * Zero-dependency TypeScript SDK for Azure Policy Insights policy states.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is described once in the table of `./endpoints` and driven
 * by the single generic request pipeline below, hardened by `./security`.
 */
import { OPS, SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";
import {
  assertBodySize,
  assertHeaderName,
  assertHeaderValue,
  assertQueryKey,
  assertQueryValue,
  assertSafePath,
  assertSafePathSegment,
  assertSafeRecord,
  isForbiddenKey,
  redact,
  redactJson,
  sanitizeJson,
} from "./security";
import { SingleFlightToken } from "./token";

export { SDK_ENDPOINTS };
export type { EndpointSpec };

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

/** Parameters of the management group operations. */
export interface ManagementGroupParams extends CommonParams {
  managementGroupsNamespace: string;
  managementGroupName: string;
}

/** Parameters of the subscription scoped operations. */
export interface SubscriptionParams extends CommonParams {
  subscriptionId: string;
}

/** Parameters of the resource group scoped operations. */
export interface ResourceGroupParams extends SubscriptionParams {
  resourceGroupName: string;
}

/** Parameters of the authorization scoped operations. */
export interface AuthorizationParams extends SubscriptionParams {
  authorizationNamespace: string;
}

/** Parameters of the resource scoped operations. */
export interface ResourceParams extends CommonParams {
  resourceId: string;
}

/** Parameters carrying a policy states virtual resource. */
export interface QueryParams extends CommonParams {
  policyStatesResource: string;
}

/** Parameters carrying a policy states summary virtual resource. */
export interface SummaryParams extends CommonParams {
  policyStatesSummaryResource: string;
}

/** One policy state record (OpenAPI payload subset). */
export interface PolicyState {
  readonly "@odata.context"?: string;
  readonly "@odata.id"?: string;
  readonly complianceState?: string;
  readonly isCompliant?: boolean;
  readonly policyAssignmentId?: string;
  readonly policyAssignmentName?: string;
  readonly policyDefinitionId?: string;
  readonly policyDefinitionName?: string;
  readonly policySetDefinitionId?: string;
  readonly policySetDefinitionName?: string;
  readonly resourceGroup?: string;
  readonly resourceId?: string;
  readonly resourceLocation?: string;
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

/** One policy compliance summary. */
export interface Summary {
  readonly "@odata.context"?: string;
  readonly "@odata.id"?: string;
  readonly policyAssignments?: readonly Record<string, unknown>[];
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
  /** OAuth refresh hook, single-flighted across concurrent 401 responses. */
  refreshToken?: () => Promise<string>;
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
const RETRYABLE = [429, 502, 503, 504];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parse a body, bounding its size, dropping polluting keys and redacting secrets. */
function decode<T>(text: string, secret?: string): T {
  assertBodySize(text);
  if (text.length === 0) {
    return undefined as T;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    throw new ApiError("Malformed JSON response", 200, redact(text, secret));
  }
  return redactJson(sanitizeJson(parsed), secret) as T;
}

/** Encode a resource id segment by segment, keeping the readable slashes. */
function encodeResourceId(text: string): string {
  return text
    .split("/")
    .filter((segment) => segment.length > 0 && segment !== "." && segment !== "..")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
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
  private readonly token: SingleFlightToken;
  private readonly refreshToken: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = new SingleFlightToken(options.accessToken);
    this.refreshToken = options.refreshToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Current bearer token (never logged, never echoed in errors). */
  get accessToken(): string | undefined {
    return this.token.current;
  }

  /** Build an absolute URL for an endpoint path, rejecting foreign origins. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    assertSafePath(path);
    const url = new URL(base + (path.startsWith("/") ? path : `/${path}`));
    if (!/^https?:$/.test(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        assertQueryKey(key);
        url.searchParams.set(key, assertQueryValue(String(value)));
      }
    }
    return url;
  }

  /** Replace `{name}` placeholders with validated, encoded path values. */
  private resolve(template: string, values: Record<string, unknown>): string {
    assertSafeRecord("path parameters", values);
    return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      if (isForbiddenKey(name)) {
        throw new Error(`Prototype pollution blocked in path parameter: ${name}`);
      }
      const value = values[name];
      if (value === undefined || value === null || String(value).length === 0) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      const text = assertSafePathSegment(name, String(value));
      return name === "resourceId" ? encodeResourceId(text) : encodeURIComponent(text);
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

  /** Execute any operation of the table with a plain parameter bag. */
  async invoke<T>(operation: EndpointSpec, params: CommonParams = {}): Promise<T> {
    const bag = params as unknown as Record<string, unknown>;
    const path = this.resolve(operation.path, bag);
    const response = await this.send(operation.method, path, this.query(params), params.signal);
    return decode<T>(await response.text(), this.token.current);
  }

  /** `GET /providers/Microsoft.PolicyInsights/operations` — lists available operations. */
  listOperations(params: CommonParams = {}): Promise<OperationsListResults> {
    return this.invoke<OperationsListResults>(OPS.operations, params);
  }

  /** Queries policy states under a management group. */
  listQueryResultsForManagementGroup(
    params: ManagementGroupParams & QueryParams
  ): Promise<PolicyStatesQueryResults> {
    return this.invoke<PolicyStatesQueryResults>(OPS.mgQuery, params);
  }

  /** Summarizes policy states under a management group. */
  summarizeForManagementGroup(
    params: ManagementGroupParams & SummaryParams
  ): Promise<SummarizeResults> {
    return this.invoke<SummarizeResults>(OPS.mgSummary, params);
  }

  /** Triggers a policy evaluation scan for a subscription. */
  triggerSubscriptionEvaluation(params: SubscriptionParams): Promise<void> {
    return this.invoke<void>(OPS.subTrigger, params);
  }

  /** Queries policy states under a subscription. */
  listQueryResultsForSubscription(
    params: SubscriptionParams & QueryParams
  ): Promise<PolicyStatesQueryResults> {
    return this.invoke<PolicyStatesQueryResults>(OPS.subQuery, params);
  }

  /** Summarizes policy states under a subscription. */
  summarizeForSubscription(params: SubscriptionParams & SummaryParams): Promise<SummarizeResults> {
    return this.invoke<SummarizeResults>(OPS.subSummary, params);
  }

  /** Triggers a policy evaluation scan for a resource group. */
  triggerResourceGroupEvaluation(params: ResourceGroupParams): Promise<void> {
    return this.invoke<void>(OPS.rgTrigger, params);
  }

  /** Queries policy states under a resource group. */
  listQueryResultsForResourceGroup(
    params: ResourceGroupParams & QueryParams
  ): Promise<PolicyStatesQueryResults> {
    return this.invoke<PolicyStatesQueryResults>(OPS.rgQuery, params);
  }

  /** Summarizes policy states under a resource group. */
  summarizeForResourceGroup(params: ResourceGroupParams & SummaryParams): Promise<SummarizeResults> {
    return this.invoke<SummarizeResults>(OPS.rgSummary, params);
  }

  /** Queries policy states for a resource. */
  listQueryResultsForResource(
    params: ResourceParams & QueryParams
  ): Promise<PolicyStatesQueryResults> {
    return this.invoke<PolicyStatesQueryResults>(OPS.resourceQuery, params);
  }

  /** Summarizes policy states for a resource. */
  summarizeForResource(params: ResourceParams & SummaryParams): Promise<SummarizeResults> {
    return this.invoke<SummarizeResults>(OPS.resourceSummary, params);
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const { timeoutMs, maxRetries, baseDelayMs, headers: extra, fetchFn, refreshToken } = this;
    const url = this.buildUrl(path, query);
    assertSafeRecord("headers", extra);
    for (const [key, value] of Object.entries(extra)) {
      assertHeaderName(key);
      assertHeaderValue(value);
    }

    for (let attempt = 0; ; attempt += 1) {
      const used = this.token.current;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const composed = signal ? AbortSignal.any([signal, controller.signal]) : controller.signal;
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(extra)) {
          headers.set(key, value);
        }
        headers.set("Accept", "application/json");
        if (used !== undefined) {
          headers.set("Authorization", `Bearer ${assertHeaderValue(used)}`);
        }

        const response = await fetchFn(url, { method, headers, signal: composed });
        if (response.status === 401 && refreshToken !== undefined && attempt < maxRetries) {
          await response.text();
          await this.token.get(refreshToken, used);
          continue;
        }
        if (response.ok) {
          return response;
        }
        const text = assertBodySize(await response.text());
        let parsed: unknown = redact(text, used);
        if (text.length > 0) {
          try {
            parsed = redactJson(sanitizeJson(JSON.parse(text) as unknown), used);
          } catch {
            parsed = redact(text, used);
          }
        }
        const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
        const delay =
          Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.min(retryAfter * 1000, 2_000)
            : baseDelayMs * (attempt + 1);
        if (RETRYABLE.includes(response.status) && attempt < maxRetries) {
          await sleep(delay);
          continue;
        }
        throw new ApiError(
          redact(`HTTP ${response.status} for ${method} ${path}`, used),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < maxRetries) {
          await sleep(baseDelayMs * (attempt + 1));
          continue;
        }
        throw new Error(redact(error instanceof Error ? error.message : "Request failed", used));
      } finally {
        clearTimeout(timer);
      }
    }
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
