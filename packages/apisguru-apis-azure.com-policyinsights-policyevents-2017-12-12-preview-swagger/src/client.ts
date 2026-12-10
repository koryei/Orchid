/**
 * Zero-dependency TypeScript SDK for the Azure Policy Insights Policy Events API
 * (2017-12-12-preview).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** OData query options shared by every policy events query operation. */
export interface QueryOptions {
  top?: number;
  orderBy?: string;
  select?: string;
  from?: string;
  to?: string;
  filter?: string;
  apply?: string;
  apiVersion?: string;
}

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

export interface PolicyEventsQueryResults {
  "@odata.context"?: string;
  "@odata.count"?: number;
  value?: PolicyEvent[];
}

export interface QueryFailure {
  error?: {
    code?: string;
    message?: string;
  };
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

export type PolicyEventsResource = "default";

export interface ManagementGroupScope extends QueryOptions {
  managementGroupName: string;
  policyEventsResource: PolicyEventsResource;
}

export interface SubscriptionScope extends QueryOptions {
  subscriptionId: string;
  policyEventsResource: PolicyEventsResource;
}

export interface SubscriptionPolicyAssignmentScope extends QueryOptions {
  subscriptionId: string;
  policyAssignmentName: string;
  policyEventsResource: PolicyEventsResource;
}

export interface SubscriptionPolicyDefinitionScope extends QueryOptions {
  subscriptionId: string;
  policyDefinitionName: string;
  policyEventsResource: PolicyEventsResource;
}

export interface SubscriptionPolicySetDefinitionScope extends QueryOptions {
  subscriptionId: string;
  policySetDefinitionName: string;
  policyEventsResource: PolicyEventsResource;
}

export interface ResourceGroupScope extends QueryOptions {
  subscriptionId: string;
  resourceGroupName: string;
  policyEventsResource: PolicyEventsResource;
}

export interface ResourceGroupPolicyAssignmentScope extends QueryOptions {
  subscriptionId: string;
  resourceGroupName: string;
  policyAssignmentName: string;
  policyEventsResource: PolicyEventsResource;
}

export interface ResourceScope extends QueryOptions {
  resourceId: string;
  policyEventsResource: PolicyEventsResource;
}

export interface MetadataScope {
  scope: string;
  apiVersion?: string;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-12-12-preview";

/**
 * Validates a single path parameter and percent-encodes each segment while
 * keeping the slash separators Azure resource identifiers rely on.
 */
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
  const resolved = template.replace(/\{([^}]+)\}/g, (match, key: string, offset: number, whole: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    const safe = sanitizePathParam(value);
    const prev = offset > 0 ? whole.charAt(offset - 1) : "";
    return prev === "/" && safe.startsWith("/") ? safe.slice(1) : safe;
  });
  const normalized = resolved.replace(/^\/+/, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

function requireValue(name: string, value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${name} is required`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestOptions {
  body?: unknown;
  expect?: "json" | "text";
}

export class PolicyEventsClient {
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

  private buildUrl(path: string, query: Record<string, string | number | undefined>): string {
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

  private queryOf(options: QueryOptions): Record<string, string | number | undefined> {
    return {
      "$top": options.top,
      "$orderby": options.orderBy,
      "$select": options.select,
      "$from": options.from,
      "$to": options.to,
      "$filter": options.filter,
      "$apply": options.apply,
      "api-version": options.apiVersion,
    };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>,
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const expect = options.expect ?? "json";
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
        let parsed: unknown = undefined;
        const isJson = (response.headers.get("Content-Type") ?? "").toLowerCase().includes("json");
        if (text.length > 0) {
          if (expect === "text" && !isJson) {
            parsed = text;
          } else {
            try {
              parsed = JSON.parse(text);
            } catch {
              if (response.ok && expect === "json") {
                throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
              }
              parsed = text;
            }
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

  /** Queries policy events for the resources under the management group. */
  async listQueryResultsForManagementGroup(
    params: ManagementGroupScope
  ): Promise<PolicyEventsQueryResults | undefined> {
    const managementGroupName = requireValue("managementGroupName", params.managementGroupName);
    const policyEventsResource = requireValue("policyEventsResource", params.policyEventsResource);
    return this.request<PolicyEventsQueryResults | undefined>(
      "POST",
      buildPath(
        "/providers/{managementGroupsNamespace}/managementGroups/{managementGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
        {
          managementGroupsNamespace: "Microsoft.Management",
          managementGroupName,
          policyEventsResource,
        }
      ),
      this.queryOf(params)
    );
  }

  /** Queries policy events for the resources under the subscription. */
  async listQueryResultsForSubscription(
    params: SubscriptionScope
  ): Promise<PolicyEventsQueryResults | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const policyEventsResource = requireValue("policyEventsResource", params.policyEventsResource);
    return this.request<PolicyEventsQueryResults | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
        { subscriptionId, policyEventsResource }
      ),
      this.queryOf(params)
    );
  }

  /** Queries policy events for the subscription level policy assignment. */
  async listQueryResultsForSubscriptionLevelPolicyAssignment(
    params: SubscriptionPolicyAssignmentScope
  ): Promise<PolicyEventsQueryResults | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const policyAssignmentName = requireValue("policyAssignmentName", params.policyAssignmentName);
    const policyEventsResource = requireValue("policyEventsResource", params.policyEventsResource);
    return this.request<PolicyEventsQueryResults | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
        {
          subscriptionId,
          authorizationNamespace: "Microsoft.Authorization",
          policyAssignmentName,
          policyEventsResource,
        }
      ),
      this.queryOf(params)
    );
  }

  /** Queries policy events for the subscription level policy definition. */
  async listQueryResultsForPolicyDefinition(
    params: SubscriptionPolicyDefinitionScope
  ): Promise<PolicyEventsQueryResults | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const policyDefinitionName = requireValue("policyDefinitionName", params.policyDefinitionName);
    const policyEventsResource = requireValue("policyEventsResource", params.policyEventsResource);
    return this.request<PolicyEventsQueryResults | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policyDefinitions/{policyDefinitionName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
        {
          subscriptionId,
          authorizationNamespace: "Microsoft.Authorization",
          policyDefinitionName,
          policyEventsResource,
        }
      ),
      this.queryOf(params)
    );
  }

  /** Queries policy events for the subscription level policy set definition. */
  async listQueryResultsForPolicySetDefinition(
    params: SubscriptionPolicySetDefinitionScope
  ): Promise<PolicyEventsQueryResults | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const policySetDefinitionName = requireValue("policySetDefinitionName", params.policySetDefinitionName);
    const policyEventsResource = requireValue("policyEventsResource", params.policyEventsResource);
    return this.request<PolicyEventsQueryResults | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/providers/{authorizationNamespace}/policySetDefinitions/{policySetDefinitionName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
        {
          subscriptionId,
          authorizationNamespace: "Microsoft.Authorization",
          policySetDefinitionName,
          policyEventsResource,
        }
      ),
      this.queryOf(params)
    );
  }

  /** Queries policy events for the resources under the resource group. */
  async listQueryResultsForResourceGroup(
    params: ResourceGroupScope
  ): Promise<PolicyEventsQueryResults | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const policyEventsResource = requireValue("policyEventsResource", params.policyEventsResource);
    return this.request<PolicyEventsQueryResults | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
        { subscriptionId, resourceGroupName, policyEventsResource }
      ),
      this.queryOf(params)
    );
  }

  /** Queries policy events for the resource group level policy assignment. */
  async listQueryResultsForResourceGroupLevelPolicyAssignment(
    params: ResourceGroupPolicyAssignmentScope
  ): Promise<PolicyEventsQueryResults | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    const policyAssignmentName = requireValue("policyAssignmentName", params.policyAssignmentName);
    const policyEventsResource = requireValue("policyEventsResource", params.policyEventsResource);
    return this.request<PolicyEventsQueryResults | undefined>(
      "POST",
      buildPath(
        "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{authorizationNamespace}/policyAssignments/{policyAssignmentName}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
        {
          subscriptionId,
          resourceGroupName,
          authorizationNamespace: "Microsoft.Authorization",
          policyAssignmentName,
          policyEventsResource,
        }
      ),
      this.queryOf(params)
    );
  }

  /** Queries policy events for the resource. */
  async listQueryResultsForResource(params: ResourceScope): Promise<PolicyEventsQueryResults | undefined> {
    const resourceId = requireValue("resourceId", params.resourceId);
    const policyEventsResource = requireValue("policyEventsResource", params.policyEventsResource);
    return this.request<PolicyEventsQueryResults | undefined>(
      "POST",
      buildPath(
        "/{resourceId}/providers/Microsoft.PolicyInsights/policyEvents/{policyEventsResource}/queryResults",
        { resourceId, policyEventsResource }
      ),
      this.queryOf(params)
    );
  }

  /** Gets the OData metadata XML document describing the policy events entity. */
  async getMetadata(params: MetadataScope): Promise<string | undefined> {
    const scope = requireValue("scope", params.scope);
    return this.request<string | undefined>(
      "GET",
      buildPath("/{scope}/providers/Microsoft.PolicyInsights/policyEvents/$metadata", { scope }),
      { "api-version": params.apiVersion },
      { expect: "text" }
    );
  }
}

export function createClient(options: ClientOptions = {}): PolicyEventsClient {
  return new PolicyEventsClient(options);
}
