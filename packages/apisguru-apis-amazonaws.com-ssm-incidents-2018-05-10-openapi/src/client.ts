/**
 * Zero-dependency TypeScript SDK for the AWS Systems Manager Incident Manager
 * API (2018-05-10).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-ssm-incidents-2018-05-10-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link SsmIncidentsClient}. */
export interface SsmIncidentsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SsmIncidentsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SsmIncidentsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://ssm-incidents.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of an Incident Manager resource. */
export type Arn = string;
/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;
/** Opaque pagination token. */
export type NextToken = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Incident status: open or resolved. */
export type IncidentRecordStatus = "OPEN" | "RESOLVED";

/** Region-to-KMS-key mapping supplied to the replication set. */
export type RegionMapInput = Record<string, { sseKmsKeyId?: string }>;

/** Create replication set request. */
export interface CreateReplicationSetInput extends JsonObject {
  regions: RegionMapInput;
  clientToken?: string;
  tags?: TagMap;
}

/** Create response plan request. */
export interface CreateResponsePlanInput extends JsonObject {
  incidentTemplate: JsonObject;
  name: string;
  actions?: JsonObject[];
  chatChannel?: JsonObject;
  clientToken?: string;
  displayName?: string;
  engagements?: string[];
  integrations?: JsonObject[];
  tags?: TagMap;
}

/** Create timeline event request. */
export interface CreateTimelineEventInput extends JsonObject {
  eventData: string;
  eventTime: Timestamp;
  eventType: string;
  incidentRecordArn: Arn;
  clientToken?: string;
  eventReferences?: JsonObject[];
}

/** Delete incident record request. */
export interface DeleteIncidentRecordInput extends JsonObject {
  arn: Arn;
}

/** Delete resource policy request. */
export interface DeleteResourcePolicyInput extends JsonObject {
  policyId: string;
  resourceArn: Arn;
}

/** Delete response plan request. */
export interface DeleteResponsePlanInput extends JsonObject {
  arn: Arn;
}

/** Delete timeline event request. */
export interface DeleteTimelineEventInput extends JsonObject {
  eventId: string;
  incidentRecordArn: Arn;
}

/** Pagination body accepted by the list operations. */
export interface PaginationInput extends JsonObject {
  maxResults?: number;
  nextToken?: NextToken;
}

/** Query parameters forwarded alongside the list operations. */
export type PaginationQuery = QueryParams & {
  maxResults?: number;
  nextToken?: NextToken;
};

/** List incident records request. */
export interface ListIncidentRecordsInput extends PaginationInput {
  filters?: JsonObject[];
}

/** List related items request. */
export interface ListRelatedItemsInput extends PaginationInput {
  incidentRecordArn: Arn;
}

/** List timeline events request. */
export interface ListTimelineEventsInput extends PaginationInput {
  incidentRecordArn: Arn;
  filters?: JsonObject[];
  sortBy?: "EVENT_TIME";
  sortOrder?: "ASCENDING" | "DESCENDING";
}

/** Tag resource request. */
export interface TagResourceInput extends JsonObject {
  tags: TagMap;
}

/** Put resource policy request. */
export interface PutResourcePolicyInput extends JsonObject {
  policy: string;
  resourceArn: Arn;
}

/** Start incident request. */
export interface StartIncidentInput extends JsonObject {
  responsePlanArn: Arn;
  clientToken?: string;
  impact?: number;
  relatedItems?: JsonObject[];
  title?: string;
  triggerDetails?: JsonObject;
}

/** Update deletion protection request. */
export interface UpdateDeletionProtectionInput extends JsonObject {
  arn: Arn;
  deletionProtected: boolean;
  clientToken?: string;
}

/** Update incident record request. */
export interface UpdateIncidentRecordInput extends JsonObject {
  arn: Arn;
  chatChannel?: JsonObject;
  clientToken?: string;
  impact?: number;
  notificationTargets?: JsonObject[];
  status?: IncidentRecordStatus;
  summary?: string;
  title?: string;
}

