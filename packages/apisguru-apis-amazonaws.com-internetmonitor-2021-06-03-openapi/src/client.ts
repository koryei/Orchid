/**
 * Zero-dependency TypeScript SDK for the Amazon CloudWatch Internet Monitor
 * API (2021-06-03).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-internetmonitor-2021-06-03-openapi.json`.
 *
 * Wire payloads keep the PascalCase member names of the OpenAPI document so
 * requests are byte-compatible with the service.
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
  /** Extra headers, e.g. the optional `X-Amz-*` signing parameters. */
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link InternetMonitorClient}. */
export interface InternetMonitorClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class InternetMonitorApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "InternetMonitorApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://internetmonitor.${DEFAULT_REGION}.api.aws`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Name of a monitor, matching `[a-zA-Z0-9_.-]+`. */
export type MonitorName = string;
/** Amazon Resource Name of an arbitrary resource. */
export type Arn = string;
/** Amazon Resource Name of a monitor. */
export type MonitorArn = string;
/** Value of one tag. */
export type TagValue = string;
/** Key of one tag. */
export type TagKey = string;
/** Map of tag key to tag value. */
export type TagMap = Record<string, TagValue>;
/** Opaque pagination token. */
export type NextToken = string;
/** ISO-8601 timestamp. */
export type SyntheticTimestampDateTime = string;
/** Internally generated identifier of a health event. */
export type HealthEventName = string;

/** Lifecycle state of a monitor. */
export type MonitorConfigState = "PENDING" | "ACTIVE" | "INACTIVE" | "ERROR";
/** Health of the data processing pipeline for a monitor. */
export type MonitorProcessingStatusCode =
  | "OK"
  | "INACTIVE"
  | "COLLECTING_DATA"
  | "INSUFFICIENT_DATA"
  | "FAULT_SERVICE"
  | "FAULT_ACCESS_CLOUDWATCH";
/** Status of a health event. */
export type HealthEventStatus = "ACTIVE" | "RESOLVED";
/** Type of impairment behind a health event. */
export type HealthEventImpactType =
  | "AVAILABILITY"
  | "PERFORMANCE"
  | "LOCAL_AVAILABILITY"
  | "LOCAL_PERFORMANCE";
/** Whether a local threshold is honoured. */
export type LocalHealthEventsConfigStatus = "ENABLED" | "DISABLED";
/** Whether measurements are delivered to S3. */
export type LogDeliveryStatus = "ENABLED" | "DISABLED";
/** Whether an impairment is on the AWS network or the public internet. */
export type TriangulationEventType = "AWS" | "Internet";

/** Percent value between 0 and 100. */
export type Percentage = number;
/** Double precision measurement. */
export type Double = number;
/** Integer measurement. */
export type Long = number;

/** Delivery of internet measurements to an Amazon S3 bucket. */
export interface S3Config {
  BucketName?: string;
  BucketPrefix?: string;
  LogDeliveryStatus?: LogDeliveryStatus;
}

/** Where internet measurements are published in addition to CloudWatch Logs. */
export interface InternetMeasurementsLogDelivery {
  S3Config?: S3Config;
}

/** Threshold configuration for one local health score. */
export interface LocalHealthEventsConfig {
  Status?: LocalHealthEventsConfigStatus;
  HealthScoreThreshold?: Percentage;
  MinTrafficImpact?: Percentage;
}

/** Thresholds that decide when a health event is created. */
export interface HealthEventsConfig {
  AvailabilityScoreThreshold?: Percentage;
  PerformanceScoreThreshold?: Percentage;
  AvailabilityLocalHealthEventsConfig?: LocalHealthEventsConfig;
  PerformanceLocalHealthEventsConfig?: LocalHealthEventsConfig;
}

/** Round-trip time at the p50, p90 and p95 percentiles. */
export interface RoundTripTime {
  P50?: Double;
  P90?: Double;
  P95?: Double;
}

/** Availability measurements for a location. */
export interface AvailabilityMeasurement {
  ExperienceScore?: Double;
  PercentOfTotalTrafficImpacted?: Double;
  PercentOfClientLocationImpacted?: Double;
}

/** Performance measurements for a location. */
export interface PerformanceMeasurement {
  ExperienceScore?: Double;
  PercentOfTotalTrafficImpacted?: Double;
  PercentOfClientLocationImpacted?: Double;
  RoundTripTime?: RoundTripTime;
}

/** Calculated internet health at a location. */
export interface InternetHealth {
  Availability?: AvailabilityMeasurement;
  Performance?: PerformanceMeasurement;
}

/** One internet provider or network. */
export interface Network {
  ASName: string;
  ASNumber: Long;
}

/** List of networks. */
export type NetworkList = Network[];

/** Information about a network impairment. */
export interface NetworkImpairment {
  Networks: NetworkList;
  AsPath: NetworkList;
  NetworkEventType: TriangulationEventType;
}

