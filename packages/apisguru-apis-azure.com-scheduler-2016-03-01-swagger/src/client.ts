/**
 * Zero-dependency TypeScript SDK for the Azure Scheduler API
 * (`apisguru-apis-azure.com-scheduler-2016-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Scheduler OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Scheduler/jobCollections",
    operationId: "JobCollections_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections",
    operationId: "JobCollections_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
    operationId: "JobCollections_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
    operationId: "JobCollections_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
    operationId: "JobCollections_Patch",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
    operationId: "JobCollections_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/disable",
    operationId: "JobCollections_Disable",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/enable",
    operationId: "JobCollections_Enable",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs",
    operationId: "Jobs_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
    operationId: "Jobs_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
    operationId: "Jobs_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
    operationId: "Jobs_Patch",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
    operationId: "Jobs_CreateOrUpdate",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}/history",
    operationId: "Jobs_ListJobHistory",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}/run",
    operationId: "Jobs_Run",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Authentication type of an HTTP request. */
export type HttpAuthenticationType = "NotSpecified" | "ClientCertificate" | "ActiveDirectoryOAuth" | "Basic";

/** Authentication descriptor for an HTTP action request. */
export interface HttpAuthentication {
  readonly type: HttpAuthenticationType;
}

/** Basic authentication credentials. */
export interface BasicAuthentication extends HttpAuthentication {
  readonly password?: string;
  readonly username?: string;
}

/** Client certificate authentication credentials. */
export interface ClientCertAuthentication extends HttpAuthentication {
  readonly certificateExpirationDate?: string;
  readonly certificateSubjectName?: string;
  readonly certificateThumbprint?: string;
  readonly password?: string;
  readonly pfx?: string;
}

/** Azure Active Directory OAuth authentication credentials. */
export interface OAuthAuthentication extends HttpAuthentication {
  readonly audience?: string;
  readonly clientId?: string;
  readonly secret?: string;
  readonly tenant?: string;
}

/** The HTTP request performed by a job action. */
export interface HttpRequest {
  readonly authentication?: HttpAuthentication;
  readonly body?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly method?: string;
  readonly uri?: string;
}

/** Storage queue message posted by a job action. */
export interface StorageQueueMessage {
  readonly message?: string;
  readonly queueName?: string;
  readonly sasToken?: string;
  readonly storageAccount?: string;
}

/** Service Bus authentication descriptor. */
export interface ServiceBusAuthentication {
  readonly sasKey?: string;
  readonly sasKeyName?: string;
  readonly type?: "NotSpecified" | "SharedAccessKey";
}

/** Brokered message properties of a Service Bus message. */
export interface ServiceBusBrokeredMessageProperties {
  readonly contentType?: string;
  readonly correlationId?: string;
  readonly forcePersistence?: boolean;
  readonly label?: string;
  readonly messageId?: string;
  readonly partitionKey?: string;
  readonly replyTo?: string;
  readonly replyToSessionId?: string;
  readonly scheduledEnqueueTimeUtc?: string;
  readonly sessionId?: string;
  readonly timeToLive?: string;
  readonly to?: string;
  readonly viaPartitionKey?: string;
}

/** Service Bus message posted by a job action. */
export interface ServiceBusMessage {
  readonly authentication?: ServiceBusAuthentication;
  readonly brokeredMessageProperties?: ServiceBusBrokeredMessageProperties;
  readonly customMessageProperties?: Readonly<Record<string, string>>;
  readonly message?: string;
  readonly namespace?: string;
  readonly transportType?: "NotSpecified" | "NetMessaging" | "AMQP";
}

/** Service Bus queue message posted by a job action. */
export interface ServiceBusQueueMessage extends ServiceBusMessage {
  readonly queueName?: string;
}

/** Service Bus topic message posted by a job action. */
export interface ServiceBusTopicMessage extends ServiceBusMessage {
  readonly topicPath?: string;
}

/** Retry policy of a job action. */
export interface RetryPolicy {
  readonly retryCount?: number;
  readonly retryInterval?: string;
  readonly retryType?: "None" | "Fixed";
}

/** Type of the action performed by a job. */
export type JobActionType = "Http" | "Https" | "StorageQueue" | "ServiceBusQueue" | "ServiceBusTopic";

/** Recurrence frequency of a job. */
export type RecurrenceFrequency = "Minute" | "Hour" | "Day" | "Week" | "Month";

/** Day of the week used by recurrence schedules. */
export type DayOfWeek = "Sunday" | "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday";

/** Day of the week used by monthly occurrences. */
export type JobScheduleDay = "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";

/** One monthly occurrence of a recurrence schedule. */
export interface JobRecurrenceScheduleMonthlyOccurrence {
  readonly Occurrence?: number;
  readonly day?: JobScheduleDay;
}

/** Schedule of a recurring job. */
export interface JobRecurrenceSchedule {
  readonly hours?: readonly number[];
  readonly minutes?: readonly number[];
  readonly monthDays?: readonly number[];
  readonly monthlyOccurrences?: readonly JobRecurrenceScheduleMonthlyOccurrence[];
  readonly weekDays?: readonly DayOfWeek[];
}

