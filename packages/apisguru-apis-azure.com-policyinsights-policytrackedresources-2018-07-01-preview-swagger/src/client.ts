/**
 * Zero-dependency TypeScript SDK for the Azure Policy Insights
 * PolicyTrackedResources Resource Provider
 * (`apisguru-apis-azure.com-policyinsights-policytrackedresources-2018-07-01-preview-swagger`).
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
    path: "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults",
    operationId: "PolicyTrackedResources_ListQueryResultsForManagementGroup",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults",
    operationId: "PolicyTrackedResources_ListQueryResultsForSubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults",
    operationId: "PolicyTrackedResources_ListQueryResultsForResourceGroup",
  },
  {
    method: "POST",
    path: "/{resourceId}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults",
    operationId: "PolicyTrackedResources_ListQueryResultsForResource",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The only virtual resource name accepted under PolicyTrackedResources. */
export type PolicyTrackedResourcesResource = "default";

/** The only namespace accepted for the management-group route. */
export type ManagementGroupsNamespace = "Microsoft.Management";

/** The policy details of a tracked resource record. */
export interface PolicyDetails {
  readonly policyAssignmentDisplayName?: string;
  readonly policyAssignmentId?: string;
  readonly policyAssignmentScope?: string;
  readonly policyDefinitionId?: string;
  readonly policyDefinitionReferenceId?: string;
  readonly policySetDefinitionId?: string;
}

/** Details of the deployment that created or modified a tracked resource. */
export interface TrackedResourceModificationDetails {
  readonly deploymentId?: string;
  readonly deploymentTime?: string;
  readonly policyDetails?: PolicyDetails;
}

/** One policy tracked resource record. */
export interface PolicyTrackedResource {
  readonly createdBy?: TrackedResourceModificationDetails;
  readonly lastModifiedBy?: TrackedResourceModificationDetails;
  readonly lastUpdateUtc?: string;
  readonly policyDetails?: PolicyDetails;
  readonly trackedResourceId?: string;
}

/** Paged query results returned by every queryResults operation. */
export interface PolicyTrackedResourcesQueryResults {
  readonly nextLink?: string;
  readonly value?: readonly PolicyTrackedResource[];
}

/** Error payload returned by the service on failure. */
export interface QueryFailure {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
  };
}

/** OData query options shared by every operation. */
export interface QueryOptions {
  /** OData filter expression (`$filter`). */
  readonly filter?: string;
  /** Maximum number of records to return (`$top`). */
  readonly top?: number;
  /** Client API version (`api-version`), defaults to the spec version. */
  readonly apiVersion?: string;
}

/** Options accepted by the management-group query. */
export interface ManagementGroupQueryParams extends QueryOptions {
  managementGroupsNamespace: ManagementGroupsNamespace;
  managementGroupName: string;
}

/** Options accepted by the subscription query. */
export interface SubscriptionQueryParams extends QueryOptions {
  subscriptionId: string;
}

/** Options accepted by the resource-group query. */
export interface ResourceGroupQueryParams extends QueryOptions {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Options accepted by the resource query. */
export interface ResourceQueryParams extends QueryOptions {
  /** Resource ID, sent unencoded because the spec sets `x-ms-skip-url-encoding`. */
  resourceId: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Policy Insights PolicyTrackedResources provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listQueryResultsForSubscription({
 *   subscriptionId: "fffedd8f-ffff-fffd-fffd-fffed2f84852",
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

  /**
   * `POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults`
   * — queries policy tracked resources under the management group.
   */
  async listQueryResultsForManagementGroup(
    params: ManagementGroupQueryParams,
    options: RequestOptions = {}
  ): Promise<PolicyTrackedResourcesQueryResults> {
    const path =
      `/providers/${encodeSegment(params.managementGroupsNamespace, "managementGroupsNamespace")}` +
      `/managementGroups/${encodeSegment(params.managementGroupName, "managementGroupName")}` +
      `/providers/Microsoft.PolicyInsights/policyTrackedResources/${encodeSegment(
        "default",
        "policyTrackedResourcesResource"
      )}/queryResults`;
    return this.query(path, params, options);
  }

  /**
   * `POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults`
   * — queries policy tracked resources under the subscription.
   */
  async listQueryResultsForSubscription(
    params: SubscriptionQueryParams,
    options: RequestOptions = {}
  ): Promise<PolicyTrackedResourcesQueryResults> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/providers/Microsoft.PolicyInsights/policyTrackedResources/default/queryResults`;
    return this.query(path, params, options);
  }

  /**
   * `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults`
   * — queries policy tracked resources under the resource group.
   */
  async listQueryResultsForResourceGroup(
    params: ResourceGroupQueryParams,
    options: RequestOptions = {}
  ): Promise<PolicyTrackedResourcesQueryResults> {
    const path =
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      `/providers/Microsoft.PolicyInsights/policyTrackedResources/default/queryResults`;
    return this.query(path, params, options);
  }

  /**
   * `POST /{resourceId}/providers/Microsoft.PolicyInsights/policyTrackedResources/{policyTrackedResourcesResource}/queryResults`
   * — queries policy tracked resources under the resource. The resource ID is
   * interpolated verbatim because the spec sets `x-ms-skip-url-encoding`.
   */
  async listQueryResultsForResource(
    params: ResourceQueryParams,
    options: RequestOptions = {}
  ): Promise<PolicyTrackedResourcesQueryResults> {
    const resourceId = params.resourceId;
    if (resourceId.length === 0) {
      throw new Error("Missing required path parameter: resourceId");
    }
    const trimmed = resourceId.startsWith("/") ? resourceId.slice(1) : resourceId;
    const path = `/${trimmed}/providers/Microsoft.PolicyInsights/policyTrackedResources/default/queryResults`;
    return this.query(path, params, options);
  }

  private async query(
    path: string,
    params: QueryOptions,
    options: RequestOptions
  ): Promise<PolicyTrackedResourcesQueryResults> {
    return this.request<PolicyTrackedResourcesQueryResults>(
      "POST",
      path,
      {
        $top: params.top,
        $filter: params.filter,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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
