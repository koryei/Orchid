/**
 * Zero-dependency TypeScript SDK for the Microsoft Resource Health API
 * (`apisguru-apis-azure.com-resourcehealth-resourcehealth-2018-07-01-preview-swagger`).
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
    method: "GET",
    path: "/providers/Microsoft.ResourceHealth/emergingIssues",
    operationId: "EmergingIssues_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.ResourceHealth/emergingIssues/{issueName}",
    operationId: "EmergingIssues_Get",
  },
  { method: "GET", path: "/providers/Microsoft.ResourceHealth/metadata", operationId: "Metadata_List" },
  { method: "GET", path: "/providers/Microsoft.ResourceHealth/metadata/{name}", operationId: "Metadata_Get" },
  { method: "GET", path: "/providers/Microsoft.ResourceHealth/operations", operationId: "Operations_List" },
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/impactedResources",
    operationId: "ImpactedResources_ListBySubscriptionId",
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

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** Key/value pair describing one impacted region. */
export interface ImpactedRegion {
  id?: string;
  name?: string;
}

/** Object of the emerging issue impact on services and regions. */
export interface EmergingIssueImpact {
  id?: string;
  name?: string;
  regions?: ImpactedRegion[];
}

/** Active event type of an emerging issue. */
export interface StatusActiveEvent {
  cloud?: string;
  description?: string;
  impacts?: EmergingIssueImpact[];
  lastModifiedTime?: string;
  published?: boolean;
  severity?: string;
  stage?: string;
  startTime?: string;
  title?: string;
  trackingId?: string;
}

/** Banner type of an emerging issue. */
export interface StatusBanner {
  cloud?: string;
  lastModifiedTime?: string;
  message?: string;
  title?: string;
}

/** On-going emerging issue from the Azure status page. */
export interface EmergingIssue {
  refreshTimestamp?: string;
  statusActiveEvents?: StatusActiveEvent[];
  statusBanners?: StatusBanner[];
}

/** The Get EmergingIssues operation response. */
export interface EmergingIssuesGetResult extends ArmResource {
  properties?: EmergingIssue;
}

/** The list of emerging issues. */
export interface EmergingIssueListResult {
  value?: EmergingIssuesGetResult[];
  nextLink?: string;
}

/** The metadata supported value detail. */
export interface MetadataSupportedValueDetail {
  displayName?: string;
  id?: string;
}

/** The metadata entity properties. */
export interface MetadataEntityProperties {
  applicableScenarios?: string[];
  dependsOn?: string[];
  displayName?: string;
  supportedValues?: MetadataSupportedValueDetail[];
}

/** The metadata entity contract. */
export interface MetadataEntity extends ArmResource {
  properties?: MetadataEntityProperties;
}

/** The list of metadata entities. */
export interface MetadataEntityListResult {
  value?: MetadataEntity[];
  nextLink?: string;
}

/** Properties of an availability status. */
export interface AvailabilityStatusProperties {
  availabilityState?: string;
  detailedStatus?: string;
  healthEventCategory?: string;
  healthEventCause?: string;
  healthEventId?: string;
  healthEventType?: string;
  occuredTime?: string;
  reasonChronicity?: string;
  reasonType?: string;
  recentlyResolved?: {
    resolvedTime?: string;
    unavailabilitySummary?: string;
    unavailableOccurredTime?: string;
  };
  recommendedActions?: RecommendedAction[];
  reportedTime?: string;
  resolutionETA?: string;
  rootCauseAttributionTime?: string;
  serviceImpactingEvents?: ServiceImpactingEvent[];
  summary?: string;
}

/** An action the user can take for the current availability state. */
export interface RecommendedAction {
  action?: string;
  actionUrl?: string;
  actionUrlText?: string;
}

/** Status of a service impacting event. */
export interface ServiceImpactingEventStatus {
  value?: string;
}

/** Properties of a service impacting event. */
export interface ServiceImpactingEventIncidentProperties {
  incidentType?: string;
  region?: string;
  service?: string;
  title?: string;
}

/** A service impacting event affecting the health of a resource. */
export interface ServiceImpactingEvent {
  correlationId?: string;
  eventStartTime?: string;
  eventStatusLastModifiedTime?: string;
  incidentProperties?: ServiceImpactingEventIncidentProperties;
  status?: ServiceImpactingEventStatus;
}