/** A location impacted by a health event. */
export interface ImpactedLocation {
  ASName: string;
  ASNumber: Long;
  Country: string;
  Subdivision?: string;
  Metro?: string;
  City?: string;
  Latitude?: Double;
  Longitude?: Double;
  CountryCode?: string;
  SubdivisionCode?: string;
  ServiceLocation?: string;
  Status: HealthEventStatus;
  CausedBy?: NetworkImpairment;
  InternetHealth?: InternetHealth;
}

/** List of impacted locations. */
export type ImpactedLocationsList = ImpactedLocation[];

/** One health event created for a monitor. */
export interface HealthEvent {
  EventArn: Arn;
  EventId: HealthEventName;
  StartedAt: SyntheticTimestampDateTime;
  EndedAt?: SyntheticTimestampDateTime;
  CreatedAt?: SyntheticTimestampDateTime;
  LastUpdatedAt: SyntheticTimestampDateTime;
  ImpactedLocations: ImpactedLocationsList;
  Status: HealthEventStatus;
  PercentOfTotalTrafficImpacted?: Double;
  ImpactType: HealthEventImpactType;
  HealthScoreThreshold?: Percentage;
}

/** List of health events. */
export type HealthEventList = HealthEvent[];

/** Summary record of one monitor. */
export interface Monitor {
  MonitorName: MonitorName;
  MonitorArn: MonitorArn;
  Status: MonitorConfigState;
  ProcessingStatus?: MonitorProcessingStatusCode;
}

/** List of monitor summaries. */
export type MonitorList = Monitor[];

/** Body of CreateMonitor. */
export interface CreateMonitorRequest {
  MonitorName: MonitorName;
  Resources?: Arn[];
  ClientToken?: string;
  Tags?: TagMap;
  MaxCityNetworksToMonitor?: number;
  InternetMeasurementsLogDelivery?: InternetMeasurementsLogDelivery;
  TrafficPercentageToMonitor?: number;
  HealthEventsConfig?: HealthEventsConfig;
}

/** Response of CreateMonitor. */
export interface CreateMonitorOutput {
  Arn: MonitorArn;
  Status: MonitorConfigState;
}

/** Response of DeleteMonitor. */
export type DeleteMonitorOutput = JsonObject;

/** Response of UpdateMonitor. */
export interface UpdateMonitorOutput {
  MonitorArn: MonitorArn;
  Status: MonitorConfigState;
}

/** Body of UpdateMonitor, excluding the path parameter. */
export interface UpdateMonitorRequest {
  ResourcesToAdd?: Arn[];
  ResourcesToRemove?: Arn[];
  Status?: MonitorConfigState;
  ClientToken?: string;
  MaxCityNetworksToMonitor?: number;
  InternetMeasurementsLogDelivery?: InternetMeasurementsLogDelivery;
  TrafficPercentageToMonitor?: number;
  HealthEventsConfig?: HealthEventsConfig;
}

/** Response of GetMonitor. */
export interface GetMonitorOutput {
  MonitorName: MonitorName;
  MonitorArn: MonitorArn;
  Resources: Arn[];
  Status: MonitorConfigState;
  CreatedAt: SyntheticTimestampDateTime;
  ModifiedAt: SyntheticTimestampDateTime;
  ProcessingStatus?: MonitorProcessingStatusCode;
  ProcessingStatusInfo?: string;
  Tags?: TagMap;
  MaxCityNetworksToMonitor?: number;
  InternetMeasurementsLogDelivery?: InternetMeasurementsLogDelivery;
  TrafficPercentageToMonitor?: number;
  HealthEventsConfig?: HealthEventsConfig;
}

/** Response of GetHealthEvent. */
export interface GetHealthEventOutput {
  EventArn: Arn;
  EventId: HealthEventName;
  StartedAt: SyntheticTimestampDateTime;
  EndedAt?: SyntheticTimestampDateTime;
  CreatedAt?: SyntheticTimestampDateTime;
  LastUpdatedAt: SyntheticTimestampDateTime;
  ImpactedLocations: ImpactedLocationsList;
  Status: HealthEventStatus;
  PercentOfTotalTrafficImpacted?: Double;
  ImpactType: HealthEventImpactType;
  HealthScoreThreshold?: Percentage;
}

/** Response of ListHealthEvents. */
export interface ListHealthEventsOutput {
  HealthEvents: HealthEventList;
  NextToken?: NextToken;
}

/** Response of ListMonitors. */
export interface ListMonitorsOutput {
  Monitors: MonitorList;
  NextToken?: NextToken;
}

/** Response of ListTagsForResource. */
export interface ListTagsForResourceOutput {
  Tags?: TagMap;
}

/** Response of TagResource. */
export type TagResourceOutput = JsonObject;

