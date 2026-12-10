/**
 * Zero-dependency TypeScript SDK for the Azure Scheduler Management API
 * (`apisguru-apis-azure.com-scheduler-2014-08-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const COLLECTIONS = "/providers/Microsoft.Scheduler/jobCollections";
const COLLECTION_PATH = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${COLLECTIONS}/{jobCollectionName}`;
const JOB_PATH = `${COLLECTION_PATH}/jobs/{jobName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}${COLLECTIONS}`,
    operationId: "JobCollections_ListBySubscription",
  },
  {
    method: "GET",
    path: `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${COLLECTIONS}`,
    operationId: "JobCollections_ListByResourceGroup",
  },
  { method: "DELETE", path: COLLECTION_PATH, operationId: "JobCollections_Delete" },
  { method: "GET", path: COLLECTION_PATH, operationId: "JobCollections_Get" },
  { method: "PATCH", path: COLLECTION_PATH, operationId: "JobCollections_Patch" },
  { method: "PUT", path: COLLECTION_PATH, operationId: "JobCollections_CreateOrUpdate" },
  { method: "POST", path: `${COLLECTION_PATH}/disable`, operationId: "JobCollections_Disable" },
  { method: "POST", path: `${COLLECTION_PATH}/enable`, operationId: "JobCollections_Enable" },
  { method: "GET", path: `${COLLECTION_PATH}/jobs`, operationId: "Jobs_List" },
  { method: "DELETE", path: JOB_PATH, operationId: "Jobs_Delete" },
  { method: "GET", path: JOB_PATH, operationId: "Jobs_Get" },
  { method: "PATCH", path: JOB_PATH, operationId: "Jobs_Patch" },
  { method: "PUT", path: JOB_PATH, operationId: "Jobs_CreateOrUpdate" },
  { method: "GET", path: `${JOB_PATH}/history`, operationId: "Jobs_ListJobHistory" },
  { method: "POST", path: `${JOB_PATH}/run`, operationId: "Jobs_Run" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Recurrence frequency of a job schedule. */
export type RecurrenceFrequency = "Minute" | "Hour" | "Day" | "Week" | "Month";

/** Day of the week used by recurrence schedules. */
export type DayOfWeek = "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";

/** State of a job collection. */
export type JobCollectionState = "Enabled" | "Disabled" | "Suspended" | "Deleted";

/** State of a job. */
export type JobState = "Enabled" | "Disabled" | "Faulted" | "Completed";

/** Execution status of one job history entry. */
export type JobExecutionStatus = "Completed" | "Failed" | "Postponed";

/** Action name of one job history entry. */
export type JobHistoryActionName = "MainAction" | "ErrorAction";

/** Type of a job action. */
export type JobActionType = "Http" | "Https" | "StorageQueue" | "ServiceBusQueue" | "ServiceBusTopic";

/** Type of retry strategy. */
export type RetryType = "None" | "Fixed";

/** SKU name of a job collection. */
export type SkuDefinition = "Standard" | "Free" | "Premium";

/** HTTP authentication type. */
export type HttpAuthenticationType = "NotSpecified" | "ClientCertificate" | "ActiveDirectoryOAuth" | "Basic";

/** Service bus authentication type. */
export type ServiceBusAuthenticationType = "NotSpecified" | "SharedAccessKey";

/** Service bus transport type. */
export type ServiceBusTransportType = "NotSpecified" | "NetMessaging" | "AMQP";

/** Job collection SKU. */
export interface Sku {
  readonly name?: SkuDefinition;
}

/** Maximum recurrence of a job. */
export interface JobMaxRecurrence {
  readonly frequency?: RecurrenceFrequency;
  readonly interval?: number;
}

/** Quota of a job collection. */
export interface JobCollectionQuota {
  readonly maxJobCount?: number;
  readonly maxJobOccurrence?: number;
  readonly maxRecurrence?: JobMaxRecurrence;
}

/** Properties of a job collection. */
export interface JobCollectionProperties {
  readonly quota?: JobCollectionQuota;
  readonly sku?: Sku;
  readonly state?: JobCollectionState;
}

/** Definition of a job collection resource. */
export interface JobCollectionDefinition {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly properties?: JobCollectionProperties;
  readonly tags?: Record<string, string>;
  readonly type?: string;
}

/** Result of a job collection listing. */
export interface JobCollectionListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobCollectionDefinition[];
}

/** Status counters of a job. */
export interface JobStatus {
  readonly executionCount?: number;
  readonly failureCount?: number;
  readonly faultedCount?: number;
  readonly lastExecutionTime?: string;
  readonly nextExecutionTime?: string;
}

/** Properties of a job resource. */
export interface JobProperties {
  readonly action?: JobAction;
  readonly recurrence?: JobRecurrence;
  readonly startTime?: string;
  readonly state?: JobState;
  readonly status?: JobStatus;
}

/** Definition of a job resource. */
export interface JobDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: JobProperties;
  readonly type?: string;
}

/** Result of a job listing. */
export interface JobListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobDefinition[];
}