/** Update related items request. */
export interface UpdateRelatedItemsInput extends JsonObject {
  incidentRecordArn: Arn;
  relatedItemsUpdate: JsonObject;
  clientToken?: string;
}

/** Update replication set request. */
export interface UpdateReplicationSetInput extends JsonObject {
  actions: JsonObject[];
  arn: Arn;
  clientToken?: string;
}

/** Update response plan request. */
export interface UpdateResponsePlanInput extends JsonObject {
  arn: Arn;
  clientToken?: string;
}

/** Update timeline event request. */
export interface UpdateTimelineEventInput extends JsonObject {
  eventId: string;
  incidentRecordArn: Arn;
  clientToken?: string;
  eventData?: string;
  eventReferences?: JsonObject[];
  eventTime?: Timestamp;
  eventType?: string;
}

/** Start incident response. */
export interface StartIncidentOutput extends JsonObject {
  incidentRecordArn: Arn;
}

/** Put resource policy response. */
export interface PutResourcePolicyOutput extends JsonObject {
  policyId: string;
}

/** Get response plan response. */
export interface GetResponsePlanOutput extends JsonObject {
  arn: Arn;
  name: string;
  incidentTemplate: JsonObject;
}

/** List tags response. */
export interface ListTagsForResourceOutput extends JsonObject {
  tags: TagMap;
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/createReplicationSet", operationId: "CreateReplicationSet" },
  { method: "POST", path: "/createResponsePlan", operationId: "CreateResponsePlan" },
  { method: "POST", path: "/createTimelineEvent", operationId: "CreateTimelineEvent" },
  { method: "POST", path: "/deleteIncidentRecord", operationId: "DeleteIncidentRecord" },
  { method: "POST", path: "/deleteReplicationSet#arn", operationId: "DeleteReplicationSet" },
  { method: "POST", path: "/deleteResourcePolicy", operationId: "DeleteResourcePolicy" },
  { method: "POST", path: "/deleteResponsePlan", operationId: "DeleteResponsePlan" },
  { method: "POST", path: "/deleteTimelineEvent", operationId: "DeleteTimelineEvent" },
  { method: "GET", path: "/getIncidentRecord#arn", operationId: "GetIncidentRecord" },
  { method: "GET", path: "/getReplicationSet#arn", operationId: "GetReplicationSet" },
  { method: "POST", path: "/getResourcePolicies#resourceArn", operationId: "GetResourcePolicies" },
  { method: "GET", path: "/getResponsePlan#arn", operationId: "GetResponsePlan" },
  {
    method: "GET",
    path: "/getTimelineEvent#eventId&incidentRecordArn",
    operationId: "GetTimelineEvent",
  },
  { method: "POST", path: "/listIncidentRecords", operationId: "ListIncidentRecords" },
  { method: "POST", path: "/listRelatedItems", operationId: "ListRelatedItems" },
  { method: "POST", path: "/listReplicationSets", operationId: "ListReplicationSets" },
  { method: "POST", path: "/listResponsePlans", operationId: "ListResponsePlans" },
  { method: "GET", path: "/tags/{resourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{resourceArn}", operationId: "TagResource" },
  { method: "POST", path: "/listTimelineEvents", operationId: "ListTimelineEvents" },
  { method: "POST", path: "/putResourcePolicy", operationId: "PutResourcePolicy" },
  { method: "POST", path: "/startIncident", operationId: "StartIncident" },
  { method: "DELETE", path: "/tags/{resourceArn}#tagKeys", operationId: "UntagResource" },
  { method: "POST", path: "/updateDeletionProtection", operationId: "UpdateDeletionProtection" },
  { method: "POST", path: "/updateIncidentRecord", operationId: "UpdateIncidentRecord" },
  { method: "POST", path: "/updateRelatedItems", operationId: "UpdateRelatedItems" },
  { method: "POST", path: "/updateReplicationSet", operationId: "UpdateReplicationSet" },
  { method: "POST", path: "/updateResponsePlan", operationId: "UpdateResponsePlan" },
  { method: "POST", path: "/updateTimelineEvent", operationId: "UpdateTimelineEvent" },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for AWS Systems Manager Incident Manager.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper over the operations in the OpenAPI document.
 */
export class SsmIncidentsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SsmIncidentsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://ssm-incidents.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = { ...options.query };
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new SsmIncidentsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SsmIncidentsApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Creates the replication set that stores Incident Manager data across Regions. */
  createReplicationSet(
    input: CreateReplicationSetInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "CreateReplicationSet", "/createReplicationSet", {
      body: input,
      ...options,
    });
  }

  /** Creates a response plan that automates the initial response to incidents. */
  createResponsePlan(input: CreateResponsePlanInput, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "CreateResponsePlan", "/createResponsePlan", {
      body: input,
      ...options,
    });
  }

  /** Adds a custom timeline event to an incident record. */
  createTimelineEvent(input: CreateTimelineEventInput, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "CreateTimelineEvent", "/createTimelineEvent", {
      body: input,
      ...options,
    });
  }

  /** Deletes an incident record. */
  deleteIncidentRecord(input: DeleteIncidentRecordInput, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "DeleteIncidentRecord", "/deleteIncidentRecord", {
      body: input,
      ...options,
    });
  }

  /** Deletes every Region of the replication set, destroying all data. */
  deleteReplicationSet(input: { arn: Arn }, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "DeleteReplicationSet", "/deleteReplicationSet#arn", {
      query: { arn: input.arn },
      ...options,
    });
  }

  /** Deletes the resource policy shared through Resource Access Manager. */
  deleteResourcePolicy(input: DeleteResourcePolicyInput, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "DeleteResourcePolicy", "/deleteResourcePolicy", {
      body: input,
      ...options,
    });
  }

  /** Deletes a response plan. */
  deleteResponsePlan(input: DeleteResponsePlanInput, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "DeleteResponsePlan", "/deleteResponsePlan", {
      body: input,
      ...options,
    });
  }

  /** Deletes a timeline event from an incident. */
  deleteTimelineEvent(input: DeleteTimelineEventInput, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "DeleteTimelineEvent", "/deleteTimelineEvent", {
      body: input,
      ...options,
    });
  }

  /** Returns the details of one incident record. */
  getIncidentRecord(input: { arn: Arn }, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "GetIncidentRecord", "/getIncidentRecord#arn", {
      query: { arn: input.arn },
      ...options,
    });
  }

  /** Retrieves the replication set. */
  getReplicationSet(input: { arn: Arn }, options?: RequestOptions): Promise<JsonObject> {
    return this.request("GET", "GetReplicationSet", "/getReplicationSet#arn", {
      query: { arn: input.arn },
      ...options,
    });
  }

  /** Retrieves the resource policies attached to one response plan. */
  getResourcePolicies(
    input: { resourceArn: Arn } & PaginationQuery,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { resourceArn, ...query } = input;
    return this.request("POST", "GetResourcePolicies", "/getResourcePolicies#resourceArn", {
      query: { resourceArn, ...query },
      body: query,
      ...options,
    });
  }

  /** Retrieves the details of one response plan. */
  getResponsePlan(input: { arn: Arn }, options?: RequestOptions): Promise<GetResponsePlanOutput> {
    return this.request("GET", "GetResponsePlan", "/getResponsePlan#arn", {
      query: { arn: input.arn },
      ...options,
    });
  }

  /** Retrieves one timeline event by event ID and incident record ARN. */
  getTimelineEvent(
    input: { eventId: string; incidentRecordArn: Arn },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("GET", "GetTimelineEvent", "/getTimelineEvent#eventId&incidentRecordArn", {
      query: { eventId: input.eventId, incidentRecordArn: input.incidentRecordArn },
      ...options,
    });
  }

  /** Lists the incident records in the account. */
  listIncidentRecords(
    input: ListIncidentRecordsInput = {},
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "ListIncidentRecords", "/listIncidentRecords", {
      query,
      body: input,
      ...options,
    });
  }

  /** Lists the related items of one incident record. */
  listRelatedItems(
    input: ListRelatedItemsInput,
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "ListRelatedItems", "/listRelatedItems", {
      query,
      body: input,
      ...options,
    });
  }

  /** Lists the replication sets configured in the account. */
  listReplicationSets(
    input: PaginationInput = {},
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "ListReplicationSets", "/listReplicationSets", {
      query,
      body: input,
      ...options,
    });
  }

  /** Lists the response plans in the account. */
  listResponsePlans(
    input: PaginationInput = {},
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "ListResponsePlans", "/listResponsePlans", {
      query,
      body: input,
      ...options,
    });
  }

  /** Lists the tags attached to one Incident Manager resource. */
  listTagsForResource(
    input: { resourceArn: string },
    options?: RequestOptions
  ): Promise<ListTagsForResourceOutput> {
    return this.request("GET", "ListTagsForResource", "/tags/{resourceArn}", {
      pathParams: { resourceArn: input.resourceArn },
      ...options,
    });
  }

  /** Adds tags to one Incident Manager resource. */
  tagResource(
    input: TagResourceInput & { resourceArn: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    const { resourceArn, ...body } = input;
    return this.request("POST", "TagResource", "/tags/{resourceArn}", {
      pathParams: { resourceArn },
      body,
      ...options,
    });
  }

  /** Lists the timeline events of one incident record. */
  listTimelineEvents(
    input: ListTimelineEventsInput,
    query: PaginationQuery = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "ListTimelineEvents", "/listTimelineEvents", {
      query,
      body: input,
      ...options,
    });
  }

  /** Adds a resource policy to one response plan. */
  putResourcePolicy(
    input: PutResourcePolicyInput,
    options?: RequestOptions
  ): Promise<PutResourcePolicyOutput> {
    return this.request("POST", "PutResourcePolicy", "/putResourcePolicy", {
      body: input,
      ...options,
    });
  }

  /** Starts an incident from a response plan, alarm, event or manual call. */
  startIncident(input: StartIncidentInput, options?: RequestOptions): Promise<StartIncidentOutput> {
    return this.request("POST", "StartIncident", "/startIncident", { body: input, ...options });
  }

  /** Removes tags from one Incident Manager resource. */
  untagResource(
    input: { resourceArn: string; tagKeys: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("DELETE", "UntagResource", "/tags/{resourceArn}#tagKeys", {
      pathParams: { resourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys },
      ...options,
    });
  }

  /** Turns deletion protection on or off for the replication set. */
  updateDeletionProtection(
    input: UpdateDeletionProtectionInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "UpdateDeletionProtection", "/updateDeletionProtection", {
      body: input,
      ...options,
    });
  }

  /** Updates the details of one incident record. */
  updateIncidentRecord(
    input: UpdateIncidentRecordInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "UpdateIncidentRecord", "/updateIncidentRecord", {
      body: input,
      ...options,
    });
  }

  /** Adds or removes related items from one incident record. */
  updateRelatedItems(input: UpdateRelatedItemsInput, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "UpdateRelatedItems", "/updateRelatedItems", {
      body: input,
      ...options,
    });
  }

  /** Adds or deletes Regions from the replication set. */
  updateReplicationSet(
    input: UpdateReplicationSetInput,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request("POST", "UpdateReplicationSet", "/updateReplicationSet", {
      body: input,
      ...options,
    });
  }

  /** Updates one response plan. */
  updateResponsePlan(input: UpdateResponsePlanInput, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "UpdateResponsePlan", "/updateResponsePlan", {
      body: input,
      ...options,
    });
  }

  /** Updates one timeline event. */
  updateTimelineEvent(input: UpdateTimelineEventInput, options?: RequestOptions): Promise<JsonObject> {
    return this.request("POST", "UpdateTimelineEvent", "/updateTimelineEvent", {
      body: input,
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SsmIncidentsClientConfig = {}): SsmIncidentsClient {
  return new SsmIncidentsClient(config);
}
