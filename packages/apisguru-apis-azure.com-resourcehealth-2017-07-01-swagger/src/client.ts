/**
 * Zero-dependency TypeScript SDK for the Azure Resource Health REST API (2017-07-01).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface Resource {
  id?: string;
  name?: string;
  type?: string;
}

export type AvailabilityStateValues = "Available" | "Unavailable" | "Unknown";

export type ReasonChronicityTypes = "Transient" | "Persistent";

export type SeverityValues = "Information" | "Warning" | "Error";

export type StageValues = "Active" | "Resolve" | "Archived";

export interface RecommendedAction {
  action?: string;
  actionUrl?: string;
  actionUrlText?: string;
}

export interface ServiceImpactingEvent {
  correlationId?: string;
  eventStartTime?: string;
  eventStatusLastModifiedTime?: string;
  incidentProperties?: {
    incidentType?: string;
    region?: string;
    service?: string;
    title?: string;
  };
  status?: {
    value?: string;
  };
}

export interface RecentlyResolvedState {
  resolvedTime?: string;
  unavailabilitySummary?: string;
  unavailableOccurredTime?: string;
}

export interface AvailabilityStatusProperties {
  availabilityState?: AvailabilityStateValues;
  detailedStatus?: string;
  healthEventCategory?: string;
  healthEventCause?: string;
  healthEventId?: string;
  healthEventType?: string;
  occuredTime?: string;
  reasonChronicity?: ReasonChronicityTypes;
  reasonType?: string;
  recentlyResolvedState?: RecentlyResolvedState;
  recommendedActions?: RecommendedAction[];
  reportedTime?: string;
  resolutionETA?: string;
  rootCauseAttributionTime?: string;
  serviceImpactingEvents?: ServiceImpactingEvent[];
  summary?: string;
}

export interface AvailabilityStatus extends Resource {
  location?: string;
  properties?: AvailabilityStatusProperties;
}

export interface AvailabilityStatusListResult {
  nextLink?: string;
  value: AvailabilityStatus[];
}

export interface ImpactedRegion {
  id?: string;
  name?: string;
}

export interface EmergingIssueImpact {
  id?: string;
  name?: string;
  regions?: ImpactedRegion[];
}

export interface StatusActiveEvent {
  cloud?: string;
  description?: string;
  impacts?: EmergingIssueImpact[];
  lastModifiedTime?: string;
  published?: boolean;
  severity?: SeverityValues;
  stage?: StageValues;
  startTime?: string;
  title?: string;
  trackingId?: string;
}

export interface StatusBanner {
  cloud?: string;
  lastModifiedTime?: string;
  message?: string;
  title?: string;
}

export interface EmergingIssue {
  refreshTimestamp?: string;
  statusActiveEvents?: StatusActiveEvent[];
  statusBanners?: StatusBanner[];
}

export interface EmergingIssuesGetResult extends Resource {
  properties?: EmergingIssue;
}

export interface EmergingIssueListResult {
  nextLink?: string;
  value?: EmergingIssuesGetResult[];
}

export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

export interface OperationListResult {
  value: Operation[];
}

export interface ErrorResponse {
  code?: string;
  details?: string;
  message?: string;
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

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface ResourceScope {
  resourceUri: string;
}

export interface QueryOptions {
  filter?: string;
  expand?: string;
}

export interface ListBySubscriptionParams extends SubscriptionScope, QueryOptions {}

export interface ListByResourceGroupParams extends ResourceGroupScope, QueryOptions {}

export interface ResourceStatusParams extends ResourceScope, QueryOptions {}

export interface GetEmergingIssueParams {
  issueName: string;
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
    method: "GET",
    path: "/providers/Microsoft.ResourceHealth/emergingIssues",
    operationId: "EmergingIssues_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.ResourceHealth/emergingIssues/{issueName}",
    operationId: "EmergingIssues_Get",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.ResourceHealth/operations",
    operationId: "Operations_List",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/availabilityStatuses",
    operationId: "AvailabilityStatuses_ListBySubscriptionId",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceHealth/availabilityStatuses",
    operationId: "AvailabilityStatuses_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses",
    operationId: "AvailabilityStatuses_List",
  },
  {
    method: "GET",
    path: "/{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses/current",
    operationId: "AvailabilityStatuses_GetByResource",
  },
  {
    method: "GET",
    path: "/{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses",
    operationId: "ChildAvailabilityStatuses_List",
  },
  {
    method: "GET",
    path: "/{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses/current",
    operationId: "ChildAvailabilityStatuses_GetByResource",
  },
  {
    method: "GET",
    path: "/{resourceUri}/providers/Microsoft.ResourceHealth/childResources",
    operationId: "ChildResources_List",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-07-01";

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
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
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

export class ResourceHealthClient {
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

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | number | undefined>
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        if (/[\r\n]/.test(value)) {
          throw new Error("Invalid CRLF sequence in header value");
        }
        headers.set(key, value);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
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
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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

  /** Lists Azure services' emerging issues. */
  async listEmergingIssues(): Promise<EmergingIssueListResult> {
    return this.request<EmergingIssueListResult>(
      "GET",
      "/providers/Microsoft.ResourceHealth/emergingIssues",
      {}
    );
  }

  /** Gets Azure services' emerging issues. */
  async getEmergingIssue(params: GetEmergingIssueParams): Promise<EmergingIssuesGetResult> {
    const issueName = requireValue("issueName", params.issueName);
    return this.request<EmergingIssuesGetResult>(
      "GET",
      buildPath("/providers/Microsoft.ResourceHealth/emergingIssues/{issueName}", { issueName }),
      {}
    );
  }

  /** Lists available operations for the resourcehealth resource provider. */
  async listOperations(): Promise<OperationListResult> {
    return this.request<OperationListResult>("GET", "/providers/Microsoft.ResourceHealth/operations", {});
  }

  /** Lists the current availability status for all the resources in the subscription. */
  async listBySubscriptionId(params: ListBySubscriptionParams): Promise<AvailabilityStatusListResult> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<AvailabilityStatusListResult>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/availabilityStatuses", {
        subscriptionId,
      }),
      { $filter: params.filter, $expand: params.expand }
    );
  }

  /** Lists the current availability status for all the resources in the resource group. */
  async listByResourceGroup(params: ListByResourceGroupParams): Promise<AvailabilityStatusListResult> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<AvailabilityStatusListResult>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceHealth/availabilityStatuses",
        { subscriptionId, resourceGroupName }
      ),
      { $filter: params.filter, $expand: params.expand }
    );
  }

  /** Lists all historical availability transitions and impacting events for a single resource. */
  async listAvailabilityStatuses(params: ResourceStatusParams): Promise<AvailabilityStatusListResult> {
    const resourceUri = requireValue("resourceUri", params.resourceUri);
    return this.request<AvailabilityStatusListResult>(
      "GET",
      buildPath("/{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses", { resourceUri }),
      { $filter: params.filter, $expand: params.expand }
    );
  }

  /** Gets current availability status for a single resource. */
  async getByResource(params: ResourceStatusParams): Promise<AvailabilityStatus> {
    const resourceUri = requireValue("resourceUri", params.resourceUri);
    return this.request<AvailabilityStatus>(
      "GET",
      buildPath("/{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses/current", {
        resourceUri,
      }),
      { $filter: params.filter, $expand: params.expand }
    );
  }

  /** Lists the historical availability statuses for a single child resource. */
  async listChildAvailabilityStatuses(params: ResourceStatusParams): Promise<AvailabilityStatusListResult> {
    const resourceUri = requireValue("resourceUri", params.resourceUri);
    return this.request<AvailabilityStatusListResult>(
      "GET",
      buildPath("/{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses", {
        resourceUri,
      }),
      { $filter: params.filter, $expand: params.expand }
    );
  }

  /** Gets current availability status for a single child resource. */
  async getChildByResource(params: ResourceStatusParams): Promise<AvailabilityStatus> {
    const resourceUri = requireValue("resourceUri", params.resourceUri);
    return this.request<AvailabilityStatus>(
      "GET",
      buildPath("/{resourceUri}/providers/Microsoft.ResourceHealth/childAvailabilityStatuses/current", {
        resourceUri,
      }),
      { $filter: params.filter, $expand: params.expand }
    );
  }

  /** Lists all the children and their current health status for a parent resource. */
  async listChildResources(params: ResourceStatusParams): Promise<AvailabilityStatusListResult> {
    const resourceUri = requireValue("resourceUri", params.resourceUri);
    return this.request<AvailabilityStatusListResult>(
      "GET",
      buildPath("/{resourceUri}/providers/Microsoft.ResourceHealth/childResources", { resourceUri }),
      { $filter: params.filter, $expand: params.expand }
    );
  }
}

export function createClient(options: ClientOptions = {}): ResourceHealthClient {
  return new ResourceHealthClient(options);
}