/** Properties of one job history entry. */
export interface JobHistoryDefinitionProperties {
  readonly actionName?: JobHistoryActionName;
  readonly endTime?: string;
  readonly expectedExecutionTime?: string;
  readonly message?: string;
  readonly repeatCount?: number;
  readonly retryCount?: number;
  readonly startTime?: string;
  readonly status?: JobExecutionStatus;
}

/** One job history entry. */
export interface JobHistoryDefinition {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: JobHistoryDefinitionProperties;
  readonly type?: string;
}

/** Result of a job history listing. */
export interface JobHistoryListResult {
  readonly nextLink?: string;
  readonly value?: readonly JobHistoryDefinition[];
}

/** Authentication used by an HTTP job action. */
export interface HttpAuthentication {
  readonly type?: HttpAuthenticationType;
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

/** Active directory OAuth authentication credentials. */
export interface OAuthAuthentication extends HttpAuthentication {
  readonly audience?: string;
  readonly clientId?: string;
  readonly secret?: string;
  readonly tenant?: string;
}

/** HTTP request performed by a job action. */
export interface HttpRequest {
  readonly authentication?: HttpAuthentication;
  readonly body?: string;
  readonly headers?: Record<string, string>;
  readonly method?: string;
  readonly uri?: string;
}

/** Retry policy of a job action. */
export interface RetryPolicy {
  readonly retryCount?: number;
  readonly retryInterval?: string;
  readonly retryType?: RetryType;
}

/** Storage queue message target of a job action. */
export interface StorageQueueMessage {
  readonly message?: string;
  readonly queueName?: string;
  readonly sasToken?: string;
  readonly storageAccount?: string;
}

/** Service bus authentication. */
export interface ServiceBusAuthentication {
  readonly sasKey?: string;
  readonly sasKeyName?: string;
  readonly type?: ServiceBusAuthenticationType;
}

/** Brokered message properties of a service bus message. */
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

/** Service bus message target of a job action. */
export interface ServiceBusMessage {
  readonly authentication?: ServiceBusAuthentication;
  readonly brokeredMessageProperties?: ServiceBusBrokeredMessageProperties;
  readonly customMessageProperties?: Record<string, string>;
  readonly message?: string;
  readonly namespace?: string;
  readonly transportType?: ServiceBusTransportType;
}

/** Service bus queue message target of a job action. */
export interface ServiceBusQueueMessage extends ServiceBusMessage {
  readonly queueName?: string;
}

/** Service bus topic message target of a job action. */
export interface ServiceBusTopicMessage extends ServiceBusMessage {
  readonly topicPath?: string;
}

/** Action executed by a job. */
export interface JobAction {
  readonly errorAction?: JobErrorAction;
  readonly queueMessage?: StorageQueueMessage;
  readonly request?: HttpRequest;
  readonly retryPolicy?: RetryPolicy;
  readonly serviceBusQueueMessage?: ServiceBusQueueMessage;
  readonly serviceBusTopicMessage?: ServiceBusTopicMessage;
  readonly type?: JobActionType;
}

/** Error action executed by a job. */
export interface JobErrorAction {
  readonly queueMessage?: StorageQueueMessage;
  readonly request?: HttpRequest;
  readonly retryPolicy?: RetryPolicy;
  readonly serviceBusQueueMessage?: ServiceBusQueueMessage;
  readonly serviceBusTopicMessage?: ServiceBusTopicMessage;
  readonly type?: JobActionType;
}

/** Monthly occurrence of a recurrence schedule. */
export interface JobRecurrenceScheduleMonthlyOccurrence {
  readonly Occurrence?: number;
  readonly day?: DayOfWeek;
}

/** Schedule of a recurrence. */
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

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Default subscription id used when a call omits it. */
  subscriptionId?: string;
  /** ARM api-version query value, defaults to `2014-08-01-preview`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

/** OData paging and filtering parameters for the listing operations. */
export interface ListParams {
  /** Number of entries to request, in the range [1..100]. */
  top?: number;
  /** Zero-based index of the first entry to request. */
  skip?: number;
  /** OData filter applied to the collection. */
  filter?: string;
  /** Subscription id override. */
  subscriptionId?: string;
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
const DEFAULT_API_VERSION = "2014-08-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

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

function segment(value: string): string {
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0 || encoded === "." || encoded === "..") {
    throw new Error(`Invalid path segment: ${value}`);
  }
  return encoded;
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
 * Typed client for the Azure Scheduler Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", accessToken: token });
 * const collections = await client.listJobCollectionsBySubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** Resolve the subscription id, preferring the per-call override. */
  private subscription(override?: string): string {
    const resolved = override ?? this.subscriptionId;
    if (resolved === undefined || resolved.length === 0) {
      throw new Error("subscriptionId is required");
    }
    return segment(resolved);
  }

  private collectionPath(resourceGroupName: string, jobCollectionName: string, subscriptionId?: string): string {
    return `/subscriptions/${this.subscription(subscriptionId)}/resourceGroups/${segment(
      resourceGroupName
    )}${COLLECTIONS}/${segment(jobCollectionName)}`;
  }