/** Response of UntagResource. */
export type UntagResourceOutput = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v20210603/Monitors", operationId: "CreateMonitor" },
  { method: "GET", path: "/v20210603/Monitors", operationId: "ListMonitors" },
  { method: "DELETE", path: "/v20210603/Monitors/{MonitorName}", operationId: "DeleteMonitor" },
  { method: "GET", path: "/v20210603/Monitors/{MonitorName}", operationId: "GetMonitor" },
  { method: "PATCH", path: "/v20210603/Monitors/{MonitorName}", operationId: "UpdateMonitor" },
  {
    method: "GET",
    path: "/v20210603/Monitors/{MonitorName}/HealthEvents/{EventId}",
    operationId: "GetHealthEvent",
  },
  {
    method: "GET",
    path: "/v20210603/Monitors/{MonitorName}/HealthEvents",
    operationId: "ListHealthEvents",
  },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
];

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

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
 * Client for the Amazon CloudWatch Internet Monitor API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class InternetMonitorClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: InternetMonitorClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://internetmonitor.${region}.api.aws`).replace(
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
        throw new InternetMonitorApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof InternetMonitorApiError) {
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

  /** Creates a monitor for your application resources. */
  createMonitor(input: CreateMonitorRequest, options?: RequestOptions): Promise<CreateMonitorOutput> {
    return this.request<CreateMonitorOutput>("POST", "CreateMonitor", "/v20210603/Monitors", {
      body: { ...input },
      ...options,
    });
  }

  /** Lists every monitor with its status, ARN and name. */
  listMonitors(
    input: { NextToken?: NextToken; MaxResults?: number; MonitorStatus?: string } = {},
    options?: RequestOptions
  ): Promise<ListMonitorsOutput> {
    return this.request<ListMonitorsOutput>("GET", "ListMonitors", "/v20210603/Monitors", {
      query: input,
      ...options,
    });
  }

  /** Deletes a monitor. */
  deleteMonitor(
    input: { MonitorName: MonitorName },
    options?: RequestOptions
  ): Promise<DeleteMonitorOutput> {
    return this.request<DeleteMonitorOutput>(
      "DELETE",
      "DeleteMonitor",
      "/v20210603/Monitors/{MonitorName}",
      { pathParams: input, ...options }
    );
  }

  /** Gets the configuration and status of one monitor by name. */
  getMonitor(
    input: { MonitorName: MonitorName },
    options?: RequestOptions
  ): Promise<GetMonitorOutput> {
    return this.request<GetMonitorOutput>(
      "GET",
      "GetMonitor",
      "/v20210603/Monitors/{MonitorName}",
      { pathParams: input, ...options }
    );
  }

  /** Updates a monitor's traffic percentage, city-network maximum, resources or status. */
  updateMonitor(
    input: UpdateMonitorRequest & { MonitorName: MonitorName },
    options?: RequestOptions
  ): Promise<UpdateMonitorOutput> {
    const { MonitorName, ...body } = input;
    return this.request<UpdateMonitorOutput>(
      "PATCH",
      "UpdateMonitor",
      "/v20210603/Monitors/{MonitorName}",
      { pathParams: { MonitorName }, body, ...options }
    );
  }

  /** Gets one stored health event of a monitor. */
  getHealthEvent(
    input: { MonitorName: MonitorName; EventId: HealthEventName },
    options?: RequestOptions
  ): Promise<GetHealthEventOutput> {
    return this.request<GetHealthEventOutput>(
      "GET",
      "GetHealthEvent",
      "/v20210603/Monitors/{MonitorName}/HealthEvents/{EventId}",
      { pathParams: input, ...options }
    );
  }

  /** Lists the health events of a monitor within a time frame. */
  listHealthEvents(
    input: {
      MonitorName: MonitorName;
      StartTime?: SyntheticTimestampDateTime;
      EndTime?: SyntheticTimestampDateTime;
      NextToken?: NextToken;
      MaxResults?: number;
      EventStatus?: HealthEventStatus;
    },
    options?: RequestOptions
  ): Promise<ListHealthEventsOutput> {
    const { MonitorName, ...query } = input;
    return this.request<ListHealthEventsOutput>(
      "GET",
      "ListHealthEvents",
      "/v20210603/Monitors/{MonitorName}/HealthEvents",
      { pathParams: { MonitorName }, query, ...options }
    );
  }

  /** Lists the tags of a resource. */
  listTagsForResource(
    input: { ResourceArn: Arn },
    options?: RequestOptions
  ): Promise<ListTagsForResourceOutput> {
    return this.request<ListTagsForResourceOutput>("GET", "ListTagsForResource", "/tags/{ResourceArn}", {
      pathParams: input,
      ...options,
    });
  }

  /** Adds tags to a resource. */
  tagResource(
    input: { ResourceArn: Arn; Tags: TagMap },
    options?: RequestOptions
  ): Promise<TagResourceOutput> {
    const { ResourceArn, ...body } = input;
    return this.request<TagResourceOutput>("POST", "TagResource", "/tags/{ResourceArn}", {
      pathParams: { ResourceArn },
      body,
      ...options,
    });
  }

  /** Removes tags from a resource. */
  untagResource(
    input: { ResourceArn: Arn; tagKeys: TagKey[] },
    options?: RequestOptions
  ): Promise<UntagResourceOutput> {
    const { ResourceArn, tagKeys } = input;
    return this.request<UntagResourceOutput>(
      "DELETE",
      "UntagResource",
      "/tags/{ResourceArn}#tagKeys",
      { pathParams: { ResourceArn }, query: { tagKeys }, ...options }
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: InternetMonitorClientConfig = {}
): InternetMonitorClient {
  return new InternetMonitorClient(config);
}