/** Recurrence of a job. */
export interface JobRecurrence {
  readonly count?: number;
  readonly endTime?: string;
  readonly frequency?: RecurrenceFrequency;
  readonly interval?: number;
  readonly schedule?: JobRecurrenceSchedule;
}

/** Maximum recurrence allowed by a job collection quota. */
export interface JobMaxRecurrence {
  readonly frequency?: RecurrenceFrequency;
  readonly interval?: number;
}

/** The action performed by a job when it fails. */
export interface JobErrorAction {
  readonly queueMessage?: StorageQueueMessage;
  readonly request?: HttpRequest;
  readonly retryPolicy?: RetryPolicy;
  readonly serviceBusQueueMessage?: ServiceBusQueueMessage;
  readonly serviceBusTopicMessage?: ServiceBusTopicMessage;
  readonly type?: JobActionType;
}

/** The action performed by a job. */
export interface JobAction {
  readonly errorAction?: JobErrorAction;
  readonly queueMessage?: StorageQueueMessage;
  readonly request?: HttpRequest;
  readonly retryPolicy?: RetryPolicy;
  readonly serviceBusQueueMessage?: ServiceBusQueueMessage;
  readonly serviceBusTopicMessage?: ServiceBusTopicMessage;
  readonly type?: JobActionType;
}

/** State of a job. */
export type JobState = "Enabled" | "Disabled" | "Faulted" | "Completed";

/** Execution status of a job history entry. */
export type JobExecutionStatus = "Completed" | "Failed" | "Postponed";

/** Runtime status of a job. */
export interface JobStatus {
  readonly executionCount?: number;
  readonly failureCount?: number;
  readonly faultedCount?: number;
  readonly lastExecutionTime?: string;
  readonly nextExecutionTime?: string;
}

/** The properties of a job. */
export interface JobProperties {
  readonly action?: JobAction;
  readonly recurrence?: JobRecurrence;
  readonly startTime?: string;
  readonly state?: JobState;
  readonly status?: JobStatus;
}

/** A Scheduler job definition. */
export interface JobDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: JobProperties;
  readonly type?: string;
}

/** The list of jobs under a job collection. */
export interface JobListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobDefinition[];
}

/** The properties of a job history entry. */
export interface JobHistoryDefinitionProperties {
  readonly actionName?: "MainAction" | "ErrorAction";
  readonly endTime?: string;
  readonly expectedExecutionTime?: string;
  readonly message?: string;
  readonly repeatCount?: number;
  readonly retryCount?: number;
  readonly startTime?: string;
  readonly status?: JobExecutionStatus;
}

/** A Scheduler job history entry. */
export interface JobHistoryDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: JobHistoryDefinitionProperties;
  readonly type?: string;
}

/** The list of job history entries under a job. */
export interface JobHistoryListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobHistoryDefinition[];
}

/** Filter applied when listing job history. */
export interface JobHistoryFilter {
  readonly status?: JobExecutionStatus;
}

/** Filter applied when listing jobs. */
export interface JobStateFilter {
  readonly state?: JobState;
}

/** SKU of a job collection. */
export interface Sku {
  readonly name?: "Standard" | "Free" | "P10Premium" | "P20Premium";
}

/** State of a job collection. */
export type JobCollectionState = "Enabled" | "Disabled" | "Suspended" | "Deleted";

/** Quota of a job collection. */
export interface JobCollectionQuota {
  readonly maxJobCount?: number;
  readonly maxJobOccurrence?: number;
  readonly maxRecurrence?: JobMaxRecurrence;
}

/** The properties of a job collection. */
export interface JobCollectionProperties {
  readonly quota?: JobCollectionQuota;
  readonly sku?: Sku;
  readonly state?: JobCollectionState;
}

/** A Scheduler job collection definition. */
export interface JobCollectionDefinition {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: JobCollectionProperties;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** The list of job collections. */
export interface JobCollectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobCollectionDefinition[];
}

/** Paging and filtering parameters accepted by {@link SchedulerClient.listJobs}. */
export interface ListJobsParams {
  readonly top?: number;
  readonly skip?: number;
  readonly filter?: string;
}

/** Paging and filtering parameters accepted by {@link SchedulerClient.listJobHistory}. */
export interface ListJobHistoryParams {
  readonly top?: number;
  readonly skip?: number;
  readonly filter?: string;
}

/** Constructor options for {@link SchedulerClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2016-03-01`. */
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
const DEFAULT_API_VERSION = "2016-03-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/**
 * Rejects CRLF sequences so a caller-controlled value can never inject a
 * second header line.
 */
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

/**
 * Encodes one path parameter, rejecting traversal segments and missing values
 * before they reach the URL.
 */
