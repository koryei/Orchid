/**
 * Shared TypeScript types for the Azure Scheduler SDK
 * (`apisguru-apis-azure.com-scheduler-2016-03-01-swagger`).
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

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
