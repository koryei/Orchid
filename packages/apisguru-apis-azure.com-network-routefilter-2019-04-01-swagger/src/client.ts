/**
 * Zero-dependency TypeScript SDK for the Azure Network Route Filters API
 * (Microsoft.Network 2019-04-01). Uses only Web Standards: fetch, URL,
 * Headers and AbortController.
 */

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

export interface RouteFilterRuleProperties {
  access?: "Allow" | "Deny";
  communities?: string[];
  provisioningState?: string;
  routeFilterRuleType?: "Community";
}

export interface RouteFilterRule {
  id?: string;
  name?: string;
  location?: string;
  etag?: string;
  properties?: RouteFilterRuleProperties;
}

export interface RouteFilterProperties {
  rules?: RouteFilterRule[];
  peerings?: SubResource[];
  ipv6Peerings?: SubResource[];
  provisioningState?: string;
}

export interface SubResource {
  id?: string;
}

export interface RouteFilter {
  id?: string;
  name?: string;
  type?: string;
  location: string;
  tags?: Record<string, string>;
  etag?: string;
  properties?: RouteFilterProperties;
}

export interface PatchRouteFilter {
  id?: string;
  name?: string;
  type?: string;
  tags?: Record<string, string>;
  etag?: string;
  properties?: RouteFilterProperties;
}

export interface PatchRouteFilterRule {
  id?: string;
  name?: string;
  etag?: string;
  properties?: RouteFilterRuleProperties;
}

export interface RouteFilterListResult {
  value?: RouteFilter[];
  nextLink?: string;
}

export interface RouteFilterRuleListResult {
  value?: RouteFilterRule[];
  nextLink?: string;
}

export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export interface ClientOptions {
  /** Azure bearer token (AAD) used for the Authorization header. */
  accessToken?: string;
  /** Base URL; defaults to the Azure Resource Manager endpoint. */
  baseUrl?: string;
  /** API version query value; defaults to 2019-04-01. */
  apiVersion?: string;
  /** Custom fetch implementation (defaults to globalThis.fetch). */
  fetch?: FetchLike;
  /** Abort signal applied to every request. */
  signal?: AbortSignal;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
}

export interface RequestOptions {
  signal?: AbortSignal;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: string;
  readonly requestId: string | undefined;