function encodeSegment(key: string, value: string): string {
  if (value === "." || value === ".." || value.includes("/") || value.includes("\\")) {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

/** Substitutes every `{param}` of a path template with an encoded value. */
function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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
 * Typed client for the Azure Scheduler management API.
 *
 * @example
 * const client = new SchedulerClient({ token: process.env.AZURE_TOKEN });
 * const collections = await client.listJobCollectionsBySubscription("sub-id");
 */
export class SchedulerClient {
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Scheduler/jobCollections` - gets all job collections under a subscription. */
  async listJobCollectionsBySubscription(
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<JobCollectionListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.Scheduler/jobCollections", {
      subscriptionId,
    });
    return this.send<JobCollectionListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections` - gets all job collections under a resource group. */
  async listJobCollectionsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options: RequestOptions = {}
  ): Promise<JobCollectionListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections",
      { subscriptionId, resourceGroupName }
    );
    return this.send<JobCollectionListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}` - deletes a job collection. */
  async deleteJobCollection(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
      { subscriptionId, resourceGroupName, jobCollectionName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}` - gets a job collection. */
  async getJobCollection(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    options: RequestOptions = {}
  ): Promise<JobCollectionDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
      { subscriptionId, resourceGroupName, jobCollectionName }
    );
    return this.send<JobCollectionDefinition>("GET", path, { signal: options.signal });
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}` - patches an existing job collection. */
  async patchJobCollection(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    body: JobCollectionDefinition,
    options: RequestOptions = {}
  ): Promise<JobCollectionDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
      { subscriptionId, resourceGroupName, jobCollectionName }
    );
    return this.send<JobCollectionDefinition>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}` - provisions or updates a job collection. */
  async createOrUpdateJobCollection(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    body: JobCollectionDefinition,
    options: RequestOptions = {}
  ): Promise<JobCollectionDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}",
      { subscriptionId, resourceGroupName, jobCollectionName }
    );
    return this.send<JobCollectionDefinition>("PUT", path, { body, signal: options.signal });
  }

  /** `POST .../jobCollections/{jobCollectionName}/disable` - disables all jobs in a job collection. */
  async disableJobCollection(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/disable",
      { subscriptionId, resourceGroupName, jobCollectionName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `POST .../jobCollections/{jobCollectionName}/enable` - enables all jobs in a job collection. */
  async enableJobCollection(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/enable",
      { subscriptionId, resourceGroupName, jobCollectionName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  /** `GET .../jobCollections/{jobCollectionName}/jobs` - lists all jobs under a job collection. */
  async listJobs(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    params: ListJobsParams = {},
    options: RequestOptions = {}
  ): Promise<JobListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs",
      { subscriptionId, resourceGroupName, jobCollectionName }
    );
    return this.send<JobListResult>("GET", path, {
      query: { "$top": params.top, "$skip": params.skip, "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `DELETE .../jobCollections/{jobCollectionName}/jobs/{jobName}` - deletes a job. */
  async deleteJob(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
      { subscriptionId, resourceGroupName, jobCollectionName, jobName }
    );
    await this.sendRaw("DELETE", path, { signal: options.signal });
  }

  /** `GET .../jobCollections/{jobCollectionName}/jobs/{jobName}` - gets a job. */
  async getJob(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    options: RequestOptions = {}
  ): Promise<JobDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
      { subscriptionId, resourceGroupName, jobCollectionName, jobName }
    );
    return this.send<JobDefinition>("GET", path, { signal: options.signal });
  }

  /** `PATCH .../jobCollections/{jobCollectionName}/jobs/{jobName}` - patches an existing job. */
  async patchJob(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    body: JobDefinition,
    options: RequestOptions = {}
  ): Promise<JobDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
      { subscriptionId, resourceGroupName, jobCollectionName, jobName }
    );
    return this.send<JobDefinition>("PATCH", path, { body, signal: options.signal });
  }

  /** `PUT .../jobCollections/{jobCollectionName}/jobs/{jobName}` - provisions or updates a job. */
  async createOrUpdateJob(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    body: JobDefinition,
    options: RequestOptions = {}
  ): Promise<JobDefinition> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}",
      { subscriptionId, resourceGroupName, jobCollectionName, jobName }
    );
    return this.send<JobDefinition>("PUT", path, { body, signal: options.signal });
  }

  /** `GET .../jobs/{jobName}/history` - lists job history. */
  async listJobHistory(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    params: ListJobHistoryParams = {},
    options: RequestOptions = {}
  ): Promise<JobHistoryListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}/history",
      { subscriptionId, resourceGroupName, jobCollectionName, jobName }
    );
    return this.send<JobHistoryListResult>("GET", path, {
      query: { "$top": params.top, "$skip": params.skip, "$filter": params.filter },
      signal: options.signal,
    });
  }

  /** `POST .../jobs/{jobName}/run` - runs a job. */
  async runJob(
    subscriptionId: string,
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections/{jobCollectionName}/jobs/{jobName}/run",
      { subscriptionId, resourceGroupName, jobCollectionName, jobName }
    );
    await this.sendRaw("POST", path, { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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

/** Convenience factory mirroring `new SchedulerClient(options)`. */
export function createClient(options: ClientOptions = {}): SchedulerClient {
  return new SchedulerClient(options);
}
