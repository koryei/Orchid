/**
 * Zero-dependency TypeScript SDK for the Azure Scheduler management plane
 * (`apisguru-apis-azure.com-scheduler-2016-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Path prefixes shared by the job collection and job operations. */
const COLLECTIONS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections";
const JOBS = `${COLLECTIONS}/{jobCollectionName}/jobs`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Scheduler/jobCollections",
    operationId: "JobCollections_ListBySubscription",
  },
  {
    method: "GET",
    path: COLLECTIONS,
    operationId: "JobCollections_ListByResourceGroup",
  },
  { method: "DELETE", path: `${COLLECTIONS}/{jobCollectionName}`, operationId: "JobCollections_Delete" },
  { method: "GET", path: `${COLLECTIONS}/{jobCollectionName}`, operationId: "JobCollections_Get" },
  { method: "PATCH", path: `${COLLECTIONS}/{jobCollectionName}`, operationId: "JobCollections_Patch" },
  { method: "PUT", path: `${COLLECTIONS}/{jobCollectionName}`, operationId: "JobCollections_CreateOrUpdate" },
  { method: "POST", path: `${COLLECTIONS}/{jobCollectionName}/disable`, operationId: "JobCollections_Disable" },
  { method: "POST", path: `${COLLECTIONS}/{jobCollectionName}/enable`, operationId: "JobCollections_Enable" },
  { method: "GET", path: JOBS, operationId: "Jobs_List" },
  { method: "DELETE", path: `${JOBS}/{jobName}`, operationId: "Jobs_Delete" },
  { method: "GET", path: `${JOBS}/{jobName}`, operationId: "Jobs_Get" },
  { method: "PATCH", path: `${JOBS}/{jobName}`, operationId: "Jobs_Patch" },
  { method: "PUT", path: `${JOBS}/{jobName}`, operationId: "Jobs_CreateOrUpdate" },
  { method: "GET", path: `${JOBS}/{jobName}/history`, operationId: "Jobs_ListJobHistory" },
  { method: "POST", path: `${JOBS}/{jobName}/run`, operationId: "Jobs_Run" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Enumerated HTTP authentication kinds. */
export type HttpAuthenticationType = "NotSpecified" | "ClientCertificate" | "ActiveDirectoryOAuth" | "Basic";

/** Enumerated job action kinds. */
export type JobActionType = "Http" | "Https" | "StorageQueue" | "ServiceBusQueue" | "ServiceBusTopic";

/** Enumerated recurrence frequencies. */
export type RecurrenceFrequency = "Minute" | "Hour" | "Day" | "Week" | "Month";

/** Enumerated job states. */
export type JobState = "Enabled" | "Disabled" | "Faulted" | "Completed";

/** Enumerated job collection states. */
export type JobCollectionState = "Enabled" | "Disabled" | "Suspended" | "Deleted";

/** Enumerated SKU definitions. */
export type SkuDefinition = "Standard" | "Free" | "Premium";

/** Enumerated job execution statuses. */
export type JobExecutionStatus = "Completed" | "Failed" | "Postponed";

/** Authentication descriptor for an HTTP action. */
export interface HttpAuthentication {
  type?: HttpAuthenticationType;
}

/** Basic authentication credentials. */
export interface BasicAuthentication extends HttpAuthentication {
  username?: string;
  password?: string;
}

/** Client certificate authentication credentials. */
export interface ClientCertAuthentication extends HttpAuthentication {
  certificateExpirationDate?: string;
  certificateSubjectName?: string;
  certificateThumbprint?: string;
  password?: string;
  pfx?: string;
}

/** Active Directory OAuth credentials. */
export interface OAuthAuthentication extends HttpAuthentication {
  audience?: string;
  clientId?: string;
  secret?: string;
  tenant?: string;
}

/** The HTTP request performed by a job action. */
export interface HttpRequest {
  authentication?: HttpAuthentication;
  body?: string;
  headers?: Record<string, string>;
  method?: string;
  uri?: string;
}

/** Retry behaviour of a job action. */
export interface RetryPolicy {
  retryCount?: number;
  retryInterval?: string;
  retryType?: "None" | "Fixed";
}

/** A storage queue message target. */
export interface StorageQueueMessage {
  message?: string;
  queueName?: string;
  sasToken?: string;
  storageAccount?: string;
}

/** Service bus authentication descriptor. */
export interface ServiceBusAuthentication {
  sasKey?: string;
  sasKeyName?: string;
  type?: "NotSpecified" | "SharedAccessKey";
}

/** Brokered message properties of a service bus message. */
export interface ServiceBusBrokeredMessageProperties {
  contentType?: string;
  correlationId?: string;
  forcePersistence?: boolean;
  label?: string;
  messageId?: string;
  partitionKey?: string;
  replyTo?: string;
  replyToSessionId?: string;
  scheduledEnqueueTimeUtc?: string;
  sessionId?: string;
  timeToLive?: string;
  to?: string;
  viaPartitionKey?: string;
}

/** A service bus message target. */
export interface ServiceBusMessage {
  authentication?: ServiceBusAuthentication;
  brokeredMessageProperties?: ServiceBusBrokeredMessageProperties;
  customMessageProperties?: Record<string, string>;
  message?: string;
  namespace?: string;
  transportType?: "NotSpecified" | "NetMessaging" | "AMQP";
}

/** A service bus queue message target. */
export interface ServiceBusQueueMessage extends ServiceBusMessage {
  queueName?: string;
}

/** A service bus topic message target. */
export interface ServiceBusTopicMessage extends ServiceBusMessage {
  topicPath?: string;
}

/** The error action of a job. */
export interface JobErrorAction {
  queueMessage?: StorageQueueMessage;
  request?: HttpRequest;
  retryPolicy?: RetryPolicy;
  serviceBusQueueMessage?: ServiceBusQueueMessage;
  serviceBusTopicMessage?: ServiceBusTopicMessage;
  type?: JobActionType;
}

/** The action performed by a job occurrence. */
export interface JobAction {
  errorAction?: JobErrorAction;
  queueMessage?: StorageQueueMessage;
  request?: HttpRequest;
  retryPolicy?: RetryPolicy;
  serviceBusQueueMessage?: ServiceBusQueueMessage;
  serviceBusTopicMessage?: ServiceBusTopicMessage;
  type?: JobActionType;
}

/** Maximum recurrence of a job collection quota. */
export interface JobMaxRecurrence {
  frequency?: RecurrenceFrequency;
  interval?: number;
}

/** Monthly occurrence descriptor. */
export interface JobRecurrenceScheduleMonthlyOccurrence {
  Occurrence?: number;
  day?: "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";
}

/** Schedule of a recurring job. */
export interface JobRecurrenceSchedule {
  hours?: number[];
  minutes?: number[];
  monthDays?: number[];
  monthlyOccurrences?: JobRecurrenceScheduleMonthlyOccurrence[];
  weekDays?: ("Sunday" | "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday")[];
}

/** Recurrence of a job. */
export interface JobRecurrence {
  count?: number;
  endTime?: string;
  frequency?: RecurrenceFrequency;
  interval?: number;
  schedule?: JobRecurrenceSchedule;
}

/** Runtime status of a job. */
export interface JobStatus {
  executionCount?: number;
  failureCount?: number;
  faultedCount?: number;
  lastExecutionTime?: string;
  nextExecutionTime?: string;
}

/** Properties of a job definition. */
export interface JobProperties {
  action?: JobAction;
  recurrence?: JobRecurrence;
  startTime?: string;
  state?: JobState;
  status?: JobStatus;
}

/** A job resource. */
export interface JobDefinition {
  id?: string;
  name?: string;
  properties?: JobProperties;
  type?: string;
}

/** A page of jobs. */
export interface JobListResult {
  nextLink?: string;
  value?: JobDefinition[];
}

/** Properties of a job history entry. */
export interface JobHistoryDefinitionProperties {
  actionName?: "MainAction" | "ErrorAction";
  endTime?: string;
  expectedExecutionTime?: string;
  message?: string;
  repeatCount?: number;
  retryCount?: number;
  startTime?: string;
  status?: JobExecutionStatus;
}

/** A job history resource. */
export interface JobHistoryDefinition {
  id?: string;
  name?: string;
  properties?: JobHistoryDefinitionProperties;
  type?: string;
}

/** A page of job history entries. */
export interface JobHistoryListResult {
  nextLink?: string;
  value?: JobHistoryDefinition[];
}

/** Quota of a job collection. */
export interface JobCollectionQuota {
  maxJobCount?: number;
  maxJobOccurrence?: number;
  maxRecurrence?: JobMaxRecurrence;
}

/** SKU of a job collection. */
export interface Sku {
  name?: SkuDefinition;
}

/** Properties of a job collection. */
export interface JobCollectionProperties {
  quota?: JobCollectionQuota;
  sku?: Sku;
  state?: JobCollectionState;
}

/** A job collection resource. */
export interface JobCollectionDefinition {
  id?: string;
  location?: string;
  name?: string;
  properties?: JobCollectionProperties;
  tags?: Record<string, string>;
  type?: string;
}

/** A page of job collections. */
export interface JobCollectionListResult {
  nextLink?: string;
  value?: JobCollectionDefinition[];
}

/** Constructor options for {@link SchedulerClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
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

/** Parameters shared by every operation. */
export interface CommonParams {
  /** Overrides the client `api-version`. */
  apiVersion?: string;
  /** Aborts the in-flight request. */
  signal?: AbortSignal;
}

/** Parameters of the subscription-scoped listing. */
export interface SubscriptionParams extends CommonParams {
  /** The subscription id. */
  subscriptionId: string;
}

/** Parameters of the resource-group-scoped collection listing. */
export interface ResourceGroupParams extends SubscriptionParams {
  /** The resource group name. */
  resourceGroupName: string;
}

/** Parameters targeting a single job collection. */
export interface JobCollectionParams extends ResourceGroupParams {
  /** The job collection name. */
  jobCollectionName: string;
}

/** Parameters targeting a single job. */
export interface JobParams extends JobCollectionParams {
  /** The job name. */
  jobName: string;
}

/** Parameters of the job listing operations. */
export interface JobsListParams extends JobCollectionParams {
  /** The number of jobs to request, in the range [1..100]. */
  top?: number;
  /** The (0-based) index of the job list from which to begin requesting entries. */
  skip?: number;
  /** The filter to apply on the job state. */
  filter?: string;
}

/** Parameters of the job history listing operation. */
export interface JobHistoryParams extends JobParams {
  /** The number of job history entries to request, in the range [1..100]. */
  top?: number;
  /** The (0-based) index of the job history list from which to begin requesting entries. */
  skip?: number;
  /** The filter to apply on the job state. */
  filter?: string;
}

/** Parameters carrying a request body. */
export interface BodyParams<T> extends JobCollectionParams {
  /** The request payload. */
  body: T;
}

/** Parameters carrying a job request body. */
export interface JobBodyParams<T> extends JobParams {
  /** The request payload. */
  body: T;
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
const DEFAULT_API_VERSION = "2016-01-01";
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

function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, text);
  }
}

