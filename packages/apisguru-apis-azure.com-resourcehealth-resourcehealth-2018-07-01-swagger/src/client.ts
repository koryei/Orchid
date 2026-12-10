/**
 * Zero-dependency TypeScript SDK for the Microsoft Resource Health REST API (2018-07-01).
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

export interface ErrorResponse {
  code?: string;
  details?: string;
  message?: string;
}

export interface RecommendedAction {
  action?: string;
  actionUrl?: string;
  actionUrlText?: string;
}

export interface RecentlyResolved {
  resolvedTime?: string;
  unavailabilitySummary?: string;
  unavailableOccurredTime?: string;
}

export interface ServiceImpactingEventStatus {
  value?: string;
}

export interface ServiceImpactingEventIncidentProperties {
  incidentType?: string;
  region?: string;
  service?: string;
  title?: string;
}

export interface ServiceImpactingEvent {
  correlationId?: string;
  eventStartTime?: string;
  eventStatusLastModifiedTime?: string;
  incidentProperties?: ServiceImpactingEventIncidentProperties;
  status?: ServiceImpactingEventStatus;
}

export type AvailabilityState = "Available" | "Unavailable" | "Degraded" | "Unknown";

export type ReasonChronicity = "Transient" | "Persistent";

export interface AvailabilityStatusProperties {
  availabilityState?: AvailabilityState;
  detailedStatus?: string;
  healthEventCategory?: string;
  healthEventCause?: string;
  healthEventId?: string;
  healthEventType?: string;
  occurredTime?: string;
  reasonChronicity?: ReasonChronicity;
  reasonType?: string;
  recentlyResolved?: RecentlyResolved;
  recommendedActions?: RecommendedAction[];
  reportedTime?: string;
  resolutionETA?: string;
  rootCauseAttributionTime?: string;
  serviceImpactingEvents?: ServiceImpactingEvent[];
  summary?: string;
}

export interface AvailabilityStatus {
  id?: string;
  location?: string;
  name?: string;
  properties?: AvailabilityStatusProperties;
  type?: string;
}

export interface AvailabilityStatusListResult {
  nextLink?: string;
  value: AvailabilityStatus[];
}

export interface ImpactedRegion {
  id?: string;
  name?: string;
}

export type SeverityValues = "Information" | "Warning" | "Error";

export type StageValues = "Active" | "Resolve" | "Archived";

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

export interface Faq {
  answer?: string;
  localeCode?: string;
  question?: string;
}

export interface Update {
  summary?: string;
  updateDateTime?: string;
}

export interface ImpactedServiceRegion {
  impactedRegion?: string;
  impactedSubscriptions?: string[];
  lastUpdateTime?: string;
  status?: "Active" | "Resolved";
  updates?: Update[];
}

export interface Impact {
  impactedRegions?: ImpactedServiceRegion[];
  impactedService?: string;
}

export interface DisplayText {
  localizedValue?: string;
  value?: string;
}

export interface EventLink {
  bladeName?: string;
  displayText?: DisplayText;
  extensionName?: string;
  parameters?: Record<string, unknown>;
  type?: "Button" | "Hyperlink";
}

export interface RecommendedActionGroup {
  actionText?: string;
  groupId?: number;
}

export interface EventRecommendedActions {
  actions?: RecommendedActionGroup[];
  localeCode?: string;
  message?: string;
}

export interface EventArticle {
  articleContent?: string;
}

export interface EventProperties {
  article?: EventArticle;
  enableChatWithUs?: boolean;
  enableMicrosoftSupport?: boolean;
  eventLevel?: "Critical" | "Warning" | "Informational";
  eventSource?: "ResourceHealth" | "ServiceHealth";
  eventType?: "ServiceIssue" | "PlannedMaintenance" | "HealthAdvisory" | "RCA";
  faqs?: Faq[];
  header?: string;
  hirStage?: string;
  impact?: Impact[];
  impactMitigationTime?: string;
  impactStartTime?: string;
  isHIR?: boolean;
  lastUpdateTime?: string;
  level?: "Critical" | "Warning";
  links?: EventLink[];
  priority?: number;
  recommendedActions?: EventRecommendedActions;
  status?: "Active" | "Resolved";
  summary?: string;
  title?: string;
}

export interface Event extends Resource {
  properties?: EventProperties;
}

export interface Events {
  nextLink?: string;
  value: Event[];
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

export interface ResourceUriScope {
  resourceUri: string;
}

export interface ListParams extends ResourceUriScope {
  filter?: string;
  expand?: string;
}

export interface ListEventsParams extends ResourceUriScope {
  filter?: string;
  view?: string;
}

export interface ListBySubscriptionParams extends SubscriptionScope {
  filter?: string;
  expand?: string;
}

export interface ListEventsBySubscriptionParams extends SubscriptionScope {
  filter?: string;
  view?: string;
}

export interface ListByResourceGroupParams extends ResourceGroupScope {
  filter?: string;
  expand?: string;
}

export interface GetEmergingIssueParams {
  issueName: "default";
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/events",
    operationId: "Events_ListBySubscriptionId",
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
    path: "/{resourceUri}/providers/Microsoft.ResourceHealth/events",
    operationId: "Events_ListBySingleResource",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-07-01";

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
  async listEmergingIssues(): Promise<EmergingIssueListResult | undefined> {
    return this.request<EmergingIssueListResult | undefined>(
      "GET",
      "/providers/Microsoft.ResourceHealth/emergingIssues",
      {}
    );
  }

  /** Gets Azure services' emerging issues. */
  async getEmergingIssue(params: GetEmergingIssueParams): Promise<EmergingIssuesGetResult | undefined> {
    const issueName = requireValue("issueName", params.issueName);
    return this.request<EmergingIssuesGetResult | undefined>(
      "GET",
      buildPath("/providers/Microsoft.ResourceHealth/emergingIssues/{issueName}", { issueName }),
      {}
    );
  }

  /** Lists available operations for the resourcehealth resource provider. */
  async listOperations(): Promise<OperationListResult | undefined> {
    return this.request<OperationListResult | undefined>(
      "GET",
      "/providers/Microsoft.ResourceHealth/operations",
      {}
    );
  }

  /** Lists the current availability status for all the resources in the subscription. */
  async listAvailabilityStatusesBySubscription(
    params: ListBySubscriptionParams
  ): Promise<AvailabilityStatusListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<AvailabilityStatusListResult | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/availabilityStatuses", {
        subscriptionId,
      }),
      { $filter: params.filter, $expand: params.expand }
    );
  }

  /** Lists current service health events in the subscription. */
  async listEventsBySubscription(
    params: ListEventsBySubscriptionParams
  ): Promise<Events | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    return this.request<Events | undefined>(
      "GET",
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/events", {
        subscriptionId,
      }),
      { $filter: params.filter, view: params.view }
    );
  }

  /** Lists the current availability status for all the resources in the resource group. */
  async listAvailabilityStatusesByResourceGroup(
    params: ListByResourceGroupParams
  ): Promise<AvailabilityStatusListResult | undefined> {
    const subscriptionId = requireValue("subscriptionId", params.subscriptionId);
    const resourceGroupName = requireValue("resourceGroupName", params.resourceGroupName);
    return this.request<AvailabilityStatusListResult | undefined>(
      "GET",
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceHealth/availabilityStatuses",
        { subscriptionId, resourceGroupName }
      ),
      { $filter: params.filter, $expand: params.expand }
    );
  }

  /** Lists all historical availability transitions and impacting events for a single resource. */
  async listAvailabilityStatuses(params: ListParams): Promise<AvailabilityStatusListResult | undefined> {
    const resourceUri = requireValue("resourceUri", params.resourceUri);
    return this.request<AvailabilityStatusListResult | undefined>(
      "GET",
      buildPath("/{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses", { resourceUri }),
      { $filter: params.filter, $expand: params.expand }
    );
  }

  /** Gets current availability status for a single resource. */
  async getAvailabilityStatus(params: ListParams): Promise<AvailabilityStatus | undefined> {
    const resourceUri = requireValue("resourceUri", params.resourceUri);
    return this.request<AvailabilityStatus | undefined>(
      "GET",
      buildPath("/{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses/current", {
        resourceUri,
      }),
      { $filter: params.filter, $expand: params.expand }
    );
  }

  /** Lists current service health events for a given resource. */
  async listEventsBySingleResource(params: ListEventsParams): Promise<Events | undefined> {
    const resourceUri = requireValue("resourceUri", params.resourceUri);
    return this.request<Events | undefined>(
      "GET",
      buildPath("/{resourceUri}/providers/Microsoft.ResourceHealth/events", { resourceUri }),
      { $filter: params.filter, view: params.view }
    );
  }
}

export function createClient(options: ClientOptions = {}): ResourceHealthClient {
  return new ResourceHealthClient(options);
}
