/**
 * Zero-dependency TypeScript SDK for the Azure Policy Insights Policy States API
 * (`apisguru-apis-azure.com-policyinsights-policystates-2017-10-17-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { parseBody } from "./parse-body.part";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Policy States OpenAPI document. */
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
    operationId: "PolicyStates_ListQueryResultsForSubscription",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
    operationId: "PolicyStates_ListQueryResultsForResourceGroup",
  },
  {
    method: "POST",
    path: "/{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
    operationId: "PolicyStates_ListQueryResultsForResource",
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

/** The virtual resource under the `policyStates` resource type. */
export type PolicyStatesResource = "default" | "latest";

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

/** Error definition returned by the service. */
export interface ErrorDefinition {
  readonly code?: string;
  readonly message?: string;
}

/** Error response. */
export interface QueryFailure {
  readonly error?: ErrorDefinition;
}

/** OData query options shared by every `queryResults` operation. */
export interface QueryOptions {
  /** Maximum number of records to return (`$top`). */
  readonly top?: number;
  /** Ordering expression using OData notation (`$orderby`). */
  readonly orderBy?: string;
  /** Select expression using OData notation (`$select`). */
  readonly select?: string;
  /** ISO 8601 timestamp specifying the start of the interval (`$from`). */
  readonly from?: string;
  /** ISO 8601 timestamp specifying the end of the interval (`$to`). */
  readonly to?: string;
  /** OData filter expression (`$filter`). */
  readonly filter?: string;
  /** OData apply expression for aggregations (`$apply`). */
  readonly apply?: string;
}

/** Constructor options for {@link PolicyStatesClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-10-17-preview`. */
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

/** Error thrown for non-2xx responses. */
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
const DEFAULT_API_VERSION = "2017-10-17-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const PATH_LIKE_PARAMS: ReadonlySet<string> = new Set(["resourceId", "scope"]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly accept?: string;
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
  return `/${segments.join("/")}`;
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return PATH_LIKE_PARAMS.has(key) ? encodeResourcePath(key, value) : encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
}

function toQuery(options: QueryOptions | undefined): Record<string, QueryValue> {
  if (!options) {
    return {};
  }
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

/**
 * Typed client for the Azure Policy Insights Policy States API.
 *
 * @example
 * const client = new PolicyStatesClient({ token: process.env.AZURE_TOKEN });
 * const states = await client.listQueryResultsForSubscription("latest", "sub-id");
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

  /** `POST /providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`. */
  async listQueryResultsForManagementGroup(
    managementGroupsNamespace: string,
    managementGroupName: string,
    policyStatesResource: PolicyStatesResource,
    query: QueryOptions = {},
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const path = fillPath(
      "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      { managementGroupsNamespace, managementGroupName, policyStatesResource }
    );
    return this.send<PolicyStatesQueryResults>("POST", path, {
      query: toQuery(query),
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`. */
  async listQueryResultsForSubscription(
    policyStatesResource: PolicyStatesResource,
    subscriptionId: string,
    query: QueryOptions = {},
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      { subscriptionId, policyStatesResource }
    );
    return this.send<PolicyStatesQueryResults>("POST", path, {
      query: toQuery(query),
      signal: options.signal,
    });
  }

  /** `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`. */
  async listQueryResultsForResourceGroup(
    policyStatesResource: PolicyStatesResource,
    subscriptionId: string,
    resourceGroupName: string,
    query: QueryOptions = {},
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      { subscriptionId, resourceGroupName, policyStatesResource }
    );
    return this.send<PolicyStatesQueryResults>("POST", path, {
      query: toQuery(query),
      signal: options.signal,
    });
  }

  /** `POST /{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults`. */
  async listQueryResultsForResource(
    resourceId: string,
    policyStatesResource: PolicyStatesResource,
    query: QueryOptions = {},
    options: RequestOptions = {}
  ): Promise<PolicyStatesQueryResults> {
    const path = fillPath(
      "/{resourceId}/providers/Microsoft.PolicyInsights/policyStates/{policyStatesResource}/queryResults",
      { resourceId, policyStatesResource }
    );
    return this.send<PolicyStatesQueryResults>("POST", path, {
      query: toQuery(query),
      signal: options.signal,
    });
  }

  /** `GET /{scope}/providers/Microsoft.PolicyInsights/policyStates/$metadata` - OData metadata XML. */
  async getMetadata(scope: string, options: RequestOptions = {}): Promise<string> {
    const path = fillPath("/{scope}/providers/Microsoft.PolicyInsights/policyStates/$metadata", { scope });
    const result = await this.sendRaw("GET", path, {
      accept: "application/xml",
      signal: options.signal,
    });
    return typeof result.data === "string" ? result.data : JSON.stringify(result.data);
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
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
        headers.set("Accept", options.accept ?? "application/json");
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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