  private jobPath(
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    subscriptionId?: string
  ): string {
    return `${this.collectionPath(resourceGroupName, jobCollectionName, subscriptionId)}/jobs/${segment(jobName)}`;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Scheduler/jobCollections` */
  async listJobCollectionsBySubscription(
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<JobCollectionListResult> {
    return this.request<JobCollectionListResult>(
      "GET",
      `/subscriptions/${this.subscription(subscriptionId)}${COLLECTIONS}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Scheduler/jobCollections` */
  async listJobCollectionsByResourceGroup(
    resourceGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<JobCollectionListResult> {
    return this.request<JobCollectionListResult>(
      "GET",
      `/subscriptions/${this.subscription(subscriptionId)}/resourceGroups/${segment(resourceGroupName)}${COLLECTIONS}`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../jobCollections/{jobCollectionName}` */
  async getJobCollection(
    resourceGroupName: string,
    jobCollectionName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<JobCollectionDefinition> {
    return this.request<JobCollectionDefinition>(
      "GET",
      this.collectionPath(resourceGroupName, jobCollectionName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../jobCollections/{jobCollectionName}` */
  async createOrUpdateJobCollection(
    resourceGroupName: string,
    jobCollectionName: string,
    body: JobCollectionDefinition,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<JobCollectionDefinition> {
    return this.request<JobCollectionDefinition>(
      "PUT",
      this.collectionPath(resourceGroupName, jobCollectionName, subscriptionId),
      {},
      body,
      options
    );
  }

  /** `PATCH .../jobCollections/{jobCollectionName}` */
  async patchJobCollection(
    resourceGroupName: string,
    jobCollectionName: string,
    body: JobCollectionDefinition,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<JobCollectionDefinition> {
    return this.request<JobCollectionDefinition>(
      "PATCH",
      this.collectionPath(resourceGroupName, jobCollectionName, subscriptionId),
      {},
      body,
      options
    );
  }

  /** `DELETE .../jobCollections/{jobCollectionName}` */
  async deleteJobCollection(
    resourceGroupName: string,
    jobCollectionName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.collectionPath(resourceGroupName, jobCollectionName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `POST .../jobCollections/{jobCollectionName}/enable` */
  async enableJobCollection(
    resourceGroupName: string,
    jobCollectionName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.collectionPath(resourceGroupName, jobCollectionName, subscriptionId)}/enable`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../jobCollections/{jobCollectionName}/disable` */
  async disableJobCollection(
    resourceGroupName: string,
    jobCollectionName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.collectionPath(resourceGroupName, jobCollectionName, subscriptionId)}/disable`,
      {},
      undefined,
      options
    );
  }

  /** `GET .../jobCollections/{jobCollectionName}/jobs` */
  async listJobs(
    resourceGroupName: string,
    jobCollectionName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<JobListResult> {
    return this.request<JobListResult>(
      "GET",
      `${this.collectionPath(resourceGroupName, jobCollectionName, params.subscriptionId)}/jobs`,
      { $top: params.top, $skip: params.skip, $filter: params.filter },
      undefined,
      options
    );
  }

  /** `GET .../jobs/{jobName}` */
  async getJob(
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<JobDefinition> {
    return this.request<JobDefinition>(
      "GET",
      this.jobPath(resourceGroupName, jobCollectionName, jobName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `PUT .../jobs/{jobName}` */
  async createOrUpdateJob(
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    body: JobDefinition,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<JobDefinition> {
    return this.request<JobDefinition>(
      "PUT",
      this.jobPath(resourceGroupName, jobCollectionName, jobName, subscriptionId),
      {},
      body,
      options
    );
  }

  /** `PATCH .../jobs/{jobName}` */
  async patchJob(
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    body: JobDefinition,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<JobDefinition> {
    return this.request<JobDefinition>(
      "PATCH",
      this.jobPath(resourceGroupName, jobCollectionName, jobName, subscriptionId),
      {},
      body,
      options
    );
  }

  /** `DELETE .../jobs/{jobName}` */
  async deleteJob(
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.jobPath(resourceGroupName, jobCollectionName, jobName, subscriptionId),
      {},
      undefined,
      options
    );
  }

  /** `GET .../jobs/{jobName}/history` */
  async listJobHistory(
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    params: ListParams = {},
    options: RequestOptions = {}
  ): Promise<JobHistoryListResult> {
    return this.request<JobHistoryListResult>(
      "GET",
      `${this.jobPath(resourceGroupName, jobCollectionName, jobName, params.subscriptionId)}/history`,
      { $top: params.top, $skip: params.skip, $filter: params.filter },
      undefined,
      options
    );
  }

  /** `POST .../jobs/{jobName}/run` */
  async runJob(
    resourceGroupName: string,
    jobCollectionName: string,
    jobName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "POST",
      `${this.jobPath(resourceGroupName, jobCollectionName, jobName, subscriptionId)}/run`,
      {},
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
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
