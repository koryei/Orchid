/**
 * Public types of the Google Cloud Monitoring API v3 SDK.
 *
 * Nothing here executes: it is the vocabulary (endpoints, options, errors and
 * response envelopes) shared by the request engine and the MCP server.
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
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Loose query parameter bag accepted by every SDK method. */
export type Params = Record<string, QueryValue>;

/** Arbitrary JSON object, used for request payloads. */
export type JsonObject = { readonly [key: string]: unknown };

/** Any JSON value. */
export type JsonValue = string | number | boolean | null | JsonObject | readonly JsonValue[];

/** Supplies (and refreshes) an OAuth 2.0 access token. Concurrent callers share one in-flight refresh. */
export type AccessTokenProvider = () => Promise<string> | string;

/** Constructor options for the client. */
export interface ClientOptions {
  baseUrl?: string;
  accessToken?: string;
  accessTokenProvider?: AccessTokenProvider;
  apiKey?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  maxRetryAfterMs?: number;
  fetch?: FetchLike;
}

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  signal?: AbortSignal;
  query?: Record<string, QueryValue>;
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

/** Raised when a request exceeds `timeoutMs` or the caller aborts it before it starts. */
export class TimeoutError extends Error {
  readonly timeoutMs: number;

  constructor(timeoutMs: number) {
    super(`Request timed out after ${timeoutMs} ms`);
    this.name = "TimeoutError";
    this.timeoutMs = timeoutMs;
  }
}

/** A response envelope that may carry a continuation token. */
export interface PageResponse {
  readonly nextPageToken?: string;
}

/** Generic empty message returned by write operations. */
export interface Empty {
  readonly [key: string]: unknown;
}

export interface UptimeCheckIp extends JsonObject {
  readonly region?: string;
  readonly ipAddress?: string;
}

export interface ListUptimeCheckIpsResponse extends PageResponse {
  readonly uptimeCheckIps?: readonly UptimeCheckIp[];
}

export interface MonitoredResource extends JsonObject {
  readonly type?: string;
}

export interface Metric extends JsonObject {
  readonly type?: string;
}

export interface TimeSeries extends JsonObject {
  readonly metric?: Metric;
  readonly resource?: MonitoredResource;
}

export interface AlertPolicy extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
}

export interface ListAlertPoliciesResponse extends PageResponse {
  readonly alertPolicies?: readonly AlertPolicy[];
}

export interface Group extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
}

export interface ListGroupsResponse extends PageResponse {
  readonly group?: readonly Group[];
}

export interface ListGroupMembersResponse extends PageResponse {
  readonly members?: readonly MonitoredResource[];
}

export interface MetricDescriptor extends JsonObject {
  readonly name?: string;
  readonly type?: string;
}

export interface ListMetricDescriptorsResponse extends PageResponse {
  readonly metricDescriptors?: readonly MetricDescriptor[];
}

export interface MonitoredResourceDescriptor extends JsonObject {
  readonly name?: string;
  readonly type?: string;
}

export interface ListMonitoredResourceDescriptorsResponse extends PageResponse {
  readonly resourceDescriptors?: readonly MonitoredResourceDescriptor[];
}

export interface NotificationChannelDescriptor extends JsonObject {
  readonly name?: string;
  readonly type?: string;
}

export interface ListNotificationChannelDescriptorsResponse extends PageResponse {
  readonly channelDescriptors?: readonly NotificationChannelDescriptor[];
}

export interface NotificationChannel extends JsonObject {
  readonly name?: string;
  readonly type?: string;
}

export interface ListNotificationChannelsResponse extends PageResponse {
  readonly notificationChannels?: readonly NotificationChannel[];
}

export interface ListTimeSeriesResponse extends PageResponse {
  readonly timeSeries?: readonly TimeSeries[];
}

export interface QueryTimeSeriesResponse extends PageResponse {
  readonly timeSeriesData?: readonly JsonObject[];
}

export interface CreateCollectdTimeSeriesResponse extends JsonObject {
  readonly payloadErrors?: readonly JsonObject[];
}

export interface GetNotificationChannelVerificationCodeResponse extends JsonObject {
  readonly code?: string;
}

export interface ServiceLevelObjective extends JsonObject {
  readonly name?: string;
  readonly goal?: number;
}

export interface ListServiceLevelObjectivesResponse extends PageResponse {
  readonly serviceLevelObjectives?: readonly ServiceLevelObjective[];
}

export interface Service extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
}

export interface ListServicesResponse extends PageResponse {
  readonly services?: readonly Service[];
}

export interface Snooze extends JsonObject {
  readonly name?: string;
}

export interface ListSnoozesResponse extends PageResponse {
  readonly snoozes?: readonly Snooze[];
}

export interface UptimeCheckConfig extends JsonObject {
  readonly name?: string;
}

export interface ListUptimeCheckConfigsResponse extends PageResponse {
  readonly uptimeCheckConfigs?: readonly UptimeCheckConfig[];
}

/** Parameters of `timeSeries.list`. */
export type ListTimeSeriesParams = Params;