/** Availability status of a resource. */
export interface AvailabilityStatus {
  id?: string;
  location?: string;
  name?: string;
  properties?: AvailabilityStatusProperties;
  type?: string;
}

/** The List availabilityStatus operation response. */
export interface AvailabilityStatusListResult {
  value: AvailabilityStatus[];
  nextLink?: string;
}

/** Article of a service health event. */
export interface EventArticle {
  articleContent?: string;
}

/** Frequently asked question of a service health event. */
export interface Faq {
  answer?: string;
  localeCode?: string;
  question?: string;
}

/** Azure service impacted by a service health event. */
export interface Impact {
  impactedRegions?: ImpactedServiceRegion[];
  impactedService?: string;
}

/** Update for a service health event. */
export interface EventUpdate {
  summary?: string;
  updateDateTime?: string;
}

/** Azure region impacted by a service health event. */
export interface ImpactedServiceRegion {
  impactedRegion?: string;
  impactedSubscriptions?: string[];
  lastUpdateTime?: string;
  status?: string;
  updates?: EventUpdate[];
}

/** Display text of a link. */
export interface LinkDisplayText {
  localizedValue?: string;
  value?: string;
}

/** Useful link of a service health event. */
export interface Link {
  bladeName?: string;
  displayText?: LinkDisplayText;
  extensionName?: string;
  parameters?: Record<string, unknown>;
  type?: string;
}

/** Recommended action entry of a service health event. */
export interface RecommendedActionGroup {
  actionText?: string;
  groupId?: number;
}

/** Recommended actions of a service health event. */
export interface EventRecommendedActions {
  actions?: RecommendedActionGroup[];
  localeCode?: string;
  message?: string;
}

/** Properties of a service health event. */
export interface EventProperties {
  article?: EventArticle;
  enableChatWithUs?: boolean;
  enableMicrosoftSupport?: boolean;
  eventLevel?: string;
  eventSource?: string;
  eventType?: string;
  faqs?: Faq[];
  header?: string;
  hirStage?: string;
  impact?: Impact[];
  impactMitigationTime?: string;
  impactStartTime?: string;
  isHIR?: boolean;
  lastUpdateTime?: string;
  level?: string;
  links?: Link[];
  priority?: number;
  recommendedActions?: EventRecommendedActions;
  status?: string;
  summary?: string;
  title?: string;
}

/** Service health event. */
export interface Event extends ArmResource {
  properties?: EventProperties;
}

/** The List events operation response. */
export interface EventsResult {
  value: Event[];
  nextLink?: string;
}

/** Properties of an impacted resource status. */
export interface ImpactedResourceProperties {
  availabilityState?: string;
  occuredTime?: string;
  reasonType?: string;
  summary?: string;
  title?: string;
}

/** Impacted resource with health status. */
export interface ImpactedResourceStatus extends ArmResource {
  properties?: ImpactedResourceProperties;
}

/** The List impactedResourceStatus operation response. */
export interface ImpactedResourceListResult {
  value: ImpactedResourceStatus[];
  nextLink?: string;
}

/** Display properties of an operation. */
export interface OperationDisplay {
  description?: string;
  operation?: string;
  provider?: string;
  resource?: string;
}

/** Operation available in the resourcehealth resource provider. */
export interface Operation {
  display?: OperationDisplay;
  name?: string;
}

/** Lists the operations response. */
export interface OperationListResult {
  value: Operation[];
}

/** The error details payload. */
export interface ErrorResponse {
  code?: string;
  details?: string;
  message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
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
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Optional OData query parameters shared by the list operations. */
export interface ListQuery {
  filter?: string;
  expand?: string;
}

/** Options accepted by the subscription-scoped lists. */
export interface SubscriptionListParams extends ListQuery {
  subscriptionId?: string;
}

/** Options accepted by the resource-group scoped list. */
export interface ResourceGroupListParams extends ListQuery {
  subscriptionId?: string;
  resourceGroupName: string;
}

/** Options accepted by the resource-scoped availability status list. */
export interface ResourceAvailabilityListParams extends ListQuery {
  resourceUri: string;
}

/** Options accepted by the single-resource event list. */
export interface ResourceEventsListParams {
  resourceUri: string;
  filter?: string;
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

function encodeResourceUri(value: string): string {
  return value
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeSegment(segment))
    .join("/");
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
 * Typed client for the Microsoft Resource Health API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const statuses = await client.listAvailabilityStatusesBySubscription({ expand: "recommendedactions" });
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