/**
 * Typed client for the Azure Scheduler management plane.
 *
 * @example
 * const client = new SchedulerClient({ accessToken: token });
 * const collections = await client.jobCollectionsListBySubscription({ subscriptionId: "sub" });
 */
export class SchedulerClient {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Scheduler/jobCollections`. */
  async jobCollectionsListBySubscription(params: SubscriptionParams): Promise<JobCollectionListResult> {
    return this.json<JobCollectionListResult>(
      "GET",
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/providers/Microsoft.Scheduler/jobCollections`,
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections`. */
  async jobCollectionsListByResourceGroup(params: ResourceGroupParams): Promise<JobCollectionListResult> {
    return this.json<JobCollectionListResult>(
      "GET",
      this.collectionPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../jobCollections/{jobCollectionName}`. */
  async jobCollectionsGet(params: JobCollectionParams): Promise<JobCollectionDefinition> {
    return this.json<JobCollectionDefinition>(
      "GET",
      this.collectionPath(params, true),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PUT .../jobCollections/{jobCollectionName}`. */
  async jobCollectionsCreateOrUpdate(
    params: BodyParams<JobCollectionDefinition>
  ): Promise<JobCollectionDefinition> {
    return this.json<JobCollectionDefinition>(
      "PUT",
      this.collectionPath(params, true),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `PATCH .../jobCollections/{jobCollectionName}`. */
  async jobCollectionsPatch(params: BodyParams<JobCollectionDefinition>): Promise<JobCollectionDefinition> {
    return this.json<JobCollectionDefinition>(
      "PATCH",
      this.collectionPath(params, true),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `DELETE .../jobCollections/{jobCollectionName}`. */
  async jobCollectionsDelete(params: JobCollectionParams): Promise<void> {
    await this.send("DELETE", this.collectionPath(params, true), this.query(params), undefined, params.signal);
  }

  /** `POST .../jobCollections/{jobCollectionName}/disable`. */
  async jobCollectionsDisable(params: JobCollectionParams): Promise<void> {
    await this.send(
      "POST",
      `${this.collectionPath(params, true)}/disable`,
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `POST .../jobCollections/{jobCollectionName}/enable`. */
  async jobCollectionsEnable(params: JobCollectionParams): Promise<void> {
    await this.send(
      "POST",
      `${this.collectionPath(params, true)}/enable`,
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `GET .../jobCollections/{jobCollectionName}/jobs`. */
  async jobsList(params: JobsListParams): Promise<JobListResult> {
    return this.json<JobListResult>(
      "GET",
      this.jobsPath(params),
      this.query(params, { "$top": params.top, "$skip": params.skip, "$filter": params.filter }),
      undefined,
      params.signal
    );
  }

  /** `GET .../jobs/{jobName}`. */
  async jobsGet(params: JobParams): Promise<JobDefinition> {
    return this.json<JobDefinition>(
      "GET",
      this.jobPath(params),
      this.query(params),
      undefined,
      params.signal
    );
  }

  /** `PUT .../jobs/{jobName}`. */
  async jobsCreateOrUpdate(params: JobBodyParams<JobDefinition>): Promise<JobDefinition> {
    return this.json<JobDefinition>(
      "PUT",
      this.jobPath(params),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `PATCH .../jobs/{jobName}`. */
  async jobsPatch(params: JobBodyParams<JobDefinition>): Promise<JobDefinition> {
    return this.json<JobDefinition>(
      "PATCH",
      this.jobPath(params),
      this.query(params),
      params.body,
      params.signal
    );
  }

  /** `DELETE .../jobs/{jobName}`. */
  async jobsDelete(params: JobParams): Promise<void> {
    await this.send("DELETE", this.jobPath(params), this.query(params), undefined, params.signal);
  }

  /** `GET .../jobs/{jobName}/history`. */
  async jobsListJobHistory(params: JobHistoryParams): Promise<JobHistoryListResult> {
    return this.json<JobHistoryListResult>(
      "GET",
      `${this.jobPath(params)}/history`,
      this.query(params, { "$top": params.top, "$skip": params.skip, "$filter": params.filter }),
      undefined,
      params.signal
    );
  }

  /** `POST .../jobs/{jobName}/run`. */
  async jobsRun(params: JobParams): Promise<void> {
    await this.send("POST", `${this.jobPath(params)}/run`, this.query(params), undefined, params.signal);
  }

  private collectionPath(params: ResourceGroupParams, withName = false): string {
    const base = `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}/resourceGroups/${encodeSegment(
      params.resourceGroupName,
      "resourceGroupName"
    )}/providers/Microsoft.Scheduler/jobCollections`;
    if (!withName) {
      return base;
    }
    const named = params as JobCollectionParams;
    return `${base}/${encodeSegment(named.jobCollectionName, "jobCollectionName")}`;
  }

  private jobsPath(params: JobCollectionParams): string {
    return `${this.collectionPath(params, true)}/jobs`;
  }

  private jobPath(params: JobParams): string {
    return `${this.jobsPath(params)}/${encodeSegment(params.jobName, "jobName")}`;
  }

  private query(params: CommonParams, extra: Record<string, QueryValue> = {}): Record<string, QueryValue> {
    return { "api-version": params.apiVersion ?? this.apiVersion, ...extra };
  }

  private async json<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<T> {
    const response = await this.send(method, path, query, body, signal);
    return decode<T>(await response.text());
  }

  private async send(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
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
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        let parsed: unknown = text;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text) as unknown;
          } catch {
            parsed = text;
          }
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
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new SchedulerClient(options)`. */
export function createClient(options: ClientOptions = {}): SchedulerClient {
  return new SchedulerClient(options);
}