  constructor(status: number, body: string, requestId: string | undefined) {
    super(`HTTP ${status}${requestId ? ` (${requestId})` : ""}: ${body.slice(0, 300)}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.requestId = requestId;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-04-01";
const ROUTE_FILTERS = "/providers/Microsoft.Network/routeFilters";

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
}

export const SDK_ENDPOINTS: SDKEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/routeFilters",
    operationId: "RouteFilters_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters",
    operationId: "RouteFilters_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
    operationId: "RouteFilters_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
    operationId: "RouteFilters_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
    operationId: "RouteFilters_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}",
    operationId: "RouteFilters_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules",
    operationId: "RouteFilterRules_ListByRouteFilter",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
    operationId: "RouteFilterRules_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
    operationId: "RouteFilterRules_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
    operationId: "RouteFilterRules_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/routeFilters/{routeFilterName}/routeFilterRules/{ruleName}",
    operationId: "RouteFilterRules_CreateOrUpdate",
  },
];

export class RouteFiltersClient {
  private readonly accessToken: string | undefined;
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly fetchImpl: FetchLike;
  private readonly signal: AbortSignal | undefined;
  private readonly headers: Record<string, string>;

  constructor(options: ClientOptions = {}) {
    this.accessToken = options.accessToken;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchImpl = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.signal = options.signal;
    this.headers = options.headers ?? {};
  }

  private filterPath(subscriptionId: string, resourceGroupName: string, routeFilterName: string): string {
    return `/subscriptions/${encodeSegment(subscriptionId)}/resourceGroups/${encodeSegment(
      resourceGroupName
    )}${ROUTE_FILTERS}/${encodeSegment(routeFilterName)}`;
  }

  private rulePath(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string
  ): string {
    return `${this.filterPath(subscriptionId, resourceGroupName, routeFilterName)}/routeFilterRules/${encodeSegment(
      ruleName
    )}`;
  }

  private buildUrl(pathname: string, query: Record<string, string | undefined> = {}): string {
    const url = new URL(`${this.baseUrl}${pathname}`);
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== "") url.searchParams.set(key, value);
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    pathname: string,
    query: Record<string, string | undefined>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const headers = new Headers({ Accept: "application/json", ...this.headers });
    if (body !== undefined) headers.set("Content-Type", "application/json");
    if (this.accessToken) headers.set("Authorization", `Bearer ${this.accessToken}`);
    const signal = options.signal ?? this.signal;
    const init: RequestInit = { method, headers };
    if (body !== undefined) init.body = JSON.stringify(body);
    if (signal) init.signal = signal;
    const response = await this.fetchImpl(this.buildUrl(pathname, query), init);
    const text = await response.text();
    if (!response.ok) {
      throw new ApiError(response.status, text, response.headers.get("x-ms-request-id") ?? undefined);
    }
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  }

  /** RouteFilters_List: Gets all route filters in a subscription. */
  listRouteFilters(subscriptionId: string, options: RequestOptions = {}): Promise<RouteFilterListResult> {
    return this.request<RouteFilterListResult>(
      "GET",
      `/subscriptions/${encodeSegment(subscriptionId)}${ROUTE_FILTERS}`,
      {},
      undefined,
      options
    );
  }

  /** RouteFilters_ListByResourceGroup: Gets all route filters in a resource group. */
  listRouteFiltersByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<RouteFilterListResult> {
    return this.request<RouteFilterListResult>(
      "GET",
      `/subscriptions/${encodeSegment(subscriptionId)}/resourceGroups/${encodeSegment(
        resourceGroupName
      )}${ROUTE_FILTERS}`,
      {},
      undefined,
      options
    );
  }

  /** RouteFilters_Get: Gets the specified route filter. */
  getRouteFilter(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    expand?: string,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.request<RouteFilter>(
      "GET",
      this.filterPath(subscriptionId, resourceGroupName, routeFilterName),
      { $expand: expand },
      undefined,
      options
    );
  }

  /** RouteFilters_CreateOrUpdate: Creates or updates a route filter. */
  createOrUpdateRouteFilter(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    body: RouteFilter,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.request<RouteFilter>(
      "PUT",
      this.filterPath(subscriptionId, resourceGroupName, routeFilterName),
      {},
      body,
      options
    );
  }

  /** RouteFilters_Update: Updates a route filter in a specified resource group. */
  updateRouteFilter(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    body: PatchRouteFilter,
    options: RequestOptions = {}
  ): Promise<RouteFilter> {
    return this.request<RouteFilter>(
      "PATCH",
      this.filterPath(subscriptionId, resourceGroupName, routeFilterName),
      {},
      body,
      options
    );
  }

  /** RouteFilters_Delete: Deletes the specified route filter. */
  deleteRouteFilter(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.filterPath(subscriptionId, resourceGroupName, routeFilterName),
      {},
      undefined,
      options
    );
  }

  /** RouteFilterRules_ListByRouteFilter: Gets all RouteFilterRules in a route filter. */
  listRouteFilterRules(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    options: RequestOptions = {}
  ): Promise<RouteFilterRuleListResult> {
    return this.request<RouteFilterRuleListResult>(
      "GET",
      `${this.filterPath(subscriptionId, resourceGroupName, routeFilterName)}/routeFilterRules`,
      {},
      undefined,
      options
    );
  }

  /** RouteFilterRules_Get: Gets the specified rule from a route filter. */
  getRouteFilterRule(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.request<RouteFilterRule>(
      "GET",
      this.rulePath(subscriptionId, resourceGroupName, routeFilterName, ruleName),
      {},
      undefined,
      options
    );
  }

  /** RouteFilterRules_CreateOrUpdate: Creates or updates a route in the specified route filter. */
  createOrUpdateRouteFilterRule(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string,
    body: RouteFilterRule,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.request<RouteFilterRule>(
      "PUT",
      this.rulePath(subscriptionId, resourceGroupName, routeFilterName, ruleName),
      {},
      body,
      options
    );
  }

  /** RouteFilterRules_Update: Updates a route in the specified route filter. */
  updateRouteFilterRule(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string,
    body: PatchRouteFilterRule,
    options: RequestOptions = {}
  ): Promise<RouteFilterRule> {
    return this.request<RouteFilterRule>(
      "PATCH",
      this.rulePath(subscriptionId, resourceGroupName, routeFilterName, ruleName),
      {},
      body,
      options
    );
  }

  /** RouteFilterRules_Delete: Deletes the specified rule from a route filter. */
  deleteRouteFilterRule(
    subscriptionId: string,
    resourceGroupName: string,
    routeFilterName: string,
    ruleName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      this.rulePath(subscriptionId, resourceGroupName, routeFilterName, ruleName),
      {},
      undefined,
      options
    );
  }
}

export function createClient(options: ClientOptions = {}): RouteFiltersClient {
  return new RouteFiltersClient(options);
}