  /** `GET /providers/Microsoft.ResourceHealth/emergingIssues` — list emerging issues. */
  async listEmergingIssues(options: RequestOptions = {}): Promise<EmergingIssueListResult> {
    return this.request<EmergingIssueListResult>(
      "GET",
      "/providers/Microsoft.ResourceHealth/emergingIssues",
      {},
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.ResourceHealth/emergingIssues/{issueName}` — get one emerging issue. */
  async getEmergingIssue(issueName: string, options: RequestOptions = {}): Promise<EmergingIssuesGetResult> {
    return this.request<EmergingIssuesGetResult>(
      "GET",
      `/providers/Microsoft.ResourceHealth/emergingIssues/${encodeSegment(issueName)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.ResourceHealth/metadata` — list metadata entities. */
  async listMetadata(options: RequestOptions = {}): Promise<MetadataEntityListResult> {
    return this.request<MetadataEntityListResult>(
      "GET",
      "/providers/Microsoft.ResourceHealth/metadata",
      {},
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.ResourceHealth/metadata/{name}` — get one metadata entity. */
  async getMetadata(name: string, options: RequestOptions = {}): Promise<MetadataEntity> {
    return this.request<MetadataEntity>(
      "GET",
      `/providers/Microsoft.ResourceHealth/metadata/${encodeSegment(name)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.ResourceHealth/operations` — list provider operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.ResourceHealth/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/availabilityStatuses`. */
  async listAvailabilityStatusesBySubscription(
    params: SubscriptionListParams = {},
    options: RequestOptions = {}
  ): Promise<AvailabilityStatusListResult> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<AvailabilityStatusListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.ResourceHealth/availabilityStatuses`,
      { $filter: params.filter, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/events`. */
  async listEventsBySubscription(
    params: SubscriptionListParams = {},
    options: RequestOptions = {}
  ): Promise<EventsResult> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<EventsResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.ResourceHealth/events`,
      { $filter: params.filter },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ResourceHealth/impactedResources`. */
  async listImpactedResourcesBySubscription(
    params: SubscriptionListParams = {},
    options: RequestOptions = {}
  ): Promise<ImpactedResourceListResult> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<ImpactedResourceListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/providers/Microsoft.ResourceHealth/impactedResources`,
      { $filter: params.filter },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ResourceHealth/availabilityStatuses`. */
  async listAvailabilityStatusesByResourceGroup(
    params: ResourceGroupListParams,
    options: RequestOptions = {}
  ): Promise<AvailabilityStatusListResult> {
    const sub = this.subscriptionOf(params.subscriptionId);
    return this.request<AvailabilityStatusListResult>(
      "GET",
      `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
        params.resourceGroupName
      )}/providers/Microsoft.ResourceHealth/availabilityStatuses`,
      { $filter: params.filter, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `GET /{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses` — health history. */
  async listAvailabilityStatuses(
    params: ResourceAvailabilityListParams,
    options: RequestOptions = {}
  ): Promise<AvailabilityStatusListResult> {
    return this.request<AvailabilityStatusListResult>(
      "GET",
      `/${encodeResourceUri(params.resourceUri)}/providers/Microsoft.ResourceHealth/availabilityStatuses`,
      { $filter: params.filter, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `GET /{resourceUri}/providers/Microsoft.ResourceHealth/availabilityStatuses/current`. */
  async getAvailabilityStatus(
    resourceUri: string,
    params: ListQuery = {},
    options: RequestOptions = {}
  ): Promise<AvailabilityStatus> {
    return this.request<AvailabilityStatus>(
      "GET",
      `/${encodeResourceUri(resourceUri)}/providers/Microsoft.ResourceHealth/availabilityStatuses/current`,
      { $filter: params.filter, $expand: params.expand },
      undefined,
      options
    );
  }

  /** `GET /{resourceUri}/providers/Microsoft.ResourceHealth/events` — events of one resource. */
  async listEventsByResource(params: ResourceEventsListParams, options: RequestOptions = {}): Promise<EventsResult> {
    return this.request<EventsResult>(
      "GET",
      `/${encodeResourceUri(params.resourceUri)}/providers/Microsoft.ResourceHealth/events`,
      { $filter: params.filter },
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
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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
